import { describe, expect, it } from "vitest";
import { CAR_OPPORTUNITY_POLICY, type CarAnalysis } from "../../classes/autos/analyze";
import { buildCarCatalog, buildOpportunitySnapshot, publicCarListing } from "../../classes/autos/project";
import type { CarListing } from "../../classes/autos/types";

const NOW = new Date("2026-09-16T12:00:00.000Z");
function car(overrides: Partial<CarListing> = {}): CarListing {
  return {
    id: "MLU1", source: "mercadolibre", brandId: "1", brand: "Peugeot", modelId: "2", model: "208",
    title: "Peugeot 208 1.5 Allure llamar 099 123 456", year: 2017, km: 112_000, price: 7_900, currency: "USD",
    transmission: "manual", fuel: "nafta", neighborhood: "Pocitos", department: "Montevideo", sellerType: "dealer",
    sellerId: "SELLERID", picture: "https://http2.mlstatic.com/D_1.webp", pictureCount: 9,
    permalink: "https://auto.mercadolibre.com.uy/MLU-1-peugeot-_JM", observedAt: NOW.toISOString(), key: "ml-MLU1",
    brandSlug: "peugeot", modelSlug: "208", marketSlug: "peugeot-208", engine: "1.5", trim: "allure", trimLabel: "Allure",
    kmQuality: "ok", flags: [], priceUsd: 7_900, priceConverted: false, firstSeen: NOW.toISOString(), lastSeen: NOW.toISOString(),
    priceDrop: null, sourceName: "Mercado Libre", reference: null,
    detail: { readAt: NOW.toISOString(), price: 7_900, currency: "USD", active: true, brand: "Peugeot", model: "208", year: 2017,
      km: 112_000, version: "1.5 Allure", engineText: null, sellerName: "Automotora X", bodyType: null, color: null, doors: null,
      flags: [], description: "PRIVATE DESCRIPTION TEXT" },
    ...overrides,
  };
}

