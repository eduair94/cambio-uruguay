import { describe, expect, it } from "vitest";
import { catalogRefusal, dueStreams, LAND_STREAMS, mergePart, publicMeta, recordPart, sourceReadAt, type LandDoc, type LandSourceState } from "../../classes/terrenos/store";
import type { LandPart, LandReading } from "../../classes/terrenos/types";
import { reading } from "./factory";

const part = (listings: LandReading[], over: Partial<LandPart> = {}): LandPart => ({
  source: "infocasas", stream: "terrenos/maldonado", readAt: "2026-12-26T09:00:00.000Z", listings, withdrawn: [], total: listings.length, seen: listings.length, whole: true,
  pages: 10, failed: 0, pending: 0, note: "", ...over,
});
const run = (stored: ReadonlyMap<string, LandDoc>, day: number, listings: LandReading[], over: Partial<LandPart> = {}) =>
  mergePart(stored, part(listings, { readAt: `2026-12-${day}T09:00:00.000Z`, ...over }));

describe("what a list changes", () => {
  const a = reading({ id: "infocasas:1", amount: 60_000 }), b = reading({ id: "infocasas:2" });
  const first = run(new Map(), 20, [a, b]);
  it("writes a new advert once and then only moves its date", () => {
    expect(first.changed).toHaveLength(2);
    const second = run(first.docs, 21, [{ ...a, lastSeen: "otra" }, b]);
    expect(second).toMatchObject({ changed: [], same: ["infocasas:1", "infocasas:2"], missed: [], retired: [] });
    expect(second.docs.get("infocasas:1")).toMatchObject({ firstSeen: "2026-12-20T09:00:00.000Z", lastSeen: "2026-12-21T09:00:00.000Z" });
  });
  it("adds a price only when it changes", () => {
    const second = run(first.docs, 21, [{ ...a, amount: 54_000 }, b]);
    expect(second.docs.get("infocasas:1")!.prices).toEqual([{ day: "2026-12-20", amount: 60_000, currency: "USD" }, { day: "2026-12-21", amount: 54_000, currency: "USD" }]);
  });
  it("writes the day an advert's own page was read, or it would be read again on every run", () => {
    const land = reading({ id: "casasweb:CW1", source: "casasweb", stream: "campos", detailReadAt: "2026-12-01T00:00:00.000Z" }), own = { source: "casasweb", stream: "campos" } as const;
    const before = run(new Map(), 20, [land], own);
    expect(run(before.docs, 21, [{ ...land, detailReadAt: "2026-12-21T00:00:00.000Z" }], own).changed).toHaveLength(1);
  });
  it("an advert is gone after missing from two whole reads of its list, never from a partial one", () => {
    const partial = run(first.docs, 21, [b], { whole: false });
    expect(partial).toMatchObject({ missed: [], retired: [] });
    const once = run(first.docs, 21, [b]);
    expect(once.missed).toEqual(["infocasas:1"]);
    expect(once.docs.get("infocasas:1")!.retiredAt).toBeNull();
    expect(run(once.docs, 22, [b]).retired).toEqual(["infocasas:1"]);
    expect(run(once.docs, 22, [a, b]).docs.get("infocasas:1")).toMatchObject({ missed: 0, retiredAt: null });
  });
  it("what the portal shows as sold leaves at once, and comes back with its history", () => {
    const sold = run(first.docs, 21, [b], { withdrawn: ["infocasas:1"], whole: false });
    expect(sold.retired).toEqual(["infocasas:1"]);
    expect(run(sold.docs, 22, [a, b]).docs.get("infocasas:1")).toMatchObject({ firstSeen: "2026-12-20T09:00:00.000Z", retiredAt: null });
  });
  it("a list never touches the adverts of another list or another portal", () => {
    expect(run(first.docs, 21, [reading({ id: "infocasas:9" })], { stream: "terrenos/rocha" })).toMatchObject({ missed: [], retired: [] });
    expect(run(first.docs, 21, [reading({ id: "casasweb:CW1", source: "casasweb" })], { source: "casasweb" })).toMatchObject({ missed: [], retired: [] });
  });
  it("an empty list, or half of what is stored, is no evidence that the rest is gone", () => {
    const many = Array.from({ length: 40 }, (_, index) => reading({ id: `infocasas:${100 + index}` })), stored = run(new Map(), 20, many).docs;
    expect(run(stored, 21, [])).toMatchObject({ whole: false, missed: [] });
    expect(run(stored, 21, many.slice(0, 15))).toMatchObject({ whole: false, missed: [] });
    expect(run(stored, 21, many.slice(0, 30)).missed).toHaveLength(10);
    // A department with one advert is one sale away from none.
    const last = run(new Map(), 20, [reading({ id: "infocasas:7" })]).docs, gone = run(last, 21, []);
    expect(gone).toMatchObject({ whole: true, missed: ["infocasas:7"], retired: [] });
    expect(run(gone.docs, 22, []).retired).toEqual(["infocasas:7"]);
    // Ten days later nobody has seen the others: the list is that short.
    expect(mergePart(stored, part(many.slice(0, 15), { readAt: "2027-01-02T09:00:00.000Z" })).whole).toBe(true);
  });
});

