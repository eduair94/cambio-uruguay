import { describe, expect, it } from "vitest";
import { buildTimeModel, fitTime, TIME_POLICY, type Spell } from "../../classes/propertypanel/time";

const WINDOW = 1_000; // first day departures were recorded
const HORIZON = 1_060;
const spell = (over: Partial<Spell> = {}): Spell => ({
  start: 990, end: 1_070, gone: false, source: "infocasas", department: "Montevideo", neighborhood: "Pocitos", propertyType: "apartamento", bedrooms: 2, gapPct: 0, ...over,
});
/** `n` adverts published through the window that each leave with daily probability `rate`: a fixed, repeatable draw. */
function market(n: number, rate: number, over: Partial<Spell> = {}, seed = 7): Spell[] {
  let state = seed;
  const random = () => ((state = (state * 48_271) % 2_147_483_647) / 2_147_483_647);
  return Array.from({ length: n }, (_, i) => {
    const start = 940 + (i % 110);
    let day = Math.max(start, WINDOW);
    while (day < HORIZON + 10 && random() >= rate) day++;
    return spell({ start, end: day, gone: day <= HORIZON, ...over });
  });
}
const learn = (spells: Spell[]) => fitTime(spells, { from: WINDOW, to: HORIZON });
const home = { source: "infocasas", department: "Montevideo", neighborhood: "Pocitos", propertyType: "apartamento" as const, bedrooms: 2, gapPct: 0 };

describe("how long an advert takes to be withdrawn", () => {
  it("answers in whole weeks when one in four, half and three in four have left", () => {
    // 2 % a day: a quarter is gone in 14 days, half in 34 and three quarters in 69.
    const estimate = learn(market(4_000, 0.02)).of(home)!;
    expect(estimate).toMatchObject({ fromWeeks: 2, halfWeeks: 5 });
    expect(estimate.toWeeks).toBeGreaterThanOrEqual(9);
    expect(estimate.toWeeks).toBeLessThanOrEqual(11);
    expect(Object.keys(estimate).join()).not.toMatch(/day|dia/i);
    expect(estimate).toMatchObject({ scope: "barrio", provisional: true });
  });

  it("does not take the days when a departure could not be known yet as days on offer", () => {
    // Everything still seen after the horizon is alive at the horizon, and nothing more.
    const spells = market(4_000, 0.02);
    const later = spells.map(row => (row.gone ? row : { ...row, end: row.end + 500 }));
    expect(learn(later).of(home)).toEqual(learn(spells).of(home));
  });

  it("does not count as on offer the weeks before we recorded departures", () => {
    // Published long before the window: seen from day 1.000 on, never at risk before.
    const old = Array.from({ length: 2_000 }, () => spell({ start: 700, end: 1_070 }));
    expect(learn([...market(4_000, 0.02), ...old]).of(home)!.fromWeeks).toBe(learn(market(4_000, 0.02)).of(home)!.fromWeeks);
  });

  it("says no end when most adverts outlast what can be seen, and nothing without departures", () => {
    expect(learn(market(4_000, 0.001)).of(home)!.toWeeks).toBeNull();
    expect(learn(Array.from({ length: 500 }, () => spell())).of(home)).toBeNull();
    expect(learn(market(60, 0.02)).of(home)).toBeNull();
  });

  it("counts from today for an advert already published, not from its first day", () => {
    const model = learn([...market(4_000, 0.02)]);
    expect(model.of({ ...home, ageDays: 70 })!.fromWeeks).toBeGreaterThanOrEqual(1);
    expect(model.of({ ...home, ageDays: 0 })).toEqual(model.of(home));
  });
});

describe("what makes it faster or slower", () => {
  it("answers for the neighbourhood only when it has enough departures, else for something wider", () => {
    const model = learn([...market(4_000, 0.02), ...market(20, 0.02, { neighborhood: "Sayago" }), ...market(20, 0.02, { department: "Rivera", neighborhood: "Centro" })]);
    expect(model.of(home)!.scope).toBe("barrio");
    expect(model.of({ ...home, neighborhood: "Sayago" })!.scope).toBe("departamento");
    expect(model.of({ ...home, department: "Rivera", neighborhood: "Centro" })!.scope).toBe("pais");
  });

  it("tells a home priced above its estimate that it takes longer", () => {
    const model = learn([...market(3_000, 0.03, { gapPct: -20 }), ...market(3_000, 0.02, {}, 11), ...market(3_000, 0.01, { gapPct: 25 }, 13)]);
    const cheap = model.of({ ...home, gapPct: -20 })!, dear = model.of({ ...home, gapPct: 25 })!;
    expect(cheap.tier).toBe("fast");
    expect(dear.tier).toBe("slow");
    expect(dear.fromWeeks!).toBeGreaterThan(cheap.fromWeeks!);
    expect(dear.halfWeeks!).toBeGreaterThan(cheap.halfWeeks!);
    // Without an estimate the price says nothing.
    expect(model.of({ ...home, gapPct: null })!.tier).toBe("normal");
  });

  it("does not let Mercado Libre's 30-day expiry move the other portals", () => {
    const expiring = Array.from({ length: 3_000 }, (_, i) => spell({ source: "mercadolibre", start: WINDOW + (i % 25), end: WINDOW + (i % 25) + 30, gone: true }));
    const { fromWeeks, halfWeeks, toWeeks, tier } = learn(market(4_000, 0.02)).of(home)!;
    // Only `n` grows: the departures of the neighbourhood are of both portals.
    expect(learn([...market(4_000, 0.02), ...expiring]).of(home)).toMatchObject({ fromWeeks, halfWeeks, toWeeks, tier });
  });
});

describe("whether a run may say fast or slow", () => {
  const mixed = (cheapRate: number, dearRate: number) =>
    [...market(6_000, cheapRate, { gapPct: -20 }, 3), ...market(6_000, 0.02, {}, 5), ...market(6_000, dearRate, { gapPct: 25 }, 9)];

  it("publishes the tiers when the last days, held out, came out as foretold", () => {
    const { model, check } = buildTimeModel(mixed(0.032, 0.012), { from: WINDOW, to: HORIZON });
    expect(check.tiersPublishable).toBe(true);
    expect(check.worstGapPts).toBeLessThanOrEqual(TIME_POLICY.worstGapPts);
    expect(model.of({ ...home, gapPct: 25 })!.tier).toBe("slow");
  });

  it("keeps the range and drops the tier when they did not", () => {
    // In the held-out days the dear ones all left: what was learned no longer holds.
    const cut = HORIZON - TIME_POLICY.heldOutDays;
    const turned = mixed(0.032, 0.012).map(row => (row.gapPct === 25 && row.end > cut && row.start <= cut ? { ...row, end: cut + 3, gone: true } : row));
    const { model, check } = buildTimeModel(turned, { from: WINDOW, to: HORIZON });
    expect(check.tiersPublishable).toBe(false);
    expect(model.of({ ...home, gapPct: 25 })).toMatchObject({ tier: null, provisional: true });
  });
});
