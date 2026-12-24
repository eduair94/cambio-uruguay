import { describe, expect, it } from "vitest";
import { buildNewCarCatalog, foldNewCarCopies, newCarPrices, pricedNewCars, publicNewCar } from "../../classes/autos/newCars";
import type { PublicCarMarketSnapshot } from "../../classes/autos/publicTypes";
import type { CarListing } from "../../classes/autos/types";

const NOW = new Date("2026-12-23T12:00:00.000Z");
let serial = 0;
function car(overrides: Partial<CarListing> = {}): CarListing {
  serial += 1;
  const priceUsd = overrides.priceUsd ?? 20_000;
  return {
    id: `MLU${serial}`, source: "mercadolibre", brandId: "1", brand: "Chevrolet", modelId: "2", model: "Onix",
    title: "Chevrolet Onix 1.0 Turbo Premier", year: 2026, km: 0, price: priceUsd, currency: "USD",
    transmission: "manual", fuel: "nafta", neighborhood: null, department: "Montevideo", sellerType: "dealer",
    sellerId: `s${serial}`, picture: "https://http2.mlstatic.com/D_1.webp", pictureCount: 9,
    permalink: `https://auto.mercadolibre.com.uy/MLU-${serial}-chevrolet-_JM`, observedAt: NOW.toISOString(), key: `ml-MLU${serial}`,
    brandSlug: "chevrolet", modelSlug: "onix", marketSlug: "chevrolet-onix", engine: "1.0", trim: null, trimLabel: null,
    kmQuality: "placeholder", flags: [], priceConverted: false, firstSeen: "2026-12-20T00:00:00.000Z", lastSeen: NOW.toISOString(),
    priceDrop: null, sourceName: "Mercado Libre", reference: null, detail: null, official: false, priceFrom: false,
    ...overrides, priceUsd,
  } as CarListing;
}
const used = (overrides: Partial<CarListing> = {}) => ({
  marketSlug: "chevrolet-onix", trim: null, fuel: "nafta" as const, priceUsd: 14_000, currencyInferred: false, flags: [], ...overrides,
});

describe("foldNewCarCopies", () => {
  it("deja un aviso por oferta de la misma concesionaria, el último visto, con la primera fecha", () => {
    const folded = foldNewCarCopies([
      car({ sellerId: "a", key: "ml-1", firstSeen: "2026-12-01T00:00:00.000Z", lastSeen: "2026-12-21T00:00:00.000Z" }),
      car({ sellerId: "a", key: "ml-2", firstSeen: "2026-12-10T00:00:00.000Z" }),
      car({ sellerId: "a", key: "ml-3", priceUsd: 21_000 }),
      car({ sellerId: "b", key: "ml-4" }),
    ]);
    expect(folded.map(listing => listing.key).sort()).toEqual(["ml-2", "ml-3", "ml-4"]);
    expect(folded.find(listing => listing.key === "ml-2")!.firstSeen).toBe("2026-12-01T00:00:00.000Z");
  });
});

describe("pricedNewCars", () => {
  it("saca la entrega publicada como precio y conserva la versión más barata de una pickup", () => {
    const kept = pricedNewCars([
      car({ key: "entrega", priceUsd: 7_888 }), car({ key: "nafta", priceUsd: 39_000 }), car({ priceUsd: 62_000 }), car({ priceUsd: 70_000 }), car({ priceUsd: 71_000 }),
    ]);
    expect(kept.map(listing => listing.key)).not.toContain("entrega");
    expect(kept.map(listing => listing.key)).toContain("nafta");
  });
  it("sin vendedores para una mediana, sólo cuenta el piso absoluto y lo que el aviso declara", () => {
    expect(pricedNewCars([car({ priceUsd: 1_898 }), car({ key: "ok", priceUsd: 9_990 }), car({ priceUsd: 15_000, flags: ["financing"] })]).map(listing => listing.key)).toEqual(["ok"]);
  });
  it("quien publica muchas entregas no baja la mediana", () => {
    const deposits = Array.from({ length: 10 }, () => car({ sellerId: "entregas", priceUsd: 7_500 }));
    const kept = pricedNewCars([...deposits, car({ priceUsd: 20_000 }), car({ priceUsd: 21_000 })]);
    expect(kept.map(listing => listing.priceUsd)).toEqual([20_000, 21_000]);
  });
});

