import { describe, expect, it } from "vitest";
import {
  SALE_SPEED_POLICY,
  earlyExits,
  fitSaleSpeed,
  saleSpeedOf,
  type SaleSpeedObservation,
} from "../../classes/autos/saleSpeed";

const NOW = new Date("2026-12-12T12:00:00Z");
const DAY = 86_400_000;
const at = (daysAgo: number) => new Date(NOW.getTime() - daysAgo * DAY).toISOString();

let serial = 0;
function car(overrides: Partial<SaleSpeedObservation> & { seenDaysAgo?: number; lifeDays?: number | null } = {}): SaleSpeedObservation {
  const { seenDaysAgo = 60, lifeDays = null, ...rest } = overrides;
  serial++;
  return {
    firstSeen: at(seenDaysAgo),
    retiredAt: lifeDays === null ? null : at(seenDaysAgo - lifeDays),
    sellerId: `s${serial}`,
    sellerType: "private",
    marketSlug: "toyota-hilux",
    brandSlug: "toyota",
    year: 2018,
    km: 100_000 + serial,
    priceUsd: 30_000,
    ...rest,
  };
}

/** A series that starts long ago, so nothing is dropped as "already on sale when we started". */
const seriesAnchor = car({ seenDaysAgo: 119, lifeDays: null, marketSlug: "anchor-anchor", brandSlug: "anchor" });

describe("earlyExits", () => {
  it("counts an advert gone before four weeks, not one that expired at 30 days", () => {
    const sold = car({ lifeDays: 10 });
    const expired = car({ lifeDays: 30 });
    const alive = car({ lifeDays: null });
    const rows = earlyExits([seriesAnchor, sold, expired, alive], NOW);
    // The anchor marks the start of the series, so it is itself "already on sale" and left out.
    expect(rows.map(row => row.early)).toEqual([true, false, false]);
  });

  it("does not count a relisted car as gone: same seller, model and year, km within 5 %", () => {
    const first = car({ sellerId: "dealer-1", lifeDays: 10, seenDaysAgo: 60 });
    const again = car({ sellerId: "dealer-1", seenDaysAgo: 48, km: first.km! + 500 });
    const other = car({ sellerId: "dealer-1", seenDaysAgo: 48, km: first.km! + 40_000 });
    const rows = earlyExits([seriesAnchor, first, again], NOW);
    expect(rows.find(row => row.observation === first)?.early).toBe(false);
    const rowsOther = earlyExits([seriesAnchor, first, other], NOW);
    expect(rowsOther.find(row => row.observation === first)?.early).toBe(true);
  });

  it("only observes adverts seen for 35 full days, and drops the ones already on sale when the series began", () => {
    const young = car({ seenDaysAgo: 20 });
    const atStart = car({ seenDaysAgo: 119, lifeDays: 5 });
    const rows = earlyExits([seriesAnchor, young, atStart, car()], NOW);
    expect(rows.map(row => row.observation)).not.toContain(young);
    expect(rows.map(row => row.observation)).not.toContain(atStart);
    expect(rows).toHaveLength(1);
  });
});

/** n adverts of one model, `rate` of them gone early. */
function batch(n: number, rate: number, overrides: Partial<SaleSpeedObservation> = {}): SaleSpeedObservation[] {
  return Array.from({ length: n }, (_, index) => car({ ...overrides, lifeDays: index < Math.round(n * rate) ? 8 : 30 }));
}

