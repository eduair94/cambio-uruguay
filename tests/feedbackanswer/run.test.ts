import { afterEach, describe, expect, it, vi } from "vitest";
import { lastJson, newestModel } from "../../classes/claude_gateway";
import { answerPending, MAX_PER_DAY, MAX_PER_RUN, PER_MESSAGE_MS, START_WITHIN_MS, type RunDeps } from "../../classes/feedbackanswer/run";
import { REPLY_TOKEN_LABEL, resultOf, type SendResult } from "../../classes/feedbackanswer/send";
import type { AutoAnswerRecord, PendingMessage, Verdict } from "../../classes/feedbackanswer/types";
import fs from "fs";
import path from "path";

const pending: PendingMessage = { id: "1", createdAt: new Date("2026-12-24T12:00:00Z"), message: "¿?", path: "/", attempts: 1 };
const answer: Verdict = { kind: "answer", answer: { basis: "site", text: "Sí.", sources: ["https://cambio-uruguay.com/a"], model: "m" } };

function run(over: Partial<RunDeps> = {}) {
  const saved: AutoAnswerRecord[] = [];
  const sent: string[] = [];
  const limits: number[] = [];
  const deps: RunDeps = {
    now: new Date("2026-12-24T13:00:00Z"),
    loadPending: async (_, limit) => (limits.push(limit), [pending]),
    countSent: async () => 0,
    answer: async () => answer,
    send: async (_, text) => (sent.push(text), "sent"),
    save: async (_, record) => void saved.push({ ...record }),
    log: () => {},
    ...over,
  };
  return { result: answerPending(deps), saved, sent, limits };
}

afterEach(() => vi.useRealTimers());

describe("answerPending", () => {
  it("sends the answer and records where it came from", async () => {
    const { result, saved, sent, limits } = run();
    expect(await result).toEqual({ sent: 1, person: 0, retry: 0 });
    expect(sent).toEqual(["Sí."]);
    expect(limits).toEqual([MAX_PER_RUN]);
    expect(saved[0]).toMatchObject({ status: "sent", basis: "site", attempts: 2, reason: null });
  });

  it("sends nothing when the message is for a person or has to wait", async () => {
    for (const kind of ["person", "retry"] as const) {
      const { result, saved, sent } = run({ answer: async () => ({ kind, reason: "x" }) });
      await result;
      expect(sent).toEqual([]);
      expect(saved[0]).toMatchObject({ status: kind, reason: "x" });
    }
  });

  it("has the answer on record before it goes out, and corrects it when it did not", async () => {
    const outcome = async (sent: SendResult) => {
      const { result, saved } = run({ send: async () => (expect(saved).toHaveLength(1), sent) });
      await result;
      return saved.map(record => record.status);
    };
    expect(await outcome("sent")).toEqual(["sent", "sent"]);
    expect(await outcome("unconfirmed")).toEqual(["sent", "sent"]);
    expect(await outcome("retry")).toEqual(["sent", "retry"]);
    expect(await outcome("closed")).toEqual(["sent", "person"]);
    expect(await outcome("refused")).toEqual(["sent", "person"]);
  });

  it("ends before the next run starts", async () => {
    vi.useFakeTimers();
    const stuck = run({ loadPending: async () => [pending, pending], answer: () => new Promise(() => {}) });
    await vi.advanceTimersByTimeAsync(PER_MESSAGE_MS);
    expect(await stuck.result).toEqual({ sent: 0, person: 0, retry: 1 });
    expect(START_WITHIN_MS + PER_MESSAGE_MS).toBeLessThan(14 * 60_000);
  });

  it("stops at the daily cap", async () => {
    const { result, limits, sent } = run({ countSent: async () => MAX_PER_DAY });
    await result;
    expect([limits, sent]).toEqual([[], []]);
    const almost = run({ countSent: async () => MAX_PER_DAY - 2 });
    await almost.result;
    expect(almost.limits).toEqual([2]);
  });
});

describe("the way out", () => {
  it("reads the route's answers", () => {
    expect([200, 409, 404, 410, 400].map(resultOf)).toEqual(["sent", "closed", "closed", "closed", "refused"]);
    expect([502, 503].map(resultOf)).toEqual(["retry", "retry"]);
    expect([500, 504, 524].map(resultOf)).toEqual(["unconfirmed", "unconfirmed", "unconfirmed"]);
  });

  it("signs with the label the route expects", () => {
    const route = fs.readFileSync(path.resolve(__dirname, "../../app/server/utils/feedbackReply.ts"), "utf8");
    expect(route).toContain(`REPLY_TOKEN_LABEL = '${REPLY_TOKEN_LABEL}'`);
  });
});

describe("the gateway client", () => {
  it("takes the newest model of a line", () => {
    const models = [
      { id: "claude-sonnet-5-5", line: "sonnet", created_at: "2026-09-28" },
      { id: "claude-sonnet-5-6", line: "sonnet", created_at: "2026-12-21" },
      { id: "claude-opus-5-6", line: "opus", created_at: "2026-12-22" },
    ];
    expect(newestModel(models, "sonnet")).toBe("claude-sonnet-5-6");
    expect(newestModel(models, "haiku")).toBeNull();
  });

  it("finds the JSON after the prose", () => {
    expect(lastJson('El {dato} es: {"a": {"b": 1}}')).toEqual({ a: { b: 1 } });
    expect(lastJson("nada")).toBeNull();
  });
});
