import { describe, expect, it } from "vitest";
import { catalogRefusal, harvestRefusal, mergeHarvest, sourceState, type LandDoc } from "../../classes/terrenos/store";
import type { LandHarvest, LandReading } from "../../classes/terrenos/types";
import { reading } from "./factory";

const harvest = (listings: LandReading[], over: Partial<LandHarvest> = {}): LandHarvest => ({
  source: "infocasas", mode: "full", readAt: "2026-12-26T09:00:00.000Z", listings, withdrawn: [], streams: [], complete: true, pagesRequested: 100, failedPages: 0, note: "", ...over,
});
const run = (stored: ReadonlyMap<string, LandDoc>, day: number, listings: LandReading[], over: Partial<LandHarvest> = {}) =>
  mergeHarvest(stored, harvest(listings, { readAt: `2026-12-${day}T09:00:00.000Z`, ...over }));

describe("what a read changes", () => {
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
  it("an advert is gone after missing from two complete reads, never from a partial one", () => {
    const partial = run(first.docs, 21, [b], { complete: false });
    expect(partial).toMatchObject({ missed: [], retired: [] });
    const once = run(first.docs, 21, [b]);
    expect(once.missed).toEqual(["infocasas:1"]);
    expect(once.docs.get("infocasas:1")!.retiredAt).toBeNull();
    expect(run(once.docs, 22, [b]).retired).toEqual(["infocasas:1"]);
    expect(run(once.docs, 22, [a, b]).docs.get("infocasas:1")).toMatchObject({ missed: 0, retiredAt: null });
  });
  it("what the portal shows as sold leaves at once, and comes back with its history", () => {
    const sold = run(first.docs, 21, [b], { withdrawn: ["infocasas:1"], complete: false });
    expect(sold.retired).toEqual(["infocasas:1"]);
    expect(run(sold.docs, 22, [a, b]).docs.get("infocasas:1")).toMatchObject({ firstSeen: "2026-12-20T09:00:00.000Z", retiredAt: null });
  });
  it("one portal's read never touches the other's adverts", () => {
    expect(run(first.docs, 21, [reading({ id: "casasweb:CW1", source: "casasweb" })], { source: "casasweb" })).toMatchObject({ missed: [], retired: [] });
  });
});

describe("what is not stored or published", () => {
  const state = sourceState(harvest(Array.from({ length: 200 }, () => reading())), null, 200);
  it("a read far thinner than the last one", () => {
    expect(harvestRefusal(harvest([]), null)).toMatch(/ningún aviso/);
    expect(harvestRefusal(harvest([reading()]), state)).toMatch(/contra 200/);
    expect(harvestRefusal(harvest([reading()], { mode: "light" }), state)).toBeNull();
    expect(harvestRefusal(harvest([reading()], { failedPages: 40 }), null)).toMatch(/sin respuesta/);
  });
  it("a cut read asks for a whole one again at the next run", () => {
    expect(state.fullAt).toBe("2026-12-26T09:00:00.000Z");
    expect(sourceState(harvest([reading()], { note: "sin tiempo" }), null, 1).fullAt).toBeNull();
    expect(sourceState(harvest([reading()], { mode: "light" }), state, 1)).toMatchObject({ fullAt: state.fullAt, observed: 200 });
  });
  it("a directory that lost half its adverts", () => {
    const meta = { total: 1_000, generatedAt: "2026-12-26T09:00:00.000Z" };
    expect(catalogRefusal({ ...meta, total: 400 } as never, meta)).toMatch(/cayó/);
    expect(catalogRefusal({ ...meta, total: 0 } as never, null)).toMatch(/vacío/);
    expect(catalogRefusal({ ...meta, total: 900 } as never, meta)).toBeNull();
  });
});
