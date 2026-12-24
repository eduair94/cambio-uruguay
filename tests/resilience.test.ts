import { describe, expect, it } from "vitest";
import { lastGoodIsRecent, withRetries } from "../classes/resilience";

describe("withRetries", () => {
  const failing = (times: number) => {
    let calls = 0;
    return {
      get calls() { return calls; },
      task: async () => { calls += 1; if (calls <= times) throw new TypeError("fetch failed"); return calls; },
    };
  };

  it("keeps trying through the pauses it was given, waiting each one", async () => {
    const source = failing(2);
    const waited: number[] = [];
    await expect(withRetries(source.task, { pausesMs: [5, 20], retryable: () => true, sleep: async ms => { waited.push(ms); } }))
      .resolves.toBe(3);
    expect(waited).toEqual([5, 20]);
  });

  it("throws the last error once the pauses run out", async () => {
    const source = failing(9);
    await expect(withRetries(source.task, { pausesMs: [0, 0], retryable: () => true })).rejects.toThrow("fetch failed");
    expect(source.calls).toBe(3);
  });

  it("never repeats a failure that repeating cannot fix", async () => {
    const source = failing(9);
    await expect(withRetries(source.task, { pausesMs: [0, 0], retryable: () => false })).rejects.toThrow("fetch failed");
    expect(source.calls).toBe(1);
  });
});

describe("lastGoodIsRecent", () => {
  const now = new Date("2026-12-23T15:00:00Z");
  it("accepts a reading inside the window and nothing else", () => {
    expect(lastGoodIsRecent("2026-12-23T14:10:00Z", 60 * 60_000, now)).toBe(true);
    expect(lastGoodIsRecent("2026-12-23T13:59:00Z", 60 * 60_000, now)).toBe(false);
    expect(lastGoodIsRecent(null, 60 * 60_000, now)).toBe(false);
    expect(lastGoodIsRecent("ayer", 60 * 60_000, now)).toBe(false);
  });
  it("does not trust a date well ahead of the clock", () => {
    expect(lastGoodIsRecent("2026-12-24T15:00:00Z", 60 * 60_000, now)).toBe(false);
  });
});