describe("publicCarListing", () => {
  it("projects only public fields and cleans contact data", () => {
    const row = publicCarListing(car(), null)!;
    expect(Object.keys(row).sort()).toEqual([
      "advert", "body", "brand", "brandSlug", "color", "currency", "currencyInferred", "dealerName", "dealerOffer", "department", "dimensions", "doors", "engine", "ev", "firstSeen",
      "flags", "fuel", "fuelEconomy", "hasContact",
      "key", "km", "lastSeen", "listedPrice", "marketSlug", "model", "modelFacts", "modelSlug", "neighborhood", "newPrice", "opportunity", "ownership", "parts", "permalink", "photoInspection", "picture",
      "pictureCount", "pictures", "price", "priceConverted", "priceDrop", "priceUsd", "reference", "review", "risks", "safety", "saleSpeed", "sellerType", "size", "source",
      "sourceName", "specs",
      "title", "transmission", "trim", "year",
    ]);
    expect(row.title).toBe("Peugeot 208 1.5 Allure llamar");
    expect(row.dealerName).toBe("Automotora X");
    expect(JSON.stringify(row)).not.toMatch(/PRIVATE|SELLERID/);
  });

  it("publishes the damage the photos show only with a photo of the advert itself", () => {
    const check = {
      schema: 3, readAt: NOW.toISOString(), model: "haiku", matchesAdvert: true, damage: "leve" as const, catalogPhotos: false,
      note: "PRIVATE NOTE", photos: 6,
      damages: [
        { picture: "https://http2.mlstatic.com/D_2.webp", zone: "puerta" as const, kind: "abolladura" as const, severity: "leve" as const },
        { picture: "https://evil.example/x.jpg", zone: "capot" as const, kind: "rayon" as const, severity: "leve" as const },
      ],
    };
    const row = publicCarListing(car({ photoCheck: check }), null)!;
    expect(row.photoInspection).toEqual({
      readAt: NOW.toISOString(), photos: 6, damage: "leve",
      items: [{ picture: "https://http2.mlstatic.com/D_2.webp", zone: "puerta", kind: "abolladura", severity: "leve" }],
    });
    expect(JSON.stringify(row)).not.toMatch(/PRIVATE NOTE/);
    expect(publicCarListing(car({ photoCheck: { ...check, catalogPhotos: true } }), null)!.photoInspection).toBeNull();
    expect(publicCarListing(car({ photoCheck: { ...check, damages: [check.damages[1]] } }), null)!.photoInspection).toBeNull();
    // Older verdicts (schema 2) have no located damage: nothing is published.
    expect(publicCarListing(car({ photoCheck: { ...check, schema: 2, damages: undefined } }), null)!.photoInspection).toBeNull();
  });
  it("publishes the advert's own spec sheet and gallery, and nothing of either when the page was not read", () => {
    const row = publicCarListing(car({ detail: { ...car().detail!, specs: { "Potencia": "115 hp", "Frenos ABS": "Sí", "Único dueño": "Sí" },
      pictures: ["https://http2.mlstatic.com/D_1.webp", "https://tracker.example/x.jpg", "https://http2.mlstatic.com/D_2.webp"] } }), null)!;
    expect(row.specs).toMatchObject({ readAt: NOW.toISOString(), powerHp: 115, equipment: ["abs"], singleOwner: true });
    expect(row.pictures).toEqual(["https://http2.mlstatic.com/D_1.webp", "https://http2.mlstatic.com/D_2.webp"]);
    expect(publicCarListing(car({ detail: null }), null)).toMatchObject({ specs: null, pictures: [] });
    const many = Array.from({ length: 9 }, (_, i) => `https://http2.mlstatic.com/D_${i}.webp`);
    expect(publicCarListing(car({ detail: { ...car().detail!, pictures: many } }), null)!.pictures).toHaveLength(6);
  });
  it("hides placeholder km, foreign pictures and private sellers' names", () => {
    expect(publicCarListing(car({ kmQuality: "placeholder", km: 111_111 }), null)!.km).toBeNull();
    expect(publicCarListing(car({ picture: "https://tracker.example/x.jpg" }), null)!.picture).toBeNull();
    expect(publicCarListing(car({ sellerType: "private" }), null)!.dealerName).toBeNull();
    expect(publicCarListing(car({ permalink: "https://evil.example/MLU-1" }), null)).toBeNull();
  });
  it("nulls a dealer name that cleans to nothing instead of publishing an empty string", () => {
    const row = publicCarListing(car({ detail: { ...car().detail!, sellerName: "099 123 456" } }), null)!;
    expect(row.dealerName).toBeNull();
  });
  it("publishes a web source's own permalink, picture and dealer name", () => {
    const row = publicCarListing(car({
      id: "15715", source: "clasiautos", key: "clasiautos-15715", sourceName: "Clasiautos",
      permalink: "https://clasiautos.uy/avisos/toyota-corolla-le/", picture: "https://clasiautos.uy/wp-content/uploads/a.jpg",
      dealerName: "Autos Pepe 099 123 456", detail: null,
    }), null)!;
    expect(row).toMatchObject({ source: "clasiautos", sourceName: "Clasiautos", dealerName: "Autos Pepe", picture: "https://clasiautos.uy/wp-content/uploads/a.jpg" });
    expect(publicCarListing(car({ source: "clasiautos", permalink: "https://auto.mercadolibre.com.uy/MLU-1" }), null)).toBeNull();
    expect(publicCarListing(car({ source: "facebook", picture: "https://http2.mlstatic.com/D_1.webp", permalink: "https://www.facebook.com/marketplace/item/1268374875382121/" }), null)!.picture).toBeNull();
  });
  it("carries the inferred-currency mark and the reference", () => {
    const row = publicCarListing(car({ currencyInferred: true, reference: { priceUsd: 8_100, basis: "version", updatedAt: NOW.toISOString() } }), null)!;
    expect(row.currencyInferred).toBe(true);
    expect(row.reference).toEqual({ priceUsd: 8_100, basis: "version", updatedAt: NOW.toISOString() });
  });
  it("rejects a picture URL carrying a username or password", () => {
    expect(publicCarListing(car({ picture: "https://user:pass@http2.mlstatic.com/D_1.webp" }), null)!.picture).toBeNull();
    expect(publicCarListing(car({ picture: "https://user@http2.mlstatic.com/D_1.webp" }), null)!.picture).toBeNull();
  });
});

const analysis = (subject: CarListing, peers: CarListing[]): CarAnalysis => ({
  accepted: [{ subject, tier: "strict", comparables: peers, sample: {
    n: peers.length, sellers: peers.length, dealers: 3, privates: 7, p25: 10_000, median: 10_600, p75: 11_200, spread: 0.113,
    kmMedian: 110_000, kmP75: 118_000, gap: 0.2547, conservativeGap: 0.21, sellerSensitivityGap: 0.22 } }],
  needsDetail: [],
  stats: { input: 11, eligible: 11, analyzed: 11, candidates: 1, verified: 1, strict: 1, exploratory: 0, review: 0, excluded: {}, rejectedByDetail: {} },
});