describe("fitSaleSpeed + saleSpeedOf", () => {
  const rows = [
    seriesAnchor,
    ...batch(300, 0.5, { marketSlug: "byd-yuan-pro", brandSlug: "byd" }),
    ...batch(300, 0.12, { marketSlug: "peugeot-207", brandSlug: "peugeot", priceUsd: 8_000, year: 2012 }),
    ...batch(400, 0.28, { marketSlug: "toyota-hilux", brandSlug: "toyota" }),
    ...batch(10, 0.28, { marketSlug: "toyota-etios", brandSlug: "toyota", priceUsd: 12_000, year: 2016 }),
  ];
  const model = fitSaleSpeed(rows, NOW);

  it("ranks a model that leaves fast above one that stays", () => {
    const fast = saleSpeedOf(model, { marketSlug: "byd-yuan-pro", brandSlug: "byd", year: 2018, priceUsd: 30_000, sellerType: "private" });
    const slow = saleSpeedOf(model, { marketSlug: "peugeot-207", brandSlug: "peugeot", year: 2012, priceUsd: 8_000, sellerType: "private" });
    expect(fast?.tier).toBe("fast");
    expect(slow?.tier).toBe("slow");
    expect(fast!.share).toBeGreaterThan(slow!.share);
    expect(fast?.basis).toBe("model");
  });

  it("leans on the brand when the model has too few adverts, and says so", () => {
    const etios = saleSpeedOf(model, { marketSlug: "toyota-etios", brandSlug: "toyota", year: 2016, priceUsd: 12_000, sellerType: "private" });
    expect(etios?.basis).toBe("brand");
    expect(etios?.share).toBeGreaterThan(0.2);
    expect(etios?.share).toBeLessThan(0.36);
  });

  it("publishes nothing for a brand it never saw: that would be the market average", () => {
    expect(saleSpeedOf(model, { marketSlug: "lada-niva", brandSlug: "lada", year: 2000, priceUsd: 3_000, sellerType: "private" })).toBeNull();
  });

  it("publishes nothing when the currency was deduced", () => {
    expect(
      saleSpeedOf(model, { marketSlug: "byd-yuan-pro", brandSlug: "byd", year: 2018, priceUsd: 30_000, sellerType: "private", currencyInferred: true }),
    ).toBeNull();
  });

  it("raises the share of a car priced below its model and year, measured on the adverts", () => {
    const priced = [
      seriesAnchor,
      ...batch(300, 0.4, { priceUsd: 24_000 }),
      ...batch(300, 0.28, { priceUsd: 30_000 }),
      ...batch(300, 0.18, { priceUsd: 36_000 }),
    ];
    const fit = fitSaleSpeed(priced, NOW);
    const of = (priceUsd: number) => saleSpeedOf(fit, { marketSlug: "toyota-hilux", brandSlug: "toyota", year: 2018, priceUsd, sellerType: "private" })!.share;
    expect(of(24_000)).toBeGreaterThan(of(30_000));
    expect(of(30_000)).toBeGreaterThan(of(36_000));
  });

  it("raises the share of a dealer's advert when dealers' adverts leave faster", () => {
    const sellers = [
      seriesAnchor,
      ...batch(300, 0.4, { sellerType: "dealer" }),
      ...batch(300, 0.2, { sellerType: "private" }),
    ];
    const fit = fitSaleSpeed(sellers, NOW);
    const of = (sellerType: "dealer" | "private") =>
      saleSpeedOf(fit, { marketSlug: "toyota-hilux", brandSlug: "toyota", year: 2018, priceUsd: 30_000, sellerType })!.share;
    expect(of("dealer")).toBeGreaterThan(of("private"));
  });

  it("keeps shares inside (0, 1) and rounded to the percent", () => {
    const speed = saleSpeedOf(model, { marketSlug: "byd-yuan-pro", brandSlug: "byd", year: 2018, priceUsd: 30_000, sellerType: "dealer" })!;
    expect(speed.share).toBeGreaterThan(0);
    expect(speed.share).toBeLessThan(1);
    expect(Math.round(speed.share * 100) / 100).toBe(speed.share);
  });

  it("states the market figures it was fitted on", () => {
    expect(model.observed).toBe(1010);
    expect(model.base).toBeGreaterThan(0.25);
    expect(model.base).toBeLessThan(0.32);
    expect(SALE_SPEED_POLICY.earlyDays).toBeLessThan(30);
  });
});
