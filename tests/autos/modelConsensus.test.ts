import { describe, expect, it } from "vitest";
import { attachModelFuel, insuranceFuelOf, mostlyElectricModels } from "../../classes/autos/modelFuel";
import { dropImpossibleYears } from "../../classes/autos/modelYears";
import type { CarListing } from "../../classes/autos/types";

const car = (overrides: Partial<CarListing> = {}): CarListing =>
  ({
    key: "ml-MLU1", id: "MLU1", source: "mercadolibre", sourceName: "Mercado Libre",
    brandId: "1", brand: "BYD", modelId: "2", model: "Yuan Pro", brandSlug: "byd", modelSlug: "yuan-pro",
    marketSlug: "byd-yuan-pro", title: "BYD Yuan Pro GS", year: 2025, km: 10_000, price: 25_000,
    currency: "USD", priceUsd: 25_000, priceConverted: false, transmission: "automatica", fuel: "electrico",
    neighborhood: null, department: "Montevideo", sellerType: "private", sellerId: null, picture: null,
    pictureCount: null, permalink: "https://auto.mercadolibre.com.uy/MLU-1", observedAt: "2026-12-02T00:00:00.000Z",
    engine: "EV", trim: null, trimLabel: null, kmQuality: "ok", flags: [], firstSeen: "2026-12-01T00:00:00.000Z",
    lastSeen: "2026-12-02T00:00:00.000Z", priceDrop: null, detail: null, reference: null,
    ...overrides,
  }) as CarListing;

const ml = (n: number, overrides: Partial<CarListing> = {}): CarListing[] =>
  Array.from({ length: n }, (_, index) => car({ key: `ml-MLU${index}`, id: `MLU${index}`, ...overrides }));
const facebook = (overrides: Partial<CarListing> = {}): CarListing =>
  car({ key: "fb-1", id: "1", source: "facebook", fuel: null, engine: null, title: "BYD YUAN PRO", ...overrides });

describe("attachModelFuel", () => {
  it("gives a model's only fuel to an advert that does not state one, with its EV cohort", () => {
    const out = attachModelFuel([...ml(8), facebook()]);
    expect(out.at(-1)).toMatchObject({ fuel: "electrico", engine: "EV" });
  });
  it("never lets a model with two fuels pick one", () => {
    const mixed = [...ml(10, { fuel: "hibrido", marketSlug: "toyota-corolla-cross" }), ...ml(2, { fuel: "nafta", marketSlug: "toyota-corolla-cross" })];
    const out = attachModelFuel([...mixed, facebook({ marketSlug: "toyota-corolla-cross" })]);
    expect(out.at(-1)!.fuel).toBeNull();
  });
  it("needs enough Mercado Libre labels and never counts prose", () => {
    expect(attachModelFuel([...ml(7), facebook()]).at(-1)!.fuel).toBeNull();
    const prose = Array.from({ length: 10 }, (_, index) => facebook({ key: `fb-${index}`, fuel: "electrico" }));
    expect(attachModelFuel([...prose, facebook({ key: "fb-x" })]).at(-1)!.fuel).toBeNull();
  });
  it("corrects an electric read from prose on a model that only burns fuel (fb-1185847877272541)", () => {
    const s1 = ml(12, { marketSlug: "byd-s1", fuel: "nafta", engine: "1.5", title: "Byd S1 1.5 Glxi" });
    const out = attachModelFuel([...s1, facebook({ marketSlug: "byd-s1", fuel: "electrico", engine: "EV", title: "BYD S1 automática" })]);
    expect(out.at(-1)).toMatchObject({ fuel: "nafta", engine: null });
    // Mercado Libre's own label stands.
    const own = attachModelFuel([...s1, car({ key: "ml-x", marketSlug: "byd-s1", fuel: "electrico" })]);
    expect(own.at(-1)!.fuel).toBe("electrico");
  });
  it("an old car labelled electric in a model that burns fuel is not electric", () => {
    const sentra = ml(20, { marketSlug: "nissan-sentra", fuel: "nafta", engine: "1.8", title: "Nissan Sentra 1.8" });
    const fixed = (overrides: Partial<CarListing>) =>
      attachModelFuel([...sentra, car({ key: "ml-x", marketSlug: "nissan-sentra", year: 2014, ...overrides })]).at(-1)!;
    expect(fixed({ title: "Nissan Sentra" })).toMatchObject({ fuel: "nafta", engine: null });
    expect(fixed({ title: "Nissan Sentra 100% eléctrico" }).fuel).toBe("electrico");
    expect(fixed({ title: "Nissan Sentra", year: 2022 }).fuel).toBe("electrico");
    // Nafta and diésel in the same model: not electric, and no fuel is guessed.
    const p206 = [...ml(10, { marketSlug: "peugeot-206", fuel: "nafta" }), ...ml(4, { marketSlug: "peugeot-206", fuel: "diesel" })];
    expect(attachModelFuel([...p206, facebook({ marketSlug: "peugeot-206", year: 2008, fuel: "electrico", engine: "EV", title: "Peugeot 206 1.4 xr confort" })]).at(-1))
      .toMatchObject({ fuel: null, engine: "1.4" });
    // A model sold electric keeps its old adverts.
    expect(attachModelFuel(ml(8, { year: 2015 })).every(listing => listing.fuel === "electrico")).toBe(true);
  });
  it("keeps the fuel an advert states", () => {
    expect(attachModelFuel([...ml(8), facebook({ fuel: "nafta" })]).at(-1)!.fuel).toBe("nafta");
  });
});

