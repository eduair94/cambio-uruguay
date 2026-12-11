import { describe, expect, it } from "vitest";
import { guideKey } from "../../classes/autos/catalog/guide";
import { attachReferences, dedupeAcrossSources, referenceMedians, sourceCoverage } from "../../classes/autos/dedupe";
import type { PublicCarListing } from "../../classes/autos/publicTypes";
import type { CarListing } from "../../classes/autos/types";

const NOW = "2026-09-17T12:00:00.000Z";
const car = (key: string, source: CarListing["source"], overrides: Partial<CarListing> = {}): CarListing => ({
  id: key.split("-")[1]!, source, brandId: "1", brand: "Chevrolet", modelId: "2", model: "Onix", title: "Chevrolet Onix 1.0 LT",
  year: 2023, km: 82_900, price: 11_990, currency: "USD", transmission: "manual", fuel: "nafta", neighborhood: null,
  department: null, sellerType: "dealer", sellerId: source, picture: null, pictureCount: null, permalink: "https://x", observedAt: NOW,
  key, brandSlug: "chevrolet", modelSlug: "onix", marketSlug: "chevrolet-onix", engine: "1.0", trim: "lt", trimLabel: "LT",
  kmQuality: "ok", flags: [], priceUsd: 11_990, priceConverted: false, firstSeen: NOW, lastSeen: NOW, priceDrop: null, detail: null,
  sourceName: source, reference: null, ...overrides,
});

describe("dedupeAcrossSources", () => {
  it("keeps the Mercado Libre copy of a dealer's car and counts the drops", () => {
    const { kept, duplicates } = dedupeAcrossSources([
      car("carone-717444", "carone", { km: 82_900, priceUsd: 11_990 }),
      car("ml-MLU1", "mercadolibre", { km: 82_950, priceUsd: 12_190 }),
      car("fb-9", "facebook", { km: 83_000, priceUsd: 11_900 }),
    ]);
    expect(kept.map(item => item.key)).toEqual(["ml-MLU1"]);
    expect(duplicates).toEqual({ carone: 1, facebook: 1 });
  });
  it("keeps different cars of one source, and folds one seller's repost", () => {
    const { kept, duplicates } = dedupeAcrossSources([
      car("ml-MLU1", "mercadolibre"), car("ml-MLU2", "mercadolibre"),
      car("carone-1", "carone", { km: 120_000 }), car("carone-2", "carone", { priceUsd: 14_000 }),
      car("carone-3", "carone", { year: 2022 }), car("fb-4", "facebook", { km: null }),
    ]);
    expect(kept.map(item => item.key).sort()).toEqual(["carone-1", "carone-2", "carone-3", "fb-4", "ml-MLU1"]);
    expect(duplicates).toEqual({ mercadolibre: 1 });
  });
  it("prefers a dealer website over Facebook when ML does not have the car", () => {
    const { kept } = dedupeAcrossSources([car("fb-1", "facebook"), car("carper-2", "carper")]);
    expect(kept.map(item => item.key)).toEqual(["carper-2"]);
  });
});

describe("Facebook copies", () => {
  const fb = (key: string, overrides: Partial<CarListing> = {}) => car(key, "facebook", {
    title: "2018 Volkswagen Saveiro Cross Vendo Permuto Financio", km: null, price: 15_490, priceUsd: 15_490,
    department: "Montevideo", sellerId: null, ...overrides,
  });
  it("folds a dealer's reposts into the oldest copy still seen, with the first sighting", () => {
    const { kept, duplicates } = dedupeAcrossSources([
      fb("fb-3", { firstSeen: "2026-12-11T08:00:00.000Z", lastSeen: "2026-12-11T09:00:00.000Z" }),
      fb("fb-2", { firstSeen: "2026-12-09T08:00:00.000Z", lastSeen: "2026-12-11T09:00:00.000Z", title: "2018 Volkswagen Saveiro CROSS, vendo permuto financio!" }),
      // Gone from Facebook two days ago but still inside the catalog window: it gives up its row.
      fb("fb-1", { firstSeen: "2026-12-01T08:00:00.000Z", lastSeen: "2026-12-09T09:00:00.000Z" }),
    ]);
    expect(kept.map(item => item.key)).toEqual(["fb-2"]);
    expect(kept[0]!.firstSeen).toBe("2026-12-01T08:00:00.000Z");
    expect(duplicates).toEqual({ facebook: 2 });
  });
  it("keeps adverts that only look alike", () => {
    const { kept } = dedupeAcrossSources([
      fb("fb-1"), fb("fb-2", { department: "Canelones" }), fb("fb-3", { price: 15_000, priceUsd: 15_000 }),
      fb("fb-4", { title: "Saveiro Cross 2018 impecable" }), fb("fb-5", { department: null }), fb("fb-6", { department: null }),
      // Strangers write two-word titles too: without two equal readings they stay apart.
      fb("fb-7", { title: "Peugeot 208" }), fb("fb-8", { title: "Peugeot 208" }),
      fb("fb-9", { title: "Renault Sandero Stepway 2013", km: 186_574 }), fb("fb-10", { title: "Renault Sandero Stepway 2013", km: 167_000 }),
    ]);
    expect(kept).toHaveLength(10);
    const { kept: same } = dedupeAcrossSources([fb("fb-1", { title: "Peugeot 208", km: 90_000 }), fb("fb-2", { title: "Peugeot 208", km: 90_000 })]);
    expect(same).toHaveLength(1);
  });
  it("folds by text only on Facebook", () => {
    const { kept } = dedupeAcrossSources([car("dd-1", "duenodirecto", { km: null }), car("dd-2", "duenodirecto", { km: null })]);
    expect(kept).toHaveLength(2);
    expect(dedupeAcrossSources([fb("fb-1", { sellerId: "a" }), fb("fb-2", { sellerId: "a" })]).kept).toHaveLength(1);
  });
  it("folds another account's copy only when the title says something of its own", () => {
    const vw = { brand: "Volkswagen", model: "Saveiro" };
    // The salesperson's profile posts the dealer's text: one Saveiro Cross.
    expect(dedupeAcrossSources([fb("fb-1", { ...vw, sellerId: "a" }), fb("fb-2", { ...vw, sellerId: "b" })]).kept).toHaveLength(1);
    // Year, brand and model plus one word: two Saveiros at one price can be two cars.
    const plain = { ...vw, title: "2018 Volkswagen Saveiro G7" };
    expect(dedupeAcrossSources([fb("fb-1", { ...plain, sellerId: "a" }), fb("fb-2", { ...plain, sellerId: "b" })]).kept).toHaveLength(2);
    // Other readings on the clock are other cars, whatever the text.
    expect(dedupeAcrossSources([
      fb("fb-1", { ...vw, sellerId: "a", km: 90_000 }), fb("fb-2", { ...vw, sellerId: "b", km: 120_000 }),
    ]).kept).toHaveLength(2);
  });
});

