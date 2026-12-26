import { describe, expect, it } from "vitest";
import { FB_PHOTOS_CONFIRM_MAX, FB_PHOTOS_RECHECK_MAX, FB_PHOTOS_SOLD_MAX, ReadBreaker, SessionProof, controlItems, listedLooksWhole, pausedUntil, pruneTargets, retryDelayDays, selectTargets, spreadPending, type QueueDoc } from "../../classes/fbphotos/queue";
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
  it("opens a sold item without photos once, newest sale first, after the rest of the run", () => {
    const sold = (id: string, extra: Partial<QueueDoc> = {}) => doc(id, { gone: true, state: "sold", stateSince: ago(3), photos: [], ...extra });
    const docs = new Map(
      [
        sold("old", { stateSince: ago(9) }), sold("new"), sold("done", { soldReadAt: ago(1) }), sold("expired", { stateSince: ago(65) }),
        sold("waiting", { nextTryAt: ago(-1) }), sold("copied", { photos: [{ name: "fb/1/a.jpg", fileId: "f", width: 1, height: 1, bytes: 1 }] }),
      ].map(row => [row.id, row]),
    );
    const items = listed({ id: "live", tier: 1, firstSeen: "2026-12-01", lastSeen: "" });
    expect(selectTargets(items, docs, now, 10)).toEqual(["live", "new", "old"]);
    expect(selectTargets(items, docs, now, 2)).toEqual(["live", "new"]);
    const many = new Map(Array.from({ length: 30 }, (_, index) => sold(`s${index}`)).map(row => [row.id, row]));
    expect(selectTargets(items, many, now, 40)).toHaveLength(1 + FB_PHOTOS_SOLD_MAX);
  });
  it("never reads again a sold item already opened, not even a watched one", () => {
    const docs = new Map([["1", read("1", 40, { gone: true, state: "sold", stateSince: ago(40), soldReadAt: ago(40) })]]);
    expect(selectTargets(listed(row("1")), docs, now, 10, new Set(["1"]))).toEqual([]);
  });
  it("re-reads a reserved item every 3 days for 30 days since it changed, listed or not", () => {
    const reserved = (since: number) => new Map([["1", read("1", 4, { gone: true, state: "reserved", stateSince: ago(since) })]]);
    expect(selectTargets(listed(), reserved(10), now, 10)).toEqual(["1"]);
    expect(selectTargets(listed(), reserved(31), now, 10)).toEqual([]);
  });
  it("lane 4 takes at most FB_PHOTOS_RECHECK_MAX items the harvest stopped seeing, the best tier first", () => {
    const rows = Array.from({ length: 30 }, (_, n) => row(String(n + 1), n < 20 ? 3 : 1, day(3)));
    const docs = new Map(rows.map(item => [item.id, read(item.id, 5)]));
    const targets = selectTargets(listed(...rows), docs, now, 40);
    expect(FB_PHOTOS_RECHECK_MAX).toBe(20);
    expect(targets).toHaveLength(FB_PHOTOS_RECHECK_MAX);
    expect(targets.slice(0, 10)).toEqual(["21", "22", "23", "24", "25", "26", "27", "28", "29", "30"]);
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
    const result = pruneTargets([doc("1", { readAt: ago(20), found: true, gone: true, state: "sold", stateSince: ago(80), photos })], listed(), now, 10);
    expect(result).toEqual({ deleteDoc: [], dropPhotos: ["1"] });
  });
  it("keeps the photos of a closed item while the sold pages show it", () => {
    for (const state of ["sold", "reserved", "paused"] as const) {
      expect(pruneTargets([doc("1", { readAt: ago(70), found: true, gone: true, state, stateSince: ago(70), photos })], listed(), now, 10)).toEqual({ deleteDoc: [], dropPhotos: [] });
    }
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

describe("adverts Facebook says are no longer available", () => {
  const item = (id: string, lastSeen = "2026-12-07"): ListedItem => ({ id, tier: 2, firstSeen: "2026-11-01", lastSeen });
  const removed = (id: string, since: number, read: number) => doc(id, { found: true, gone: true, state: "removed", stateSince: ago(since), readAt: ago(read) });
  it("reads one again a week later, and never after that says the same", () => {
    expect(selectTargets(listed(), new Map([["1", removed("1", 3, 3)]]), now, 10)).toEqual([]);
    expect(selectTargets(listed(), new Map([["1", removed("1", 8, 8)]]), now, 10)).toEqual(["1"]);
    expect(selectTargets(listed(item("1")), new Map([["1", removed("1", 60, 50)]]), now, 10)).toEqual([]);
  });
  it("a page that did not load is not the confirmation: it is read again", () => {
    const failed = { ...removed("1", 20, 8), failures: 1, nextTryAt: ago(7) };
    expect(selectTargets(listed(), new Map([["1", failed]]), now, 10)).toEqual(["1"]);
  });
  it("hundreds due the same day take a few reads per run and leave the rest to the other lanes", () => {
    const due = Array.from({ length: 300 }, (_, n) => removed(`9${n}`, 8, 8));
    const fresh = Array.from({ length: 60 }, (_, n) => item(`1${n}`));
    const targets = selectTargets(listed(...fresh), new Map(due.map(entry => [entry.id, entry])), now, 40);
    expect(targets).toHaveLength(40);
    expect(targets.filter(id => id.startsWith("9"))).toHaveLength(FB_PHOTOS_CONFIRM_MAX);
  });
  it("a control that loaded proves the session every time it is asked", async () => {
    const proof = new SessionProof(["1", "2", "3"]);
    const opened: string[] = [];
    const loads = async (id: string) => (opened.push(id), id !== "1");
    for (let round = 0; round < 8; round++) expect(await proof.check(loads)).toBe(true);
    expect(opened).toEqual(["1", ...Array(8).fill("2")]);
  });
  it("three controls that do not load mean a block; none left to open means nothing", async () => {
    const proof = new SessionProof(["1", "2", "3"]);
    expect(await proof.check(async () => false)).toBe(false);
    expect(await proof.check(async () => false)).toBeNull();
    expect(await new SessionProof([]).check(async () => true)).toBeNull();
  });
  it("neither trips the breaker nor resets it", () => {
    const breaker = new ReadBreaker();
    const gone = { found: false, gone: true, removed: true };
    const miss = { found: false, gone: false };
    for (let round = 0; round < 10; round++) expect(breaker.record(gone)).toBe(false);
    expect([breaker.record(miss), breaker.record(gone), breaker.record(miss), breaker.record(miss)]).toEqual([false, false, false, false]);
    expect(breaker.record(miss)).toBe(true);
  });
  it("proves the session with the live items seen most recently", () => {
    const docs = new Map([
      ["1", doc("1", { found: true, state: "live", readAt: ago(9) })],
      ["2", doc("2", { found: true, state: "live", readAt: ago(1) })],
      ["3", doc("3", { found: true, state: "sold", gone: true, readAt: ago(1) })],
      ["4", doc("4")],
    ]);
    expect(controlItems(listed(item("1"), item("2", "2026-12-05"), item("3"), item("4"), item("5")), docs, 2)).toEqual(["1", "2"]);
  });
  it("reads again what someone opened a day or more after the last read, once per visit", () => {
    const read = (readAt: number, requestedAt: number) => new Map([["1", doc("1", { found: true, state: "live", readAt: ago(readAt), requestedAt: ago(requestedAt) })]]);
    expect(selectTargets(listed(item("1")), read(4, 0.1), now, 10)).toEqual(["1"]);
    expect(selectTargets(listed(item("1")), read(0.5, 0.1), now, 10)).toEqual([]);
    expect(selectTargets(listed(item("1")), read(2, 3), now, 10)).toEqual([]);
  });
});