describe("snapshots", () => {
  const peers = Array.from({ length: 10 }, (_, i) => car({ id: `MLU${10 + i}`, key: `ml-MLU${10 + i}`, sellerId: `S${i}`,
    permalink: `https://auto.mercadolibre.com.uy/MLU-${10 + i}-x-_JM`, price: 10_000 + i * 100, priceUsd: 10_000 + i * 100 }));
  it("badges opportunities in the catalog and keeps only fresh rows", () => {
    const stale = car({ id: "MLU2", key: "ml-MLU2", lastSeen: "2026-09-01T00:00:00.000Z", permalink: "https://auto.mercadolibre.com.uy/MLU-2-x-_JM" });
    const { listings, meta } = buildCarCatalog([car(), stale, ...peers], analysis(car(), peers), {
      now: NOW, generatedAt: NOW.toISOString(), usdUyu: 40.2, lastFullReadAt: NOW.toISOString(), lastReadAt: NOW.toISOString(), reportedTotal: 17_041,
      sources: [{ source: "mercadolibre", name: "Mercado Libre", listings: 11, duplicates: 0, lastReadAt: NOW.toISOString(), ok: true }],
    });
    expect(listings).toHaveLength(11);
    expect(listings.find(row => row.key === "ml-MLU1")!.opportunity).toEqual({ tier: "strict", gap: 0.255, median: 10600, n: 10 });
    expect(meta).toMatchObject({ key: "uy-cars", freshDays: 4, sourceCoverage: "partial", listings: 11, opportunities: 1,
      models: [{ slug: "peugeot-208", brand: "Peugeot", model: "208", listings: 11 }] });
    expect(listings.every(row => row.hasContact === false)).toBe(true);
  });
  it("carries the spare-parts grade of the advert's model and year, null without one", () => {
    const grade = { ease: "facil" as const, cost: "promedio" as const, easeRank: 0.9, costIndex: 1, hitUyu: 25_000, readAt: NOW.toISOString() };
    const context = { now: NOW, generatedAt: NOW.toISOString(), usdUyu: 40.2, lastFullReadAt: null, lastReadAt: null, reportedTotal: null, sources: [] };
    const { listings } = buildCarCatalog([car(), ...peers], analysis(car(), peers), {
      ...context, partsOf: listing => (listing.key === "ml-MLU1" ? grade : null),
    });
    expect(listings.find(row => row.key === "ml-MLU1")!.parts).toEqual(grade);
    expect(listings.find(row => row.key === "ml-MLU10")!.parts).toBeNull();
    expect(buildCarCatalog([car()], analysis(car(), peers), context).listings[0]!.parts).toBeNull();
  });
  it("flags the adverts that have a phone, and carries nothing else about it", () => {
    const { listings } = buildCarCatalog([car(), ...peers], analysis(car(), peers), {
      now: NOW, generatedAt: NOW.toISOString(), usdUyu: 40.2, lastFullReadAt: null, lastReadAt: null, reportedTotal: null, sources: [],
      contactKeys: new Set(["ml-MLU1"]),
    });
    expect(listings.filter(row => row.hasContact).map(row => row.key)).toEqual(["ml-MLU1"]);
    expect(JSON.stringify(listings)).not.toMatch(/099|\+598/);
  });
  it("publishes the policy, the sample and the comparables without private data", () => {
    const snapshot = buildOpportunitySnapshot(analysis(car(), peers), { generatedAt: NOW.toISOString(), usdUyu: 40.2 });
    expect(snapshot).toMatchObject({ version: 1, algorithm: "car-cohort-v2", policy: { maximumGap: CAR_OPPORTUNITY_POLICY.maximumGap } });
    expect(snapshot.items[0]).toMatchObject({ tier: "strict", gap: 0.255, sample: { n: 10, median: 10600 }, detailReadAt: NOW.toISOString() });
    expect(snapshot.items[0]!.comparables).toHaveLength(10);
    expect(JSON.stringify(snapshot)).not.toMatch(/PRIVATE|sellerId|SELLERID|description/);
  });
});
