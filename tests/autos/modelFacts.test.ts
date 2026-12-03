import { describe, expect, it } from "vitest";
import { attachModelFacts } from "../../classes/autos/modelFacts";
import type { CarListing } from "../../classes/autos/types";

const car = (overrides: Partial<CarListing> = {}): CarListing =>
  ({
    key: "fb-1", source: "facebook", sellerId: "fb", marketSlug: "renault-kwid", year: 2020, trim: null, engine: null,
    transmission: null, doors: null, detail: null, body: { type: "hatchback", basis: "advert" }, ...overrides,
  }) as CarListing;

/** `n` avisos de Mercado Libre, uno por vendedor. */
const sellers = (n: number, overrides: Partial<CarListing> = {}, prefix = "s"): CarListing[] =>
  Array.from({ length: n }, (_, i) => car({ key: `ml-${prefix}${i}`, source: "mercadolibre", sellerId: `${prefix}${i}`, ...overrides }));

const factsOf = (listings: CarListing[]) => attachModelFacts(listings).find(item => item.key === "fb-1")!.modelFacts;

describe("attachModelFacts", () => {
  it("fills what eight sellers of the model and year agree on, and says how many", () => {
    expect(factsOf([car(), ...sellers(8, { transmission: "manual", doors: 5 })])).toMatchObject({
      transmission: { value: "manual", basis: "model_year", sellers: 8 },
      doors: { value: 5, basis: "model_year", sellers: 8 },
      engine: null,
    });
  });
  it("falls back to every year of the model, and prefers the same version", () => {
    expect(factsOf([car(), ...sellers(8, { transmission: "manual", year: 2018 })])?.transmission?.basis).toBe("model");
    expect(factsOf([car({ trim: "zen" }), ...sellers(8, { transmission: "manual", trim: "zen" })])?.transmission?.basis).toBe("version");
  });
  it("needs eight sellers and 95 % agreement", () => {
    expect(factsOf([car(), ...sellers(7, { transmission: "manual" })])).toBeNull();
    expect(factsOf([car(), ...sellers(9, { transmission: "manual" }), ...sellers(1, { transmission: "automatica" }, "a")])).toBeNull();
  });
  it("counts a dealer once however many cars they list", () => {
    const dealer = sellers(8, { transmission: "manual", sellerId: "dealer" });
    expect(factsOf([car(), ...dealer])).toBeNull();
  });
  it("never mixes bodies nor learns from a source without structured data", () => {
    expect(factsOf([car(), ...sellers(8, { doors: 4, body: { type: "sedan", basis: "advert" } })])).toBeNull();
    expect(factsOf([car(), ...sellers(8, { transmission: "manual", source: "carper" })])).toBeNull();
  });
  it("leaves what the advert states, and the fields the cohorts compare by, alone", () => {
    const [own] = attachModelFacts([car({ transmission: "automatica" }), ...sellers(8, { transmission: "manual", doors: 5 })]);
    expect(own!.modelFacts?.transmission).toBeNull();
    expect(own).toMatchObject({ transmission: "automatica", doors: null, engine: null });
  });
});