describe("which lists are read next", () => {
  const state: LandSourceState = { key: "casasweb", since: "2026-12-20T00:00:00.000Z", streams: {} }, now = Date.parse("2026-12-26T09:00:00.000Z");
  const land = part([reading()], { source: "casasweb", stream: "chacras" });
  it("the ones never read first, then the oldest, and none read in the last hours", () => {
    expect(dueStreams(state, now, 20)).toEqual(LAND_STREAMS.casasweb);
    const read = recordPart(state, land, true, true);
    expect(dueStreams(read, now, 20)).toEqual(["terrenos", "campos"]);
    expect(dueStreams({ ...read, streams: { ...read.streams, terrenos: "2026-12-24T00:00:00.000Z" } }, now, 20)).toEqual(["campos", "terrenos"]);
  });
  it("a list with adverts waiting for their page is due again, and its newest adverts alone change nothing", () => {
    expect(recordPart(state, { ...land, pending: 3 }, true, true)).toBe(state);
    expect(recordPart(state, land, false, false)).toBe(state);
  });
  it("a list that did not come whole waits its turn, and then goes behind the others", () => {
    const failed = recordPart(state, land, false, true), hours = (value: number) => Date.parse(land.readAt) + value * 3_600_000;
    expect(failed.streams).toEqual({});
    expect(dueStreams(failed, hours(4), 20)).toEqual(["terrenos", "campos"]);
    expect(dueStreams(failed, hours(12), 20)).toEqual(["terrenos", "campos", "chacras"]);
  });
  it("a portal is as old as its oldest list, and one that never answered as its first attempt", () => {
    const read = recordPart(state, land, true, true);
    expect(sourceReadAt(read)).toBe(state.since);
    const all = { ...state, streams: Object.fromEntries(LAND_STREAMS.casasweb.map((stream, index) => [stream, `2026-12-2${index + 3}T00:00:00.000Z`])) };
    expect(sourceReadAt(all)).toBe("2026-12-23T00:00:00.000Z");
    expect(publicMeta({ generatedAt: "2026-12-26T09:00:00.000Z" } as never, new Map([["casasweb", all]]))).toMatchObject({
      sourceReadAt: "2026-12-23T00:00:00.000Z", sources: [{ source: "casasweb", readAt: "2026-12-23T00:00:00.000Z" }],
    });
  });
});

describe("what is not published", () => {
  it("a directory that lost half its adverts", () => {
    const meta = { total: 1_000, generatedAt: "2026-12-26T09:00:00.000Z" };
    expect(catalogRefusal({ ...meta, total: 400 } as never, meta)).toMatch(/cayó/);
    expect(catalogRefusal({ ...meta, total: 0 } as never, null)).toMatch(/vacío/);
    expect(catalogRefusal({ ...meta, total: 900 } as never, meta)).toBeNull();
  });
});
