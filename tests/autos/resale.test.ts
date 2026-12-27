import { describe, expect, it } from "vitest";
import { buildCarResale, CAR_RESALE_FAMILIES, keepAfter, resaleFamiliesOf } from "../../classes/autos/resale";
import type { SaleSpeedModel } from "../../classes/autos/saleSpeed";
import type { CarListing } from "../../classes/autos/types";

const NOW = new Date("2026-12-26T12:00:00.000Z");
let serial = 0;
/** Lo que mira el módulo; el resto de la fila no participa. */
const car = (overrides: Partial<CarListing> = {}): CarListing => ({
  key: `ml-${++serial}`, brand: "Chevrolet", model: "Onix", marketSlug: "chevrolet-onix", title: "Chevrolet Onix 1.4 Lt",
  year: 2020, priceUsd: 12_000, priceConverted: false, currencyInferred: false, lastSeen: NOW.toISOString(), ...overrides,
} as CarListing);

/** Seis avisos por año, de 2016 a 2025, que pierden `drop` por año. */
const fleet = (drop: number, overrides: Partial<CarListing> = {}): CarListing[] =>
  Array.from({ length: 10 }, (_, age) => Array.from({ length: 6 }, () =>
    car({ year: 2025 - age, priceUsd: Math.round(20_000 * (1 - drop) ** age), ...overrides }))).flat();

const saleOf = (models: Record<string, { adverts: number; early: number }>): SaleSpeedModel =>
  ({ base: 0.27, models: new Map(Object.entries(models)) } as unknown as SaleSpeedModel);
const options = { now: NOW, maxYear: 2026, sale: null, negotiationCut: 0.05, risky: new Set<string>() };

const curve = (prices: Record<number, number>) =>
  Object.entries(prices).map(([year, medianUsd]) => ({ year: Number(year), adverts: 8, medianUsd }));

describe("keepAfter", () => {
  it("compounds the yearly drop over three years", () => {
    expect(keepAfter(curve({ 2024: 20_000, 2023: 18_000, 2022: 16_200, 2021: 14_580, 2020: 13_122, 2019: 11_810 }))).toBe(0.73);
  });
  it("says nothing when the line and the year-by-year comparison disagree", () => {
    // Cambio de generación en 2022: la recta promedia un escalón que ningún auto recorre en tres años.
    expect(keepAfter(curve({ 2025: 30_000, 2024: 30_000, 2023: 30_000, 2022: 30_000, 2018: 12_000, 2017: 12_000, 2016: 12_000, 2015: 12_000 }))).toBeNull();
  });
  it("never promises that an older car is worth more", () => {
    expect(keepAfter(curve({ 2024: 10_000, 2023: 10_100, 2022: 10_200, 2021: 10_300, 2020: 10_400, 2019: 10_500 }))).toBe(1);
  });
  it("needs enough years", () => {
    expect(keepAfter(curve({ 2024: 20_000, 2021: 15_000 }))).toBeNull();
  });
});

