import type { DealerOfferContext } from "../../classes/autos/dealerOffer";
import type { PublicCarMarketRow, PublicCarMarketSnapshot } from "../../classes/autos/publicTypes";
import type { CarListing } from "../../classes/autos/types";

// Fixtures shared by tests/autos/dealerOffer.test.ts and the app's parity test
// (app/tests/unit/carDealerOfferParity.test.ts): one car, one market, one measured context.
export const NOW = "2026-12-11T12:00:00.000Z";

export function dealerCar(overrides: Partial<CarListing> = {}): CarListing {
  const price = overrides.price ?? 12_000;
  return {
    id: "MLU1", source: "mercadolibre", brandId: "58955", brand: "Chevrolet", modelId: "123123", model: "Onix",
    title: "Chevrolet Onix 1.4 Lt", year: 2019, km: 90_000, price, currency: "USD", transmission: "manual",
    fuel: "nafta", neighborhood: null, department: "Montevideo", sellerType: "private", sellerId: "s1",
    picture: null, pictureCount: null, permalink: "https://auto.mercadolibre.com.uy/MLU-1-x-_JM",
    observedAt: NOW, key: "ml-MLU1", brandSlug: "chevrolet", modelSlug: "onix",
    marketSlug: "chevrolet-onix", engine: "1.4", trim: "lt", trimLabel: "Lt", kmQuality: "ok", flags: [],
    priceUsd: overrides.priceUsd ?? price, priceConverted: false, firstSeen: NOW,
    lastSeen: NOW, priceDrop: null, detail: null, sourceName: "Mercado Libre", reference: null,
    ...overrides,
  };
}

const row = (overrides: Partial<PublicCarMarketRow> = {}): PublicCarMarketRow => ({
  year: 2019, trim: null, engine: null, transmission: null, n: 20, sellers: 15,
  p25: 11_000, median: 12_000, p75: 13_000, kmMedian: 90_000, ...overrides,
});

export const dealerMarket: PublicCarMarketSnapshot = {
  version: 1, slug: "chevrolet-onix", brand: "Chevrolet", model: "Onix", brandSlug: "chevrolet", modelSlug: "onix",
  generatedAt: NOW, listings: 40, years: [row()],
  rows: [row({ trim: "lt", engine: "1.4", transmission: "manual", n: 8, median: 12_500, kmMedian: 80_000 })],
  guide: [], guideUpdatedAt: null,
};

export const dealerContext: DealerOfferContext = {
  markets: [dealerMarket],
  valuation: { km: { value: 0.02, n: 100, models: 10 } } as unknown as DealerOfferContext["valuation"],
  negotiation: { changed: 200, medianCut: 0.05 },
  rotation: { measurable: true, medianDays: 30 },
  sellerGaps: { median: 0.1, models: [{ marketSlug: "chevrolet-onix", gap: 0.12, cohorts: 6 }] },
  partsIndex: new Map([["chevrolet-onix", 1.2]]),
  riskCategories: [
    { category: "siniestro", adverts: 40, measured: 30, medianGap: -0.35, p25Gap: null, p75Gap: null },
    { category: "reparaciones", adverts: 20, measured: 12, medianGap: -0.08, p25Gap: null, p75Gap: null },
  ],
};

