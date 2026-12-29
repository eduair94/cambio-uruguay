import { describe, expect, it } from "vitest";
import type { EquiparListingRow } from "../../classes/equipar/listings";
import { CURRENCY_INFERRED } from "../../classes/retail/fbCurrency";
import type { RetailListing } from "../../classes/retail/types";
import { specsFor } from "../../classes/equipar/classify";
import { belowTecnologiaFloor, countsOf, enrichTecnologiaRow, summaryOf, withoutQuadGuesses } from "../../classes/tecnologia/build";
import { TECNOLOGIA_CATEGORIES, TECNOLOGIA_KEYS } from "../../classes/tecnologia/registry";

const USD = 42;
const row = (over: Partial<EquiparListingRow> = {}): EquiparListingRow =>
  ({
    listingId: "MLU1",
    category: "consola",
    variant: "ps5",
    title: "Consola Ps5 Slim Digital 825gb",
    brand: "",
    brandKey: "",
    condition: "new",
    price: 36_000,
    priceUyu: 36_000,
    listPrice: null,
    location: null,
    sellerName: "Tienda",
    suspect: false,
    ...over,
  }) as EquiparListingRow;

describe("tecnología: rows", () => {
  it("drops what costs less than any whole machine of its kind", () => {
    expect(belowTecnologiaFloor(row({ priceUyu: 2_900 }), USD)).toBe(true);
    expect(enrichTecnologiaRow(row({ priceUyu: 2_900 }), USD)).toBeNull();
    expect(belowTecnologiaFloor(row(), USD)).toBe(false);
  });

  it("keeps out a quad whose currency was only deduced, and whatever a shop catalogue brings", () => {
    const advert = (title: string, over: Partial<RetailListing> = {}) =>
      ({ listingId: title, title, source: "facebook", attributes: {}, ...over }) as RetailListing;
    const quad = advert("Cuatriciclo Honda Trx 420");
    const guessed = { attributes: { [CURRENCY_INFERRED]: "1" } };
    expect(withoutQuadGuesses([quad, { ...quad, ...guessed }, { ...quad, source: "store" }])).toEqual([quad]);
    // The other directories keep theirs.
    const consoles = [advert("Consola Ps5 Slim", guessed), advert("Consola Ps5 Slim", { source: "store" })];
    expect(withoutQuadGuesses(consoles)).toEqual(consoles);
  });

  it("hides a big quad whose dollars Facebook filed as pesos, and keeps the cheap small ones", () => {
    const quad = (title: string, price: number, currency: "UYU" | "USD" = "UYU") =>
      enrichTecnologiaRow(
        row({ category: "cuatriciclo", variant: "cuatriciclo", title, price, currency, priceUyu: currency === "USD" ? price * USD : price }),
        USD
      )?.suspect;
    expect(quad("CUATRICICLO CF MOTO 850", 11_800)).toBe(true);
    expect(quad("Vendo o permuto CAN AM Renegade 1000 4x4, precio en dólares", 23_000)).toBe(true);
    expect(quad("Cuatriciclo 125 cc sin empadronar", 15_000)).toBe(false);
    expect(quad("Yamaha Raptor 350", 6_500, "USD")).toBe(false);
    expect(quad("Cuatriciclo UTV 550cc", 451_500)).toBe(false);
  });

  it("adds the model, the brand it settles and what the title says", () => {
    expect(enrichTecnologiaRow(row(), USD)).toMatchObject({
      model: "playstation-5-slim-digital",
      brand: "Sony",
      brandKey: "sony",
      specs: { almacenamientoGb: 825 },
      department: null,
      discountPct: null,
    });
  });

  it("does not publish a shop's own name as the brand", () => {
    const shop = row({ category: "proyector", variant: "proyector", title: "Proyector Full Hd Wifi", brand: "Tienda", brandKey: "tienda" });
    expect(enrichTecnologiaRow(shop, USD)?.brand).toBe("");
  });

  it("publishes a crossed-out price only between 3 % and 80 %", () => {
    expect(enrichTecnologiaRow(row({ listPrice: 45_000 }), USD)?.discountPct).toBe(20);
    expect(enrichTecnologiaRow(row({ listPrice: 36_300 }), USD)?.discountPct).toBeNull();
    expect(enrichTecnologiaRow(row({ listPrice: 360_000 }), USD)?.discountPct).toBeNull();
  });

  it("never mixes new and used, nor counts a suspect price", () => {
    const many = (condition: "new" | "used", price: number, n = 12) =>
      Array.from({ length: n }, (_, i) => row({ listingId: `${condition}${i}`, condition, price, priceUyu: price }));
    const rows = [...many("new", 36_000), ...many("used", 24_000), row({ listingId: "x", suspect: true, priceUyu: 900_000 })];
    expect(summaryOf(rows)).toEqual([
      expect.objectContaining({ category: "consola", variant: "ps5", newMedianUyu: 36_000, newN: 12, usedMedianUyu: 24_000, usedN: 12 }),
    ]);
    expect(countsOf(rows)).toEqual(Object.fromEntries(TECNOLOGIA_KEYS.map((key) => [key, key === "consola" ? 24 : 0])));
  });

  it("reads the used adverts of every category to the end", () => {
    // Few enough quads to read them all, new and used together: no condition in the query.
    for (const spec of specsFor(TECNOLOGIA_CATEGORIES)) {
      const all = spec.key === "cuatriciclo" ? [undefined, undefined] : ["used"];
      expect(spec.mlScans?.map((scan) => scan.params.condition), spec.key).toEqual(all);
    }
  });
});
