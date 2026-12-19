import { describe, expect, it } from "vitest";
import { enrichCortacespedRow, summaryOf } from "../../classes/cortacesped/build";
import { CORTACESPED_CATEGORIES } from "../../classes/cortacesped/registry";
import { buildEquiparListings } from "../../classes/equipar/listings";
import { applyFacebookCurrency } from "../../classes/retail/fbCurrency";
import type { RetailListing } from "../../classes/retail/types";

const USD_UYU = 42.5;

const listing = (over: Partial<RetailListing>): RetailListing => ({
  listingId: Math.random().toString(36),
  source: "facebook",
  sellerKey: "facebook",
  sellerName: "Facebook Marketplace",
  channel: "classifieds",
  title: "Tractor cortacésped",
  url: "https://x",
  price: 2_900,
  currency: "UYU",
  condition: "used",
  available: true,
  image: null,
  brand: "",
  model: "",
  catalogId: null,
  attributes: { CATEGORY_SPEC: "tractor-cortacesped" },
  rating: null,
  ratingCount: 0,
  location: "Canelones",
  freeShipping: null,
  officialStore: false,
  observedAt: "2026-12-19T00:00:00.000Z",
  ...over,
});

// MercadoLibre: ride-on mowers around US$ 2.300–3.500, the reference the deduction reads.
const ml = Array.from({ length: 6 }, (_, i) =>
  listing({
    listingId: `ml:${i}`,
    source: "mercadolibre",
    sellerKey: `ml:${i}`,
    sellerName: "Vendedor",
    channel: "marketplace",
    title: `Tractor Cortacesped Equus ${i}`,
    currency: "USD",
    price: 2_290 + i * 250,
    condition: "new",
  })
);

// The advert reported on 19/12/2026: Facebook says "$U 2 900", the seller means dollars.
const poulan = () => listing({ listingId: "fb:poulan", title: "Tractor cortacésped Poulan Pro 42”" });

const rowsOf = (listings: readonly RetailListing[]) =>
  buildEquiparListings({ listings, usdUyu: USD_UYU, registry: CORTACESPED_CATEGORIES })
    .rows.map((row) => enrichCortacespedRow(row, USD_UYU))
    .filter((row) => row !== null);

describe("moneda de Marketplace en cortacésped", () => {
  it("leído en pesos, el tractor de US$ 2.900 cae bajo el piso y desaparece (el bug)", () => {
    expect(rowsOf([...ml, poulan()]).some((row) => row.listingId === "fb:poulan")).toBe(false);
  });

  it("con la moneda deducida se publica en dólares, marcado como deducido", () => {
    const fixed = applyFacebookCurrency([...ml, poulan()], USD_UYU);
    expect(fixed.inferred).toBe(1);
    const row = rowsOf(fixed.listings).find((candidate) => candidate.listingId === "fb:poulan");
    expect(row).toBeDefined();
    expect(row!.currency).toBe("USD");
    expect(row!.priceUsd).toBe(2_900);
    expect(row!.currencyInferred).toBe(true);
    expect(row!.kind).toBe("tractor");
  });

  it("un aviso con moneda deducida no entra al precio típico por tipo", () => {
    // Enough deduced tractors to fill a used band on their own: none of them may count.
    const deduced = Array.from({ length: 8 }, (_, i) =>
      listing({ listingId: `fb:t${i}`, title: `Tractor cortacésped usado ${i}`, price: 2_500 + i * 100 })
    );
    const fixed = applyFacebookCurrency([...ml, ...deduced], USD_UYU);
    expect(fixed.inferred).toBe(deduced.length);
    const rows = rowsOf(fixed.listings);
    expect(rows.filter((row) => row.currencyInferred)).toHaveLength(deduced.length);
    const tractor = summaryOf(rows).find((group) => group.kind === "tractor");
    expect(tractor?.usedN ?? 0).toBe(0);
  });
});
