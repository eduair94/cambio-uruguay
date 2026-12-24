import axios from "axios";
import fs from "fs";
import os from "os";
import path from "path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { __resetGatewayForTests, askGatewayGrounded, gatewaySearchEnabled } from "../classes/claude_gateway";

vi.mock("axios");
const get = vi.mocked(axios.get);
const post = vi.mocked(axios.post);

const PAGE = "https://www.creditel.com.uy/tasas";
const ANSWER = {
  stop_reason: "end_turn",
  content: [
    { type: "text", text: "Voy a buscar." },
    { type: "web_search_tool_result", content: [{ type: "web_search_result", url: PAGE }] },
    { type: "text", text: "TEA: 89,5%", citations: [{ url: PAGE }] },
  ],
};

describe("web search on the owner's Claude plan", () => {
  let dir = "";
  beforeEach(() => {
    vi.resetAllMocks();
    __resetGatewayForTests();
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "plan-search-"));
    vi.stubEnv("ANTHROPIC_USAGE_DIR", dir);
    vi.stubEnv("CLAUDE_CLI_API_KEY", "test-key");
    vi.stubEnv("ANTHROPIC_GROUNDED", "1");
    vi.stubEnv("AI_LLM_PROVIDER", "");
    vi.stubEnv("CLAUDE_PLAN_SEARCHES_PER_DAY", "");
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    get.mockResolvedValue({ data: { data: [{ id: "claude-haiku-5-5", line: "haiku", created_at: "2026-10-01" }] } });
    post.mockResolvedValue({ data: ANSWER });
  });

  it("answers in the shape every grounded job already reads", async () => {
    expect(await askGatewayGrounded("¿TEA?")).toMatchObject({
      text: "TEA: 89,5%",
      sourceUris: [PAGE],
      resolvedByChunk: [PAGE],
      supports: [{ groundingChunkIndices: [0] }],
    });
    expect(post.mock.calls[0][1]).toMatchObject({ model: "claude-haiku-5-5", tools: [{ type: "web_search_20250305" }] });
  });

  it.each([
    ["without the search switch", { ANTHROPIC_GROUNDED: "0" }],
    ["without a key", { CLAUDE_CLI_API_KEY: "" }],
    ["with a cap of zero", { CLAUDE_PLAN_SEARCHES_PER_DAY: "0" }],
    ["when Claude is switched off", { AI_LLM_PROVIDER: "gemini" }],
  ])("does not ask %s", async (_, env) => {
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
    expect(gatewaySearchEnabled()).toBe(false);
    expect(await askGatewayGrounded("q")).toBeNull();
    expect(post).not.toHaveBeenCalled();
  });

  it("stops at the day's cap, counting what other processes asked today and not yesterday", async () => {
    vi.stubEnv("CLAUDE_PLAN_SEARCHES_PER_DAY", "2");
    const now = new Date("2026-12-24T09:00:00Z");
    vi.useFakeTimers({ now, toFake: ["Date"] });
    try {
      fs.writeFileSync(path.join(dir, "plan-searches-2026-12.log"), "2026-12-23T09:00:00Z\n2026-12-23T09:01:00Z\n2026-12-24T08:47:00Z\n");
      expect(await askGatewayGrounded("q")).not.toBeNull();
      expect(await askGatewayGrounded("q")).toBeNull();
      expect(post).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not ask when the count cannot be written", async () => {
    const file = path.join(dir, "not-a-folder");
    fs.writeFileSync(file, "");
    vi.stubEnv("ANTHROPIC_USAGE_DIR", file);
    expect(await askGatewayGrounded("q")).toBeNull();
    expect(post).not.toHaveBeenCalled();
  });

  it("leaves a failing service alone after two failures in a row", async () => {
    post.mockRejectedValue({ response: { status: 429 } });
    expect(await Promise.all(Array.from({ length: 5 }, () => askGatewayGrounded("q")))).toEqual(Array(5).fill(null));
    expect(post).toHaveBeenCalledTimes(2);
  });

  it("asks one question at a time, however many the job sends", async () => {
    let open = 0;
    let most = 0;
    post.mockImplementation(async () => {
      most = Math.max(most, ++open);
      await new Promise(resolve => setTimeout(resolve, 5));
      open--;
      return { data: ANSWER };
    });
    const answers = await Promise.all(Array.from({ length: 4 }, () => askGatewayGrounded("q")));
    expect(answers.every(Boolean)).toBe(true);
    expect(most).toBe(1);
  });

  it("an answer without a single source is not a search", async () => {
    post.mockResolvedValue({ data: { stop_reason: "end_turn", content: [{ type: "text", text: "TEA: 90%" }] } });
    expect(await askGatewayGrounded("q")).toBeNull();
  });

  it("a search refused inside a 200 counts as a failure too", async () => {
    const refused = { type: "web_search_tool_result", content: { type: "web_search_tool_result_error", error_code: "too_many_requests" } };
    post.mockResolvedValue({ data: { stop_reason: "end_turn", content: [refused, { type: "text", text: "TEA: 90%" }] } });
    for (let i = 0; i < 4; i++) expect(await askGatewayGrounded("q")).toBeNull();
    expect(post).toHaveBeenCalledTimes(2);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("too_many_requests"));
  });
});
