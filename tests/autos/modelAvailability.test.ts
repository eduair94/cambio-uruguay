import { describe, expect, it } from "vitest";
import { buildModelAvailability } from "../../classes/autos/modelAvailability";
import type { CarListing } from "../../classes/autos/types";

let serial = 0;
const photoOf = (key: string): string => `https://http2.mlstatic.com/D_NQ_NP_2X_${key}-F.webp`;
function car(key: string, overrides: Partial<CarListing> = {}): CarListing {
  const id = `MLU${810000000 + ++serial}`;
  return {
    id, source: "mercadolibre", brandId: "1", brand: "Suzuki", modelId: "2", model: "Swift", title: "Suzuki Swift 1.2",
    year: 2015, km: 100_000, price: 9_000, currency: "USD", transmission: "manual", fuel: "nafta", neighborhood: null,
    department: "Montevideo", sellerType: "private", sellerId: `s${serial}`, picture: photoOf(key), pictureCount: 8,
    permalink: `https://auto.mercadolibre.com.uy/MLU-${id.slice(3)}-x-_JM`, observedAt: "2026-12-26T12:00:00.000Z", key,
    brandSlug: "suzuki", modelSlug: "swift", marketSlug: "suzuki-swift", engine: "1.2", trim: null, trimLabel: null,
    kmQuality: "ok", flags: [], priceUsd: 9_000, priceConverted: false, sourceName: "Mercado Libre", reference: null,
    firstSeen: "2026-12-20T00:00:00.000Z", lastSeen: "2026-12-26T12:00:00.000Z", priceDrop: null, detail: null, ...overrides,
  };
}

describe("buildModelAvailability", () => {
  it("counts every advert of each year, newest first, and prices only the believable ones", () => {
    const { byYear } = buildModelAvailability([
      car("a", { priceUsd: 8_500 }), car("b"), car("c", { priceUsd: 4_000, currencyInferred: true }),
      car("d", { year: 2020, priceUsd: 14_000 }), car("e", { year: 2009, flags: ["financing"] }),
    ]);
    expect(byYear.map(({ year, n, fromUsd }) => [year, n, fromUsd])).toEqual([[2020, 1, 14_000], [2015, 3, 8_500], [2009, 1, null]]);
  });

  it("gives no price by year when the model has too few clean adverts for a «desde»", () => {
    const { byYear } = buildModelAvailability([
      car("deposit", { year: 2022, priceUsd: 1_500 }), car("x", { year: 2022, flags: ["financing"] }),
      car("y", { year: 2020, priceUsd: 14_000 }),
    ]);
    expect(byYear.map(({ year, n, fromUsd }) => [year, n, fromUsd])).toEqual([[2022, 2, null], [2020, 1, null]]);
  });

  it("prefers a dealer's gallery, then the oldest advert, whatever the order they arrive in", () => {
    const rows = [
      car("private", { firstSeen: "2026-11-01T00:00:00.000Z" }),
      car("dealer-new", { sellerType: "dealer", firstSeen: "2026-12-10T00:00:00.000Z" }),
      car("dealer-old", { sellerType: "dealer", firstSeen: "2026-12-01T00:00:00.000Z" }),
      car("two-photos", { sellerType: "dealer", pictureCount: 2, firstSeen: "2026-10-01T00:00:00.000Z" }),
    ];
    expect(buildModelAvailability(rows).photo).toBe(photoOf("dealer-old"));
    expect(buildModelAvailability([...rows].reverse()).byYear[0]!.photo).toBe(photoOf("dealer-old"));
  });

  it("takes the model's photo from the year with most adverts", () => {
    const rows = [car("new", { year: 2024, sellerType: "dealer" }), car("common-1"), car("common-2")];
    expect(buildModelAvailability(rows).photo).toBe(photoOf("common-1"));
    // El año más común no tiene galería: la del otro año muestra mejor el auto.
    const bare = rows.map(row => (row.year === 2015 ? { ...row, pictureCount: 1 } : row));
    expect(buildModelAvailability(bare).photo).toBe(photoOf("new"));
  });

  it("never shows a photo that expires, comes from another host or shows a damaged car", () => {
    const wreck = { damage: "grave", catalogPhotos: false } as CarListing["photoCheck"];
    const { photo, byYear } = buildModelAvailability([
      car("fb", { source: "facebook", picture: "https://scontent.xx.fbcdn.net/a.jpg" }),
      car("elsewhere", { picture: "https://example.com/a.jpg" }),
      car("wreck", { photoCheck: wreck }),
      car("none", { picture: null }),
    ]);
    expect(photo).toBeNull();
    expect(byYear).toEqual([{ year: 2015, n: 4, fromUsd: 9_000, photo: null }]);
  });
});
