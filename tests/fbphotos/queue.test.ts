import { describe, expect, it } from "vitest";
import { ReadBreaker, listedLooksWhole, pausedUntil, pruneTargets, retryDelayDays, selectTargets, spreadPending, type QueueDoc } from "../../classes/fbphotos/queue";
import type { ListedItem } from "../../classes/fbphotos/types";

const now = new Date("2026-12-07T12:00:00.000Z");
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
const listed = (...items: ListedItem[]) => new Map(items.map(item => [item.id, item]));
const doc = (id: string, extra: Partial<QueueDoc> = {}): QueueDoc => ({ id, readAt: null, found: false, gone: false, nextTryAt: null, requestedAt: null, ...extra });

describe("selectTargets", () => {
  it("puts requested items first, then new ones by tier and recency, then rereads oldest first", () => {
    const items = listed(
      { id: "1", tier: 3, firstSeen: "2026-12-06", lastSeen: "" },
      { id: "2", tier: 1, firstSeen: "2026-12-01", lastSeen: "" },
      { id: "3", tier: 1, firstSeen: "2026-12-05", lastSeen: "" },
      { id: "4", tier: 3, firstSeen: "2026-11-01", lastSeen: "" },
      { id: "5", tier: 2, firstSeen: "2026-11-01", lastSeen: "" },
      { id: "6", tier: 2, firstSeen: "2026-11-01", lastSeen: "" },
    );
    const docs = new Map([
      ["4", doc("4", { requestedAt: ago(1) })],
      ["5", doc("5", { readAt: ago(40), found: true })],
      ["6", doc("6", { readAt: ago(35), found: true })],
    ]);
    expect(selectTargets(items, docs, now, 10)).toEqual(["4", "3", "2", "1", "5", "6"]);
    expect(selectTargets(items, docs, now, 2)).toEqual(["4", "3"]);
  });
  it("skips a gone item read two days ago, fresh reads and items waiting for a retry", () => {
    const items = listed(
      { id: "1", tier: 1, firstSeen: "", lastSeen: "" },
      { id: "2", tier: 1, firstSeen: "", lastSeen: "" },
      { id: "3", tier: 1, firstSeen: "", lastSeen: "" },
      { id: "4", tier: 1, firstSeen: "", lastSeen: "" },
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
    const items = listed({ id: "1", tier: 3, firstSeen: "2026-01-01", lastSeen: "" }, { id: "2", tier: 1, firstSeen: "2026-01-01", lastSeen: "" });
    expect(selectTargets(items, new Map([["1", doc("1", { requestedAt: ago(10) })]]), now, 10)).toEqual(["2", "1"]);
  });
});

describe("selectTargets, the lanes of unavailable, watched and unseen items", () => {
  const today = now.toISOString().slice(0, 10);
  const day = (n: number) => ago(n).slice(0, 10);
  const row = (id: string, tier = 1, lastSeen = today): ListedItem => ({ id, tier, firstSeen: "2026-11-01", lastSeen });
  const read = (id: string, readDaysAgo: number, extra: Partial<QueueDoc> = {}) => doc(id, { readAt: ago(readDaysAgo), found: true, ...extra });

  it("reads a watched item read 25 hours ago first, before a requested one", () => {
    const docs = new Map([
      ["1", doc("1", { requestedAt: ago(0.5) })],
      ["2", read("2", 25 / 24)],
    ]);
    expect(selectTargets(listed(row("1"), row("2")), docs, now, 10, new Set(["2"]))).toEqual(["2", "1"]);
  });
  it("never reads a sold item again, not even a watched one", () => {
    const docs = new Map([["1", read("1", 40, { gone: true, state: "sold", stateSince: ago(40) })]]);
    expect(selectTargets(listed(row("1")), docs, now, 10, new Set(["1"]))).toEqual([]);
  });
  it("re-reads a reserved item every 3 days for 30 days since it changed, listed or not", () => {
    const reserved = (since: number) => new Map([["1", read("1", 4, { gone: true, state: "reserved", stateSince: ago(since) })]]);
    expect(selectTargets(listed(), reserved(10), now, 10)).toEqual(["1"]);
    expect(selectTargets(listed(), reserved(31), now, 10)).toEqual([]);
  });
  it("lane 4 takes at most 12 items the harvest stopped seeing, the best tier first", () => {
    const rows = Array.from({ length: 20 }, (_, n) => row(String(n + 1), n < 10 ? 3 : 1, day(3)));
    const docs = new Map(rows.map(item => [item.id, read(item.id, 5)]));
    const targets = selectTargets(listed(...rows), docs, now, 40);
    expect(targets).toHaveLength(12);
    expect(targets.slice(0, 10)).toEqual(["11", "12", "13", "14", "15", "16", "17", "18", "19", "20"]);
  });
  it("leaves out of lane 4 an item the harvest saw today", () => {
    expect(selectTargets(listed(row("1", 1, today)), new Map([["1", read("1", 5)]]), now, 10)).toEqual([]);
  });
  it("re-reads once a legacy gone item without a state, like a paused one", () => {
    expect(selectTargets(listed(), new Map([["1", read("1", 4, { gone: true })]]), now, 10)).toEqual(["1"]);
    expect(selectTargets(listed(), new Map([["1", read("1", 2, { gone: true })]]), now, 10)).toEqual([]);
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
    expect(pruneTargets(docs, listed({ id: "4", tier: 1, firstSeen: "", lastSeen: "" }), now, 10).deleteDoc).toEqual(["1", "5"]);
    expect(pruneTargets(docs, listed(), now, 1).deleteDoc).toEqual(["1"]);
  });
  const photos = [{ name: "fb/1/a.jpg", fileId: "f", width: 1, height: 1, bytes: 1 }];
  it("keeps the record of an unlisted sold item and drops only its photos", () => {
    const result = pruneTargets([doc("1", { readAt: ago(20), found: true, gone: true, state: "sold", stateSince: ago(20), photos })], listed(), now, 10);
    expect(result).toEqual({ deleteDoc: [], dropPhotos: ["1"] });
  });
  it("deletes an unlisted live item whole", () => {
    expect(pruneTargets([doc("1", { readAt: ago(20), found: true, state: "live", photos })], listed(), now, 10)).toEqual({ deleteDoc: ["1"], dropPhotos: [] });
  });
  it("keeps the record of a watched live unlisted item and drops only its photos", () => {
    const result = pruneTargets([doc("1", { readAt: ago(20), found: true, state: "live", photos })], listed(), now, 10, new Set(["1"]));
    expect(result).toEqual({ deleteDoc: [], dropPhotos: ["1"] });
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

describe("spreadPending", () => {
  const targets = Array.from({ length: 40 }, (_, index) => `t${index}`);
  const pending = ["p1", "p2", "p3", "p4", "p5", "p6"];
  it("puts a few pending contacts far apart, within the run's budget", () => {
    const run = spreadPending(targets, pending, new Map(), now, 40);
    expect(run).toHaveLength(40);
    const at = run.flatMap((id, index) => (id.startsWith("p") ? [index] : []));
    expect(at).toEqual([0, 10, 20, 30]);
    expect(run.filter(id => id.startsWith("t"))).toEqual(targets.slice(0, 36));
  });
  it("leaves out what is waiting for a retry, was sold or is already planned", () => {
    const docs = new Map([
      ["p1", doc("p1", { nextTryAt: ago(-1) })],
      ["p2", doc("p2", { state: "sold" })],
    ]);
    expect(spreadPending(["p3", "t1"], ["p1", "p2", "p3"], docs, now, 40)).toEqual(["p3", "t1"]);
  });
  it("changes nothing without pending contacts", () => expect(spreadPending(targets, [], new Map(), now, 40)).toEqual(targets));
});
