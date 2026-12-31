import { describe, expect, it, vi } from "vitest";
import type { PublicSaleListing } from "../../classes/propertysales/types";
import type { AskingEstimate } from "../../classes/propertyyield/askingModel";
import { monthsUntil, presaleOf, presaleSummary, PRESALE_POLICY } from "../../classes/propertyyield/presale";

const NOW = "2026-12-30T12:00:00.000Z";
const row = (description = "En construcción. Entrega junio 2028. Gastos de ocupación: 5%.", over: Partial<PublicSaleListing> = {}) => ({
  key: "infocasas-1", title: "Apartamento en pozo", description, department: "Montevideo", neighborhood: "Cordón", propertyType: "apartamento",
  lastSeen: NOW, conditions: ["project"], areas: { built: 50, total: null, land: null, terrace: null, reported: null }, ...over,
} as unknown as PublicSaleListing);
const estimate = (usd: number, over: Partial<AskingEstimate> = {}) => ({
  usd, lowUsd: usd * 0.85, highUsd: usd * 1.15, n: 30, effectiveN: 15, scope: "barrio", typicalAreaM2: 52, spread: 0.1, errorPct: 14, comparables: [], ...over,
} as AskingEstimate);
const HOME = { priceUsd: 100_000, areaM2: 50 as number | null, expensesUsd: 80, summerMarket: false };
const of = (finished: AskingEstimate | null = estimate(120_000), rent: AskingEstimate | null = estimate(600), subject = row(), home = HOME) =>
  presaleOf(subject, NOW, home, { finished: () => finished, rent: () => rent });

describe("presaleOf", () => {
  it("compares the price with its closing cost, and spreads the wait over ten years", () => {
    const result = of();
    expect(result).toMatchObject({ deliveryOn: "2028-06", costPct: 5, totalUsd: 105_000, finished: { usd: 120_000, gapPct: -12.5 }, rent: { usd: 600, grossPct: 6.86 } });
    // 18 of the 120 months without rent.
    expect(result.rent!.decadePct).toBeCloseTo(result.rent!.netPct * 102 / 120, 1);
  });
  it("uses the usual cost when the advert does not say it, and does not pretend it did", () => {
    expect(of(undefined, undefined, row("Entrega junio 2028"))).toMatchObject({ costPct: null, totalUsd: 100_000 * (1 + PRESALE_POLICY.usualCostPct / 100) });
    expect(of(undefined, undefined, row("Entrega junio 2028. Sin gastos de ocupación"))).toMatchObject({ costPct: 0, totalUsd: 100_000 });
  });
  it("gives no figure without a date or a surface, and does not even ask for the estimates", () => {
    const finished = vi.fn(() => estimate(120_000));
    expect(presaleOf(row("En pozo"), NOW, HOME, { finished, rent: () => estimate(600) })).toMatchObject({ deliveryOn: null, finished: null, rent: null });
    expect(presaleOf(row(), NOW, { ...HOME, areaM2: null }, { finished, rent: () => estimate(600) })).toMatchObject({ finished: null, rent: null });
    expect(finished).not.toHaveBeenCalled();
  });
  it("gives no figure from thin, wide or different homes", () => {
    for (const over of [{ n: 9 }, { effectiveN: 7 }, { scope: "departamento" as const }, { typicalAreaM2: 20 }, { typicalAreaM2: null }, { highUsd: 400_000 }])
      expect(of(estimate(120_000, over)).finished, JSON.stringify(over)).toBeNull();
  });
  it("reads an impossible price as an error, for the rent too", () => {
    expect(of(estimate(250_000))).toMatchObject({ outOfScale: true, finished: null, rent: null });
    expect(of(null, estimate(3_000)).rent).toBeNull();
  });
});

it("counts whole months, never fewer than none", () => {
  expect([monthsUntil("2028-06", NOW), monthsUntil("2026-12", NOW), monthsUntil("2026-10", NOW)]).toEqual([18, 0, 0]);
});

describe("presaleSummary", () => {
  const many = (count: number, neighborhood: string, gap: number) => Array.from({ length: count }, (_, index) => {
    const subject = row(undefined, { key: `${neighborhood}${index}`, neighborhood });
    return [subject, of(estimate(105_000 / (1 + gap / 100)), undefined, subject)] as const;
  });
  it("says how much they ask against finished homes, by zone and with a minimum", () => {
    const all = [...many(9, "Cordón", 10), ...many(PRESALE_POLICY.minimumZone - 1, "Prado", -10)];
    const summary = presaleSummary(all.map(([subject]) => subject), new Map(all.map(([subject, presale]) => [subject.key, presale])), 15.4)!;
    expect(summary).toMatchObject({ homes: 16, adverts: 16, priceErrorPct: 15.4, m2Usd: 2_100 });
    expect(summary.zones).toEqual([expect.objectContaining({ neighborhood: "Cordón", homes: 9, gapPct: 10 })]);
  });
  it("is null with too few", () => expect(presaleSummary([], new Map(), null)).toBeNull());
});
