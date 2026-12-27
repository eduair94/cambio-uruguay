import axios from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { __resetGatewayForTests, askGatewayJSON } from "../classes/claude_gateway";

vi.mock("axios");
const get = vi.mocked(axios.get);
const post = vi.mocked(axios.post);
const SCHEMA = { type: "object", required: ["n"], properties: { n: { type: "number" } } };
const ask = () => askGatewayJSON<{ n: number }>({ system: "s", prompt: "p", schema: SCHEMA, line: "haiku", maxTokens: 50 });

describe("a fixed-schema answer from the owner's Claude plan", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    __resetGatewayForTests();
    vi.stubEnv("CLAUDE_CLI_API_KEY", "test-key");
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    get.mockResolvedValue({ data: { data: [{ id: "claude-haiku-5-5", line: "haiku", created_at: "2026-10-01" }] } });
    post.mockResolvedValue({ data: { stop_reason: "end_turn", content: [{ type: "text", text: '{"n":3}' }] } });
  });

  it("sends the closed schema and returns the parsed value", async () => {
    expect(await ask()).toEqual({ value: { n: 3 }, model: "claude-haiku-5-5" });
    expect(post.mock.calls[0][1]).toMatchObject({ model: "claude-haiku-5-5", output_config: { format: { type: "json_schema", schema: { additionalProperties: false } } } });
  });

  it.each([
    ["a cut answer", { data: { stop_reason: "max_tokens", content: [{ type: "text", text: '{"n":3}' }] } }],
    ["text that is not JSON", { data: { stop_reason: "end_turn", content: [{ type: "text", text: "no puedo" }] } }],
  ])("says %s cannot be used", async (_, answer) => {
    post.mockResolvedValue(answer);
    expect(await ask()).toBe("unusable");
  });

  it("is null when the plan refuses, and asks nothing without a key", async () => {
    post.mockRejectedValue({ response: { status: 429 } });
    expect(await ask()).toBeNull();
    post.mockClear();
    vi.stubEnv("CLAUDE_CLI_API_KEY", "");
    expect(await ask()).toBeNull();
    expect(post).not.toHaveBeenCalled();
  });
});