describe("newCarPrices", () => {
  it("compara contra el 0 km más barato del modelo que otro vendedor respalda", () => {
    const prices = newCarPrices([car({ priceUsd: 15_000 }), car({ priceUsd: 20_000 }), car({ priceUsd: 21_000 })]);
    expect(prices.of(used())).toEqual({ priceUsd: 20_000, basis: "model", year: 2026, adverts: 3, sellers: 3, gapUsd: 6_000, gap: 0.3 });
  });
  it("a la tienda oficial no le hace falta respaldo", () => {
    const prices = newCarPrices([car({ priceUsd: 15_000, official: true }), car({ priceUsd: 20_000 })]);
    expect(prices.of(used())?.priceUsd).toBe(15_000);
  });
  it("un solo vendedor no fija un «desde»", () => {
    expect(newCarPrices([car({ sellerId: "a" }), car({ sellerId: "a", priceUsd: 20_500 })]).of(used())).toBeNull();
  });
  it("prefiere la misma versión cuando la venden dos o más", () => {
    const prices = newCarPrices([
      car({ priceUsd: 18_000, trim: "ls" }), car({ priceUsd: 18_500, trim: "ls" }),
      car({ priceUsd: 24_000, trim: "premier" }), car({ priceUsd: 26_000, trim: "premier" }),
      car({ priceUsd: 30_000, trim: "rs" }),
    ]);
    expect(prices.of(used({ trim: "premier" }))).toMatchObject({ basis: "version", priceUsd: 25_000, sellers: 2, gapUsd: 11_000 });
    expect(prices.of(used({ trim: "rs" }))).toMatchObject({ basis: "model", priceUsd: 18_000 });
  });
  it("no compara un eléctrico con uno a nafta del mismo nombre", () => {
    const prices = newCarPrices([car({ priceUsd: 20_000 }), car({ priceUsd: 20_500 })]);
    expect(prices.of(used({ fuel: "electrico" }))).toBeNull();
    expect(prices.modelFrom("chevrolet-onix")?.priceUsd).toBe(20_000);
  });
  it("calla cuando la moneda o el precio del usado no son seguros", () => {
    const prices = newCarPrices([car({ priceUsd: 20_000 }), car({ priceUsd: 20_500 })]);
    expect(prices.of(used({ currencyInferred: true }))).toBeNull();
    expect(prices.of(used({ flags: ["financing"] }))).toBeNull();
    expect(prices.of(used({ flags: ["price_mismatch"] }))).toBeNull();
    expect(prices.of(used({ marketSlug: "fiat-uno" }))).toBeNull();
  });
  it("dice que un usado pide más, salvo que la diferencia sea absurda", () => {
    const prices = newCarPrices([car({ priceUsd: 20_000 }), car({ priceUsd: 20_500 })]);
    expect(prices.of(used({ priceUsd: 23_000 }))).toMatchObject({ gapUsd: -3_000, gap: -0.15 });
    expect(prices.of(used({ priceUsd: 31_000 }))).toBeNull();
  });
});

describe("buildNewCarCatalog", () => {
  it("publica la fila marcada como nueva, sin lo que sólo significa algo en un usado", () => {
    const row = publicNewCar(car({ official: true, priceFrom: true }))!;
    expect(row).toMatchObject({ condition: "new", km: 0, official: true, priceFrom: true, newPrice: null, opportunity: null, reference: null, risks: [] });
    expect(JSON.stringify(row)).not.toContain("sellerId");
  });
  it("arma el modelo con su «desde» y el usado de unos tres años, y deja fuera lo que ya no se ve", () => {
    const rows = [car({ priceUsd: 20_000 }), car({ priceUsd: 20_500 }), car({ key: "viejo", priceUsd: 19_900, lastSeen: "2026-12-01T00:00:00.000Z" })];
    const years = [{ year: 2025, n: 9, median: 17_000 }, { year: 2023, n: 8, median: 14_000 }, { year: 2022, n: 30, median: 13_000 }, { year: 2015, n: 30, median: 8_000 }];
    const { listings, meta } = buildNewCarCatalog(rows, {
      now: NOW, generatedAt: NOW.toISOString(), usdUyu: 40, lastReadAt: NOW.toISOString(), reportedTotal: 3, prices: newCarPrices(rows.slice(0, 2)),
      markets: [{ slug: "chevrolet-onix", years } as unknown as PublicCarMarketSnapshot],
    });
    expect(listings).toHaveLength(2);
    expect(meta).toMatchObject({ key: "uy-cars-new", listings: 2 });
    expect(meta.models).toEqual([{
      slug: "chevrolet-onix", brandSlug: "chevrolet", brand: "Chevrolet", model: "Onix", listings: 2, sellers: 2, fromUsd: 20_000,
      used: { year: 2023, medianUsd: 14_000, n: 8, gap: 0.3 },
    }]);
  });
});
