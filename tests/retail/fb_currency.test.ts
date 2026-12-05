import { describe, expect, it } from "vitest";
import { applyFacebookCurrency } from "../../classes/retail/fbCurrency";
import type { RetailListing } from "../../classes/retail/types";

const USD_UYU = 40;

const listing = (over: Partial<RetailListing>): RetailListing => ({
  listingId: Math.random().toString(36), source: "facebook", sellerKey: "facebook", sellerName: "Facebook Marketplace",
  channel: "classifieds", title: "Bicicleta eléctrica", url: "https://x", price: 400, currency: "UYU", condition: "used",
  available: true, image: null, brand: "", model: "", catalogId: null, attributes: { CATEGORY_SPEC: "bicicleta-electrica" },
  rating: null, ratingCount: 0, location: null, freeShipping: null, officialStore: false,
  observedAt: "2026-12-05T00:00:00.000Z", ...over,
});

// MercadoLibre: e-bikes around US$ 1.000 (in pesos and in dollars, as ML lists both).
const ml = [
  ...Array.from({ length: 3 }, (_, i) => listing({ source: "mercadolibre", sellerKey: `ml:${i}`, price: 38_000 + i * 2_000 })),
  ...Array.from({ length: 3 }, (_, i) => listing({ source: "mercadolibre", sellerKey: `ml:u${i}`, currency: "USD", price: 950 + i * 100 })),
];

describe("moneda de Marketplace en equipar y movilidad", () => {
  it("un título que dice dólares para ese monto pasa a dólares", () => {
    const said = listing({ title: "Bicicleta eléctrica trinx. Dólares 150", price: 150 });
    const fat = listing({ title: 'Bicicleta Eléctrica Star Fat Bike 20" Precio en Dólares', price: 650 });
    const result = applyFacebookCurrency([...ml, said, fat], USD_UYU);
    expect(result.converted).toBe(2);
    expect(result.listings.find((l) => l.listingId === said.listingId)?.currency).toBe("USD");
    expect(result.listings.find((l) => l.listingId === fat.listingId)?.currency).toBe("USD");
  });

  it("un precio que sólo cierra en dólares, sin decirlo, no se publica y se informa su id", () => {
    const doubt = listing({ price: 400 });
    const result = applyFacebookCurrency([...ml, doubt], USD_UYU);
    expect(result.listings.some((l) => l.listingId === doubt.listingId)).toBe(false);
    expect(result.dropped).toBe(1);
    expect(result.droppedIds).toEqual([doubt.listingId]);
  });

  it("un precio en pesos plausible queda como está", () => {
    const pesos = listing({ price: 25_000 });
    const result = applyFacebookCurrency([...ml, pesos], USD_UYU);
    expect(result.listings.find((l) => l.listingId === pesos.listingId)?.currency).toBe("UYU");
    expect(result.dropped).toBe(0);
  });

  it("sin referencia de MercadoLibre (o una categoría barata) no se deduce nada", () => {
    const fewMl = ml.slice(0, 4);
    const thin = applyFacebookCurrency([...fewMl, listing({ price: 400 })], USD_UYU);
    expect(thin.dropped).toBe(0);
    // Una olla vale menos de US$ 150 en Mercado Libre: «$ 600» es un precio en pesos real.
    const pots = Array.from({ length: 6 }, (_, i) =>
      listing({ source: "mercadolibre", sellerKey: `ml:p${i}`, price: 1_200 + i * 100, attributes: { CATEGORY_SPEC: "ollas" } })
    );
    const pot = listing({ price: 600, attributes: { CATEGORY_SPEC: "ollas" } });
    expect(applyFacebookCurrency([...pots, pot], USD_UYU).dropped).toBe(0);
  });

  it("no toca tiendas, Mercado Libre ni una tarjeta que ya dice USD", () => {
    const store = listing({ source: "store", sellerKey: "tienda", price: 400 });
    const usd = listing({ currency: "USD", price: 400 });
    const result = applyFacebookCurrency([...ml, store, usd], USD_UYU);
    expect(result.listings).toHaveLength(ml.length + 2);
    expect(result.converted + result.dropped).toBe(0);
  });
});
