import { describe, expect, it } from "vitest";
import { buildModelOffer } from "../../classes/autos/modelOffer";
import type { CarListing } from "../../classes/autos/types";

const NOW = new Date("2026-12-26T12:00:00.000Z");
let serial = 0;
function car(overrides: Partial<CarListing> = {}): CarListing {
  serial++;
  const id = `MLU${800000000 + serial}`;
  return {
    id, source: "mercadolibre", brandId: "1", brand: "Ford", modelId: "2", model: "Focus", title: "Ford Focus 2.0",
    year: 2017, km: 100_000, price: 12_000, currency: "USD", transmission: "manual", fuel: "nafta", neighborhood: null,
    department: "Montevideo", sellerType: "private", sellerId: `s${serial}`, picture: null, pictureCount: 1,
    permalink: `https://auto.mercadolibre.com.uy/MLU-${id.slice(3)}-x-_JM`, observedAt: NOW.toISOString(), key: `ml-${id}`,
    brandSlug: "ford", modelSlug: "focus", marketSlug: "ford-focus", engine: "2.0", trim: null, trimLabel: null,
    kmQuality: "ok", flags: [], priceUsd: 12_000, priceConverted: false, sourceName: "Mercado Libre", reference: null,
    firstSeen: NOW.toISOString(), lastSeen: NOW.toISOString(), priceDrop: null, detail: null, ...overrides,
  };
}
const offerOf = (rows: CarListing[]) => buildModelOffer(rows, NOW);

describe("buildModelOffer", () => {
  it("gives the figures of the model page and points at the three adverts", () => {
    const rows = [
      car({ key: "old", year: 2009, priceUsd: 5_490, km: 140_000 }),
      car({ key: "low-km", priceUsd: 19_000, km: 30_000 }),
      car({ key: "new", year: 2020, priceUsd: 12_500, km: 106_000 }),
      car({ key: "mid", priceUsd: 11_000 }),
    ];
    expect(offerOf(rows)).toMatchObject({
      n: 4, fromUsd: 5_490, medianUsd: 11_750, toUsd: 19_000, yearFrom: 2009, yearTo: 2020,
      cheapestKey: "old", lowestKmKey: "low-km", newestKey: "new",
    });
  });

  it("never lets a doubtful price be the cheapest, and counts its year all the same", () => {
    const honest = [11_000, 12_000, 13_000].map(priceUsd => car({ priceUsd }));
    const doubtful = [
      car({ priceUsd: 2_000, currencyInferred: true }),
      car({ priceUsd: 8_000, flags: ["financing"] }),
      car({ priceUsd: 8_100, title: "Ford Focus con deuda de patente" }),
      car({ priceUsd: 700, year: 2001 }),
    ];
    const offer = offerOf([...honest, ...doubtful])!;
    expect(offer).toMatchObject({ n: 3, fromUsd: 11_000, yearFrom: 2001 });
    // «Sin deuda» es un argumento de venta.
    expect(offerOf([...honest, car({ priceUsd: 9_000, title: "Ford Focus sin deudas" })])!.fromUsd).toBe(9_000);
  });

  it("drops a price its own age group contradicts, but keeps a cheap old car", () => {
    const peers = [20_000, 21_000, 22_000, 23_000].map(priceUsd => car({ priceUsd, year: 2012 }));
    const offer = offerOf([...peers, car({ priceUsd: 5_300, year: 2012 }), car({ priceUsd: 210_000, year: 2012 }), car({ key: "1990", priceUsd: 7_000, year: 1990 })])!;
    expect(offer).toMatchObject({ n: 5, fromUsd: 7_000, toUsd: 23_000, cheapestKey: "1990" });
  });

  it("drops a down payment on a model with one advert per year", () => {
    const sparse = Array.from({ length: 12 }, (_, i) => car({ year: 2010 + i, priceUsd: 7_000 + i * 1_200 }));
    const offer = offerOf([...sparse, car({ key: "entrega", year: 2022, priceUsd: 3_000 })])!;
    expect(offer).toMatchObject({ n: 12, fromUsd: 7_000 });
    expect(offer.newestKey).toBe(sparse.at(-1)!.key);
  });

  it("never recommends an advert its own photos contradict", () => {
    const photoCheck = { damage: "grave", catalogPhotos: false } as CarListing["photoCheck"];
    const offer = offerOf([car({ key: "wreck", priceUsd: 9_000, km: 20_000, photoCheck }), car(), car(), car()])!;
    expect(offer).toMatchObject({ n: 3, fromUsd: 12_000 });
    expect(offer.lowestKmKey).not.toBe("wreck");
  });

  it("does not believe a mileage no car of that age has", () => {
    const rows = [car({ key: "typo", year: 2009, km: 9_000 }), car({ key: "real", km: 60_000 }), car({ km: null })];
    expect(offerOf(rows)!.lowestKmKey).toBe("real");
    expect(offerOf([car({ km: null }), car({ km: null }), car({ km: null })])!.lowestKmKey).toBeNull();
  });

  it("has no offer with fewer than three clean adverts", () => {
    expect(offerOf([car(), car(), car({ currencyInferred: true })])).toBeNull();
  });

  it("names the versions with two adverts and links only the ones the search box returns whole", () => {
    const rows = [
      car({ title: "Ford Focus Titanium", trimLabel: "Titanium", priceUsd: 9_900 }),
      car({ title: "Ford Focus Titánium 2.0", trimLabel: null, year: 2020 }),
      car({ title: "Ford Focus S", trimLabel: "S" }),
      car({ title: "Ford Focus Gl", trimLabel: "Gl" }),
      car({ title: "Ford Focus GL 1.6", trimLabel: "Gl" }),
      car({ title: "Ford Focus Glx", trimLabel: "Glx" }),
    ];
    expect(offerOf(rows)!.trims).toEqual([
      { name: "Gl", n: 2, fromUsd: 12_000, yearFrom: 2017, yearTo: 2017, searchable: false },
      { name: "Titanium", n: 2, fromUsd: 9_900, yearFrom: 2017, yearTo: 2020, searchable: true },
    ]);
  });

  it("does not link a version whose name the titles write another way", () => {
    const rows = ["Audi A3 S Line", "Audi A3 S line 2.0", "Audi A3"].map((title, i) => car({ title, trimLabel: i ? null : "S-Line" }));
    expect(offerOf(rows)!.trims).toMatchObject([{ name: "S-Line", n: 2, searchable: false }]);
  });

  it("names a body only when most adverts share it", () => {
    const body = (type: "hatchback" | "sedan") => ({ type, basis: "advert" as const });
    expect(offerOf([car({ body: body("sedan") }), car({ body: body("sedan") }), car({ body: body("hatchback") })])!.body).toBe("sedan");
    expect(offerOf([car({ body: body("sedan") }), car({ body: body("hatchback") }), car()])!.body).toBeNull();
  });
});
