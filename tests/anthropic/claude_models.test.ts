import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  TESTED_CLAUDE_MODELS,
  currentClaudeModel,
  newestClaudeModel,
  resetClaudeModels,
  resolveClaudeModel,
  testedClaudeModelBehind,
  withClaudeModel,
} from "../../classes/claudeModels";

const apiError = (status: number, message: string) => Object.assign(new Error(message), { status });

/** A client whose Models API answers `ids`, or fails when given an error. */
function client(ids: string[] | Error) {
  const seen = { lists: 0 };
  return {
    seen,
    models: {
      async *list() {
        seen.lists += 1;
        if (ids instanceof Error) throw ids;
        for (const id of ids) yield { id };
      },
    },
  };
}

const NEXT_OPUS = ["claude-opus-5-5", "claude-opus-9", "claude-opus-5-6", "claude-haiku-4-5-20251001"];

beforeEach(() => resetClaudeModels());
afterAll(() => resetClaudeModels());

describe("newestClaudeModel", () => {
  it("compares versions as numbers, per tier", () => {
    const ids = ["claude-opus-5-6", "claude-opus-5-10", "claude-opus-5", "claude-sonnet-6", "claude-sonnet-5-6"];
    expect(newestClaudeModel(ids, "opus")).toBe("claude-opus-5-10");
    expect(newestClaudeModel(ids, "sonnet")).toBe("claude-sonnet-6");
    expect(newestClaudeModel(ids, "haiku")).toBeUndefined();
  });

  it("ignores dated snapshots, variants and other families", () => {
    const ids = [
      "claude-haiku-4-5-20251001",
      "claude-haiku-5-5",
      "claude-haiku-9-fast",
      "claude-fable-9",
      "claude-3-haiku-20240307",
    ];
    expect(newestClaudeModel(ids, "haiku")).toBe("claude-haiku-5-5");
  });
});

describe("testedClaudeModelBehind", () => {
  it("names the tested model only for a newer one of its tier", () => {
    expect(testedClaudeModelBehind("claude-opus-9")).toBe(TESTED_CLAUDE_MODELS.opus);
    expect(testedClaudeModelBehind(TESTED_CLAUDE_MODELS.opus)).toBeUndefined();
    expect(testedClaudeModelBehind("claude-opus-5")).toBeUndefined();
    expect(testedClaudeModelBehind("some-other-model")).toBeUndefined();
  });
});

describe("resolveClaudeModel", () => {
  it("turns a tier into its newest listed model and reads the list once", async () => {
    const c = client(NEXT_OPUS);
    expect(currentClaudeModel("opus")).toBe(TESTED_CLAUDE_MODELS.opus);
    const both = await Promise.all([resolveClaudeModel(c, "opus"), resolveClaudeModel(c, "opus")]);
    expect(both).toEqual(["claude-opus-9", "claude-opus-9"]);
    expect(await resolveClaudeModel(c, "haiku")).toBe(TESTED_CLAUDE_MODELS.haiku);
    expect(currentClaudeModel("opus")).toBe("claude-opus-9");
    expect(c.seen.lists).toBe(1);
  });

  it("keeps a full id as given, without a request", async () => {
    const c = client(NEXT_OPUS);
    expect(await resolveClaudeModel(c, "claude-opus-5-5")).toBe("claude-opus-5-5");
    expect(c.seen.lists).toBe(0);
  });

  it("uses the tested model when the list fails or the client has none", async () => {
    const c = client(apiError(500, "down"));
    expect(await resolveClaudeModel(c, "sonnet")).toBe(TESTED_CLAUDE_MODELS.sonnet);
    expect(await resolveClaudeModel(c, "sonnet")).toBe(TESTED_CLAUDE_MODELS.sonnet);
    expect(c.seen.lists).toBe(1);
    resetClaudeModels();
    expect(await resolveClaudeModel({}, "haiku")).toBe(TESTED_CLAUDE_MODELS.haiku);
  });
});

describe("withClaudeModel", () => {
  /** Runs one call that `fail` may reject, and reports the models it was sent to. */
  async function run(model: string, fail: (id: string) => Error | undefined) {
    const sent: string[] = [];
    const result = await withClaudeModel(client(NEXT_OPUS), model, async id => {
      sent.push(id);
      const error = fail(id);
      if (error) throw error;
      return id;
    }).catch((e: Error) => e);
    return { sent, result };
  }

  it("asks the tested model when a newer one rejects the request", async () => {
    const { sent, result } = await run("opus", id =>
      id === "claude-opus-9" ? apiError(400, "thinking: not supported") : undefined,
    );
    expect(sent).toEqual(["claude-opus-9", TESTED_CLAUDE_MODELS.opus]);
    expect(result).toBe(TESTED_CLAUDE_MODELS.opus);
  });

  it("does not ask again about credit, limits or an outage", async () => {
    for (const error of [
      apiError(400, "Your credit balance is too low"),
      apiError(400, "You have reached your specified API usage limits."),
      apiError(429, "rate limited"),
      apiError(529, "overloaded"),
    ]) {
      const { sent, result } = await run("opus", () => error);
      expect(sent).toEqual(["claude-opus-9"]);
      expect(result).toBe(error);
    }
  });

  it("does not replace a pinned id", async () => {
    const error = apiError(404, "model not found");
    const { sent, result } = await run("claude-opus-9", () => error);
    expect(sent).toEqual(["claude-opus-9"]);
    expect(result).toBe(error);
  });
});
