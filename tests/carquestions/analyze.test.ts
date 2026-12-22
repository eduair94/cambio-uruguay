import { describe, expect, it } from "vitest";
import { analyzeSearch, type CatalogRow, matches, searchIndexable } from "../../classes/carquestions/analyze";
import { EMPTY_CRITERIA } from "../../classes/carquestions/criteria";

export const row = (extra: Partial<CatalogRow> = {}): CatalogRow => ({
  marketSlug: "suzuki-swift", brand: "Suzuki", model: "Swift", year: 2020, km: 60_000, priceUsd: 9_500,
  transmission: "automatica", fuel: "nafta", body: "hatchback", sellerType: "private", dealerName: null, ...extra,
});

const criteria = { ...EMPTY_CRITERIA, transmission: "automatica" as const, priceMax: 10_000, yearMin: 2020 };

describe("respuesta de una pregunta de autos", () => {
  it("un aviso sin el dato pedido no cumple", () => {
    expect(matches(row(), criteria)).toBe(true);
    expect(matches(row({ transmission: null }), criteria)).toBe(false);
    expect(matches(row({ km: null }), { ...criteria, kmMax: 100_000 })).toBe(false);
  });

  it("cuenta, resume por modelo y separa automotoras de particulares", () => {
    const catalog = [
      ...Array.from({ length: 5 }, (_, i) => row({ priceUsd: 8_000 + i * 500 })),
      ...Array.from({ length: 3 }, () => row({ marketSlug: "chery-tiggo", brand: "Chery", model: "Tiggo", sellerType: "dealer", dealerName: "Autos SA" })),
      row({ marketSlug: "suelto", model: "Suelto" }),
      row({ priceUsd: 11_500 }),
      row({ year: 2018 }),
      row({ transmission: "manual" }),
    ];
    const summary = analyzeSearch(catalog, criteria);
    expect(summary).toMatchObject({ total: 9, dealers: 3, privates: 6 });
    // Un modelo con un solo aviso no se recomienda.
    expect(summary.models.map((model) => [model.marketSlug, model.adverts, model.medianUsd])).toEqual([
      ["suzuki-swift", 5, 9_000],
      ["chery-tiggo", 3, 9_500],
    ]);
    expect(summary.sellers).toEqual([{ name: "Autos SA", adverts: 3 }]);
    expect(summary.relaxations).toContainEqual({ key: "priceMax", to: 12_000, total: 10 });
    expect(summary.relaxations).toContainEqual({ key: "yearMin", to: 2017, total: 10 });
    expect(searchIndexable(criteria, summary)).toBe(true);
  });

  it("por un modelo, la tabla es por año", () => {
    const only = { ...EMPTY_CRITERIA, model: "suzuki-swift", transmission: "automatica" as const };
    const summary = analyzeSearch([row(), row(), row({ year: 2019 }), row({ year: 2019 })], only);
    expect(summary.models).toEqual([]);
    expect(summary.years.map((year) => year.year)).toEqual([2020, 2019]);
  });

  it("con pocos avisos no se ofrece a Google", () => {
    expect(searchIndexable(criteria, analyzeSearch([row(), row()], criteria))).toBe(false);
    expect(analyzeSearch([], criteria)).toMatchObject({ total: 0, medianUsd: null, models: [] });
  });
});