describe("insuranceFuelOf", () => {
  const compass = { marketSlug: "jeep-compass", title: "Jeep Compass 2014", fuel: "electrico" as const };
  const electricModels = mostlyElectricModels([
    ...ml(30, { marketSlug: "jeep-compass", fuel: "nafta" }), ...ml(2, { marketSlug: "jeep-compass", fuel: "electrico" }),
    ...ml(2, { marketSlug: "byd-yuan-pro", fuel: "electrico" }), ...ml(2, { marketSlug: "byd-yuan-pro", fuel: null }),
  ]);
  const of = (over: Partial<CarListing>) => insuranceFuelOf(car({ ...compass, source: "facebook", year: 2014, ...over }), electricModels);
  it("una etiqueta «eléctrico» en un modelo a nafta no cuenta, salvo la de Mercado Libre desde 2018", () => {
    expect(of({})).toBeNull();
    expect(of({ year: 2024 })).toBeNull();
    expect(of({ source: "mercadolibre" })).toBeNull();
    expect(of({ source: "mercadolibre", year: 2026, title: "Smart 3 0.0 Pro Rwd", marketSlug: "smart-3" })).toBe("electrico");
  });
  it("manda lo que dice el título, y un modelo mayormente eléctrico lo confirma", () => {
    expect(of({ title: "Jeep Compass Hybrid 2022", fuel: "nafta" })).toBe("hibrido");
    expect(of({ title: "Jeep Compass 100% eléctrico", year: 2022 })).toBe("electrico");
    expect(of({ marketSlug: "byd-yuan-pro", title: "BYD Yuan Pro", year: 2025 })).toBe("electrico");
    expect(of({ fuel: "nafta" })).toBe("nafta");
  });
});

describe("dropImpossibleYears", () => {
  it("drops an advert decades older than every Mercado Libre advert of its model", () => {
    const { kept, dropped } = dropImpossibleYears([...ml(8, { year: 2023 }), facebook({ year: 1960 })]);
    expect(dropped.map(listing => listing.key)).toEqual(["fb-1"]);
    expect(kept).toHaveLength(8);
  });
  it("keeps an older generation and models without enough ML adverts", () => {
    expect(dropImpossibleYears([...ml(8, { year: 2010 }), facebook({ year: 2006 })]).dropped).toHaveLength(0);
    expect(dropImpossibleYears([...ml(3, { year: 2023 }), facebook({ year: 1960 })]).dropped).toHaveLength(0);
  });
});