describe("buildCarResale", () => {
  const steady = { marketSlug: "suzuki-dzire", brand: "Suzuki", model: "Dzire", title: "Suzuki Dzire" };
  const falling = { marketSlug: "audi-q5", brand: "Audi", model: "Q5", title: "Audi Q5" };

  it("ranks by what each model keeps and marks the ones that also go fast", () => {
    const data = buildCarResale([...fleet(0.03, steady), ...fleet(0.06), ...fleet(0.12, falling)], {
      ...options,
      sale: saleOf({ "suzuki-dzire": { adverts: 100, early: 42 }, "chevrolet-onix": { adverts: 100, early: 50 }, "audi-q5": { adverts: 10, early: 9 } }),
    });
    expect(data.models.map(model => [model.marketSlug, model.keep3, model.both])).toEqual([
      ["suzuki-dzire", 0.91, true],
      // Se va rápido, pero no conserva más que el modelo del medio, que es él mismo.
      ["chevrolet-onix", 0.83, false],
      ["audi-q5", 0.68, false],
    ]);
    expect(data.typicalKeep3).toBe(0.83);
    expect(data.models[0]!.early).toEqual({ share: 0.42, adverts: 100, tier: "fast" });
    // Diez avisos observados no alcanzan para decir qué tan rápido se va.
    expect(data.models[2]!.early).toBeNull();
    expect(data.early).toEqual({ share: 0.27, days: 27 });
  });

  it("leaves out inferred currency, declared risk and wanted adverts", () => {
    const bad = car({ year: 2021 });
    const data = buildCarResale([
      ...fleet(0.05), bad,
      car({ currencyInferred: true }), car({ priceConverted: true }), car({ title: "Compro Ford Mustang", brand: "Ford", model: "Mustang" }),
    ], { ...options, risky: new Set([bad.key]) });
    expect(data.adverts).toBe(60);
    expect(data.families.find(family => family.id === "mustang")!.adverts).toBe(0);
  });

  it("counts only adverts the directory still shows", () => {
    const gone = fleet(0.2, { lastSeen: "2026-12-20T12:00:00.000Z" });
    expect(buildCarResale([...fleet(0.05), ...gone], options)).toEqual(buildCarResale(fleet(0.05), options));
  });

  it("gives a family a price only with five adverts, and always says how many there are", () => {
    const gti = (priceUsd: number, year: number) => car({ brand: "Volkswagen", model: "Golf", title: "Volkswagen Golf 2.0 Gti Tsi", priceUsd, year });
    const four = [gti(30_000, 2015), gti(32_000, 2016), gti(34_000, 2018), gti(36_000, 2020)];
    const of = (rows: CarListing[]) => buildCarResale(rows, options).families.find(family => family.id === "golf-gti")!;
    expect(of(four)).toMatchObject({ adverts: 4, years: { from: 2015, to: 2020 }, price: null });
    expect(of([...four, gti(38_000, 2021)]).price).toEqual({ low: 32_000, median: 34_000, high: 36_000 });
  });

  it("shows a car of each model and family, never an expired Facebook photo", () => {
    const pictured = (overrides: Partial<CarListing>) => car({
      source: "mercadolibre", picture: "https://http2.mlstatic.com/D_NQ_NP_1-MLU1_1-F.webp", pictureCount: 9, flags: [],
      sellerType: "dealer", firstSeen: "2026-12-01T00:00:00.000Z", ...overrides,
    } as Partial<CarListing>);
    const gti = { brand: "Volkswagen", model: "Golf", marketSlug: "volkswagen-golf", title: "Volkswagen Golf 2.0 Gti" };
    const data = buildCarResale([
      ...fleet(0.05),
      pictured({ year: 2021, source: "facebook", picture: "https://scontent.fmvd1-1.fna.fbcdn.net/v/a.jpg" } as Partial<CarListing>),
      pictured({ year: 2021 }),
      pictured({ ...gti, picture: "https://http2.mlstatic.com/D_NQ_NP_2-MLU2_1-F.webp" } as Partial<CarListing>),
    ], options);
    expect(data.models[0]!.photo).toContain("D_NQ_NP_1");
    expect(data.families.find(family => family.id === "golf-gti")!.photo).toContain("D_NQ_NP_2");
    expect(data.families.find(family => family.id === "mustang")!.photo).toBeNull();
  });

  it("answers with nothing measured instead of failing", () => {
    expect(buildCarResale([], options)).toMatchObject({ adverts: 0, typicalKeep3: null, early: null, models: [] });
  });
});

describe("resaleFamiliesOf", () => {
  const of = (brand: string, model: string, title: string, year = 2018) => resaleFamiliesOf({ brand, model, title, year });

  it.each([
    ["BMW", "Serie M", "Bmw M3 Competition 3.0", 2021, ["bmw-m"]],
    ["Mercedes-Benz", "Clase A", "Mercedes-benz Clase A 2.0 A45 Amg W176", 2015, ["mercedes-amg"]],
    ["Porsche", "Boxster", "Porsche Boxster 718 Gts 4.0", 2022, ["porsche-deportivos"]],
    ["Honda", "Civic", "Honda Civic Type R", 2020, ["civic-si"]],
    ["Volkswagen", "Golf", "Volkswagen Golf R 2.0", 2019, ["golf-gti"]],
    ["Volkswagen", "Golf", "Volkswagen Golf 1.4 Tsi R-line", 2019, []],
    ["Mini", "Cooper S", "Mini Cooper S E Electrico", 2023, []],
    ["Mini", "Cooper", "Mini Cooper S Cabrio Jcw Manual", 2011, ["mini-cooper", "descapotables"]],
    ["Land Rover", "Defender", "Doble Cabina 300 Tdi", 2001, ["defender"]],
  ])("%s %s «%s»", (brand, model, title, year, expected) => {
    expect(of(brand, model, title, year)).toEqual(expected);
  });

  // Todos salieron en los avisos del 26/12/2026.
  it.each([
    ["BMW", "X2", "Bmw X2 2.0t S-drive 20i 192 Hp, Serie M", 2021],
    ["BMW", "Serie M", "Bmw Serie M 2.0t M135i Xdrive Steptronic Sport", 2021],
    ["Mercedes-Benz", "GLC", "Mercedes GLC 300 AMG", 2021],
    ["Mercedes-Benz", "Clase A", "Mercedes Benz A200 Kit Amg Aut/sec.", 2015],
    ["Mitsubishi", "Lancer", "Mitsubishi Lancer 1.6 Evolucion Iv / V", 1997],
    ["Fiat", "Uno", "Fiat Uno Evo Way 1.4", 2014],
    ["Chevrolet", "Chevette", "Chevrolet Chevette 1.4", 1985],
    ["Land Rover", "Defender", "Land Rover Defender 110 P400", 2023],
    ["Toyota", "RAV4", "Toyota Rav4 2.5 Hybrid", 2021],
  ])("not %s %s «%s»", (brand, model, title, year) => {
    expect(of(brand, model, title, year)).toEqual([]);
  });

  it("keeps ids unique", () => {
    const ids = CAR_RESALE_FAMILIES.map(rule => rule.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
