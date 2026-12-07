import { describe, expect, it } from "vitest";
import { ReadBreaker, listedLooksWhole, pausedUntil, pruneTargets, retryDelayDays, selectTargets, type QueueDoc } from "../../classes/fbphotos/queue";
import type { ListedItem } from "../../classes/fbphotos/types";

const now = new Date("2026-12-07T12:00:00.000Z");
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
const listed = (...items: ListedItem[]) => new Map(items.map(item => [item.id, item]));
const doc = (id: string, extra: Partial<QueueDoc> = {}): QueueDoc => ({ id, readAt: null, found: false, gone: false, nextTryAt: null, requestedAt: null, ...extra });

describe("selectTargets", () => {
  it("puts requested items first, then new ones by tier and recency, then rereads oldest first", () => {
    const items = listed(
      { id: "1", tier: 3, firstSeen: "2026-12-06" },
      { id: "2", tier: 1, firstSeen: "2026-12-01" },
      { id: "3", tier: 1, firstSeen: "2026-12-05" },
      { id: "4", tier: 3, firstSeen: "2026-11-01" },
      { id: "5", tier: 2, firstSeen: "2026-11-01" },
      { id: "6", tier: 2, firstSeen: "2026-11-01" },
    );
    const docs = new Map([
      ["4", doc("4", { requestedAt: ago(1) })],
      ["5", doc("5", { readAt: ago(40), found: true })],
      ["6", doc("6", { readAt: ago(35), found: true })],
    ]);
    expect(selectTargets(items, docs, now, 10)).toEqual(["4", "3", "2", "1", "5", "6"]);
    expect(selectTargets(items, docs, now, 2)).toEqual(["4", "3"]);
  });
  it("skips gone items, fresh reads and items waiting for a retry", () => {
    const items = listed(
      { id: "1", tier: 1, firstSeen: "" },
      { id: "2", tier: 1, firstSeen: "" },
      { id: "3", tier: 1, firstSeen: "" },
      { id: "4", tier: 1, firstSeen: "" },
    );
    const docs = new Map([
      ["1", doc("1", { readAt: ago(2), found: true, gone: true })],
      ["2", doc("2", { readAt: ago(2), found: true })],
      ["3", doc("3", { readAt: ago(1), nextTryAt: new Date(now.getTime() + 3_600_000).toISOString() })],
      ["4", doc("4", { readAt: ago(2), nextTryAt: ago(0.1) })],
    ]);
    expect(selectTargets(items, docs, now, 10)).toEqual(["4"]);
  });
  it("never reads a requested id that no directory publishes", () => {
    expect(selectTargets(listed(), new Map([["9", doc("9", { requestedAt: ago(0) })]]), now, 10)).toEqual([]);
  });
  it("does not let an old request jump the queue", () => {
    const items = listed({ id: "1", tier: 3, firstSeen: "2026-01-01" }, { id: "2", tier: 1, firstSeen: "2026-01-01" });
    expect(selectTargets(items, new Map([["1", doc("1", { requestedAt: ago(10) })]]), now, 10)).toEqual(["2", "1"]);
  });
});

describe("pruneTargets", () => {
  it("deletes unlisted items nobody asked for or read in 14 days", () => {
    const docs = [
      doc("1", { readAt: ago(20) }),
      doc("2", { readAt: ago(20), requestedAt: ago(3) }),
      doc("3", { readAt: ago(5) }),
      doc("4", { readAt: ago(30) }),
      doc("5", { requestedAt: ago(15) }),
    ];
    expect(pruneTargets(docs, listed({ id: "4", tier: 1, firstSeen: "" }), now, 10)).toEqual(["1", "5"]);
    expect(pruneTargets(docs, listed(), now, 1)).toEqual(["1"]);
  });
});

describe("retryDelayDays and listedLooksWhole", () => {
  it("waits longer after each failure", () => {
    expect([1, 2, 3, 4, 9].map(retryDelayDays)).toEqual([1, 3, 7, 30, 30]);
  });
  it("refuses to delete by absence after an empty or collapsed list", () => {
    expect(listedLooksWhole(0, null)).toBe(false);
    expect(listedLooksWhole(100, null)).toBe(true);
    expect(listedLooksWhole(59, 100)).toBe(false);
    expect(listedLooksWhole(60, 100)).toBe(true);
  });
});

describe("ReadBreaker", () => {
  const miss = { found: false, gone: false };
  it("trips after four reads in a row without an item", () => {
    const breaker = new ReadBreaker();
    expect([breaker.record(miss), breaker.record(miss), breaker.record(miss)]).toEqual([false, false, false]);
    expect(breaker.record(miss)).toBe(true);
  });
  it("a found or a sold item resets the count: scattered misses never trip", () => {
    const breaker = new ReadBreaker();
    for (let round = 0; round < 10; round++) {
      breaker.record(miss);
      breaker.record(miss);
      breaker.record(miss);
      expect(breaker.record(round % 2 ? { found: true, gone: false } : { found: false, gone: true })).toBe(false);
    }
  });
});

describe("pausedUntil", () => {
  it("is the stored time while it is in the future, and null otherwise", () => {
    const later = new Date(now.getTime() + 3_600_000).toISOString();
    expect(pausedUntil({ pausedUntil: later }, now)).toBe(later);
    expect(pausedUntil({ pausedUntil: ago(0.01) }, now)).toBeNull();
    expect(pausedUntil({ pausedUntil: "nonsense" }, now)).toBeNull();
    expect(pausedUntil({}, now)).toBeNull();
    expect(pausedUntil(null, now)).toBeNull();
  });
});