describe("one seller's copies", () => {
  const ad = (key: string, overrides: Partial<CarListing> = {}) => car(key, "facebook", { sellerId: "s1", km: 138_000, ...overrides });
  it("is one car with the same kilometres, whatever the price and the title say", () => {
    const { kept, duplicates } = dedupeAcrossSources([
      ad("fb-1", { price: 4_500, priceUsd: 4_500, title: "Camioneta Nissan D22 2.4 nafta cabina simple" }),
      ad("fb-2", { price: 8_590, priceUsd: 8_590, title: "Camioneta cabina simple Nissan D22 2.4 nafta", department: "Canelones" }),
      car("ml-MLU1", "mercadolibre", { sellerId: "77", km: 144_000 }), car("ml-MLU2", "mercadolibre", { sellerId: "77", km: 144_000, priceUsd: 7_500 }),
    ]);
    expect(kept.map(item => item.key).sort()).toEqual(["fb-1", "ml-MLU1"]);
    expect(duplicates).toEqual({ facebook: 1, mercadolibre: 1 });
  });
  it("needs the same seller, the same reading to the unit, a real reading and no version in conflict", () => {
    const apart = (a: CarListing, b: CarListing) => expect(dedupeAcrossSources([a, b]).kept).toHaveLength(2);
    // A dealer's fleet: an Onix LT and an Onix Premier, 400 km apart.
    apart(car("carper-1", "carper", { km: 93_295 }), car("carper-2", "carper", { km: 93_688 }));
    apart(ad("fb-1"), ad("fb-2", { sellerId: "s2", title: "otro título" }));
    apart(ad("fb-1", { trim: "lt" }), ad("fb-2", { trim: "premier", title: "otro título" }));
    apart(ad("fb-1", { km: 0, kmQuality: "placeholder" }), ad("fb-2", { km: 0, kmQuality: "placeholder", title: "otro título" }));
    apart(ad("fb-1", { year: 2018 }), ad("fb-2", { year: 2019 }));
  });
});

describe("references", () => {
  it("attaches the guide reference to each listing", () => {
    const key = guideKey("chevrolet", "onix", 2023);
    const guide = new Map([[key, {
      key, brandSlug: "chevrolet", modelSlug: "onix", year: 2023, status: "ok" as const, averageUsd: 13_000, updatedLabel: null,
      fetchedAt: NOW, versions: [{ name: "Chevrolet Onix 2023 Lt", slug: "lt", priceUsd: 12_500 }],
    }]]);
    const [withReference] = attachReferences([car("ml-MLU1", "mercadolibre")], guide);
    expect(withReference!.reference).toEqual({ priceUsd: 12_500, basis: "version", updatedAt: NOW });
    expect(attachReferences([car("ml-MLU1", "mercadolibre", { year: 2020 })], guide)[0]!.reference).toBeNull();
  });
  it("medians ignore inferred currencies, converted prices and thin groups", () => {
    const rows = [
      car("ml-1", "mercadolibre", { priceUsd: 10_000 }), car("ml-2", "mercadolibre", { priceUsd: 12_000 }),
      car("sda-3", "shoppingdeautos", { priceUsd: 11_000 }), car("fb-4", "facebook", { priceUsd: 1, currencyInferred: true }),
      car("ml-5", "mercadolibre", { priceUsd: 2, priceConverted: true }),
    ];
    expect(referenceMedians(rows).get("1|2|2023")).toBe(11_000);
    expect(referenceMedians(rows.slice(0, 2)).get("1|2|2023")).toBeUndefined();
  });
});

describe("sourceCoverage", () => {
  it("lists every source with its public count, duplicates and last good read", () => {
    const rows = [{ source: "clasiautos" }, { source: "clasiautos" }] as PublicCarListing[];
    const coverage = sourceCoverage(rows, { facebook: 3 }, new Map([["clasiautos", { lastOkAt: NOW, ok: true }]]));
    expect(coverage.find(item => item.source === "clasiautos")).toEqual({ source: "clasiautos", name: "Clasiautos", listings: 2, duplicates: 0, lastReadAt: NOW, ok: true });
    expect(coverage.find(item => item.source === "facebook")).toMatchObject({ listings: 0, duplicates: 3, lastReadAt: null, ok: false });
    expect(coverage).toHaveLength(10);
  });
});
