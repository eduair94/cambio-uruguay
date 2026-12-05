import { describe, expect, it } from "vitest";
import {
  applyFacebookCurrency,
  currencyInferred,
  facebookCurrencyReference,
  onlyDollarsFit,
  reviewStoredFacebookRows,
} from "../../classes/retail/fbCurrency";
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
  const find = (result: { listings: RetailListing[] }, id: string) => result.listings.find((l) => l.listingId === id);

  it("un título que dice dólares para ese monto pasa a dólares, sin marca de deducido", () => {
    const said = listing({ title: "Bicicleta eléctrica trinx. Dólares 150", price: 150 });
    const fat = listing({ title: 'Bicicleta Eléctrica Star Fat Bike 20" Precio en Dólares', price: 650 });
    const result = applyFacebookCurrency([...ml, said, fat], USD_UYU);
    expect(result.said).toBe(2);
    expect(result.inferred).toBe(0);
    for (const id of [said.listingId, fat.listingId]) {
      expect(find(result, id)?.currency).toBe("USD");
      expect(currencyInferred(find(result, id)!)).toBe(false);
    }
  });

  it("un precio que sólo cierra en dólares pasa a dólares marcado como deducido, y no se pierde", () => {
    const doubt = listing({ price: 400 });
    const result = applyFacebookCurrency([...ml, doubt], USD_UYU);
    expect(result.listings).toHaveLength(ml.length + 1);
    expect(result.inferred).toBe(1);
    expect(find(result, doubt.listingId)?.currency).toBe("USD");
    expect(currencyInferred(find(result, doubt.listingId)!)).toBe(true);
    // El aviso de entrada no se toca: el resultado es una copia.
    expect(doubt.currency).toBe("UYU");
  });

  it("una bici usada a US$ 300 contra una mediana NUEVA de US$ 1.000 se deduce (el piso de 0,3× de computadoras no la veía)", () => {
    expect(onlyDollarsFit(300, 1_000, USD_UYU)).toBe(true);
    expect(onlyDollarsFit(150, 1_000, USD_UYU)).toBe(true);
    // Bajo 0,1× de la mediana ya no es un precio en dólares creíble para la categoría.
    expect(onlyDollarsFit(60, 1_000, USD_UYU)).toBe(false);
    // Más de US$ 6.000 nadie lo escribe en dólares para estas categorías.
    expect(onlyDollarsFit(7_000, 5_000, USD_UYU)).toBe(false);
  });

  it("un precio en pesos plausible queda como está", () => {
    const pesos = listing({ price: 25_000 });
    const result = applyFacebookCurrency([...ml, pesos], USD_UYU);
    expect(find(result, pesos.listingId)?.currency).toBe("UYU");
    expect(result.said + result.inferred).toBe(0);
  });

  it("sin referencia de MercadoLibre (o una categoría barata) no se deduce nada", () => {
    const thin = applyFacebookCurrency([...ml.slice(0, 4), listing({ price: 400 })], USD_UYU);
    expect(thin.inferred).toBe(0);
    // Una olla vale menos de US$ 150 en Mercado Libre: «$ 600» es un precio en pesos real.
    const pots = Array.from({ length: 6 }, (_, i) =>
      listing({ source: "mercadolibre", sellerKey: `ml:p${i}`, price: 1_200 + i * 100, attributes: { CATEGORY_SPEC: "ollas" } })
    );
    const pot = listing({ price: 600, attributes: { CATEGORY_SPEC: "ollas" } });
    const cheap = applyFacebookCurrency([...pots, pot], USD_UYU);
    expect(cheap.inferred).toBe(0);
    expect(find(cheap, pot.listingId)?.currency).toBe("UYU");
  });

  it("no toca tiendas, Mercado Libre ni una tarjeta que ya dice USD", () => {
    const store = listing({ source: "store", sellerKey: "tienda", price: 400 });
    const usd = listing({ currency: "USD", price: 400 });
    const result = applyFacebookCurrency([...ml, store, usd], USD_UYU);
    expect(result.listings).toHaveLength(ml.length + 2);
    expect(result.said + result.inferred).toBe(0);
  });

  it("lo guardado que la corrida no volvió a leer pasa por la misma regla", () => {
    const reference = facebookCurrencyReference(ml, USD_UYU);
    const fixes = reviewStoredFacebookRows(
      [
        { listingId: "dice", title: "Bicicleta eléctrica trinx. Dólares 150", price: 150, category: "bicicleta-electrica" },
        { listingId: "monto", title: "Bicicleta electrica", price: 400, category: "bicicleta-electrica" },
        { listingId: "pesos", title: "Bicicleta eléctrica", price: 25_000, category: "bicicleta-electrica" },
        { listingId: "sin-referencia", title: "Juego de ollas", price: 400, category: "ollas" },
      ],
      reference,
      USD_UYU
    );
    expect(fixes).toEqual([
      { listingId: "dice", priceUyu: 6_000, currencyInferred: false },
      { listingId: "monto", priceUyu: 16_000, currencyInferred: true },
    ]);
  });
});
