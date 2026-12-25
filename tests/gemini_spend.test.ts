import fs from "fs";
import os from "os";
import path from "path";
import { APIError } from "@anthropic-ai/sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const post = vi.fn();
vi.mock("axios", () => ({ default: { post: (...args: unknown[]) => post(...args), get: vi.fn() } }));

import { __resetSpendForTests } from "../classes/aiSpend";
import { __resetAnthropicForTests, __setAnthropicClientFactoryForTests } from "../classes/anthropic";
import { __resetGeminiForTests, askPlain as askGemini, estimateGeminiCostUsd, geminiCapped, geminiConfigured } from "../classes/gemini";
import { askPlain } from "../classes/llm";

const answer = (usageMetadata = {}, extra = {}) => ({ data: { candidates: [{ content: { parts: [{ text: "de Gemini" }] } }], usageMetadata, ...extra } });
const month = () => new Date().toISOString().slice(0, 7);

/** What the real SDK throws for an HTTP error with this body. */
const claudeError = (status: number, message: string) =>
  APIError.generate(status, { type: "error", error: { type: "invalid_request_error", message } }, message, new Headers());

function claudeFails(error: unknown) {
  process.env.CLAUDE_CREDIT_KEYS = "a=sk-ant-usr-aaaa1111,b=sk-ant-usr-bbbb2222";
  const finalMessage = vi.fn(async () => {
    throw error;
  });
  __setAnthropicClientFactoryForTests(() => ({ messages: { stream: () => ({ finalMessage }) } }));
  return finalMessage;
}

describe("Gemini as Claude's fallback: key, cap and ledger", () => {
  const env = { ...process.env };
  const cwd = process.cwd();
  let dir = "";
  const ledger = () =>
    fs
      .readFileSync(path.join(dir, `${month()}.jsonl`), "utf8")
      .trim()
      .split("\n")
      .map(line => JSON.parse(line));

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-spend-"));
    process.env = { ...env, ANTHROPIC_USAGE_DIR: dir, GEMINI_API_KEY: "del-env" };
    for (const name of ["GEMINI_MONTHLY_CAP_USD", "NUXT_GEMINI_API_KEY", "AI_LLM_PROVIDER", "ANTHROPIC_MODEL"]) delete process.env[name];
    post.mockReset();
    __resetAnthropicForTests();
    __resetGeminiForTests();
  });
  afterEach(() => {
    process.chdir(cwd);
    process.env = env;
    __setAnthropicClientFactoryForTests(null);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("with no Claude credit Gemini answers, and its cost is a line of the same ledger", async () => {
    const claude = claudeFails(claudeError(400, "Your credit balance is too low to access the Anthropic API."));
    post.mockResolvedValue(answer({ promptTokenCount: 1_000_000, candidatesTokenCount: 500_000, thoughtsTokenCount: 500_000 }, { modelVersion: "gemini-2.5-flash-lite" }));
    expect(await askPlain("hola")).toBe("de Gemini");
    expect(claude).toHaveBeenCalledTimes(2); // both keys were tried first
    expect(ledger()).toEqual([{ t: expect.any(String), k: "gemini", m: "gemini-2.5-flash-lite", usd: 0.5 }]);
  });

  it("past the monthly cap Gemini does not exist", async () => {
    fs.writeFileSync(path.join(dir, `${month()}.jsonl`), `${JSON.stringify({ t: "x", k: "gemini", usd: 6 })}\n${JSON.stringify({ t: "x", k: "gemini", usd: 4 })}\n`);
    __resetSpendForTests();
    expect(geminiConfigured()).toBe(false);
    expect(geminiCapped()).toBe(true); // what tells a job "wait for next month" from "no key"
    expect(await askGemini("hola")).toBeNull();
    expect(post).not.toHaveBeenCalled();
    process.env.GEMINI_MONTHLY_CAP_USD = "12";
    post.mockResolvedValue(answer());
    expect(await askGemini("hola")).toBe("de Gemini");
  });

  it("what a Claude key spent does not count against Gemini's cap", () => {
    fs.writeFileSync(path.join(dir, `${month()}.jsonl`), `${JSON.stringify({ t: "x", k: "shellix", usd: 100 })}\n`);
    __resetSpendForTests();
    expect(geminiConfigured()).toBe(true);
  });

  it("sends the key in the header, and the file the deploy writes wins over .env", async () => {
    post.mockResolvedValue(answer());
    await askGemini("hola");
    fs.writeFileSync(path.join(dir, "gemini_api_key"), "propia\n");
    process.chdir(dir);
    await askGemini("hola");
    expect(post.mock.calls.map(call => call[2].headers["x-goog-api-key"])).toEqual(["del-env", "propia"]);
    expect(JSON.stringify(post.mock.calls.map(call => [call[0], call[2].params]))).not.toMatch(/propia|del-env/);
  });

  it("a ledger that cannot be written never costs the answer", async () => {
    const file = path.join(dir, "no-es-carpeta");
    fs.writeFileSync(file, "");
    process.env.ANTHROPIC_USAGE_DIR = file;
    post.mockResolvedValue(answer({ promptTokenCount: 1000 }));
    expect(await askGemini("hola")).toBe("de Gemini");
  });

  it("a failed call never writes the key to the log", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    post.mockRejectedValue(Object.assign(new Error("Request failed with status code 403"), { response: { status: 403 } }));
    expect(await askGemini("hola")).toBeNull();
    expect(JSON.stringify(warn.mock.calls)).not.toContain("del-env");
    warn.mockRestore();
  });

  it("prices an unknown model high", () => {
    expect(estimateGeminiCostUsd("gemini-3.5-flash-lite", { promptTokenCount: 1e6, candidatesTokenCount: 1e6 })).toBeCloseTo(2.8);
    expect(estimateGeminiCostUsd("gemini-9-mega", { promptTokenCount: 1e6, thoughtsTokenCount: 1e6 })).toBeCloseTo(18);
  });

  it("the deploy delivers the CI secret to the file classes/gemini.ts reads", () => {
    const read = (file: string) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
    expect(read(".github/workflows/deploy.yml")).toContain("printf 'GEMINI_API_KEY=%s\\n'");
    expect(read("scripts/deploy-backend.sh")).toContain("write_ci_secret gemini_api_key");
    expect(read(".gitignore")).toMatch(/^\/gemini_api_key$/m);
    expect(read("scripts/tidy-root.mjs")).toContain('"gemini_api_key"');
  });
});
