// A home for sale priced "in pesos" at an amount that buys no home in its market is a dollar price
// filed under the wrong currency.
//
// The portal says it, not our reader. Measured 2026-12-31: 17 of 22.010 published sales were in pesos,
// all on InfoCasas, and none was a peso price. Sixteen are flats and houses of Punta del Este at
// "$ 1.136.000" (US$ 27.000, US$ 158 a square metre, where the cheapest tenth asks US$ 2.481); the
// publisher had already changed three of them to dollars. The other one was a test advert.
//
// Both readings are checked against what homes of the same type ask in the department, per square metre
// and in total (same bedrooms). In pesos, both measures have to be under half of the cheapest tenth. In
// dollars, both have to be ordinary: up to four times the dearest tenth, because the homes this happens
// to are the dear ones (US$ 5,5 millones in Pinares, 1.608 m²). When neither reading stands, nobody knows
// what the home costs and the advert is not published.
//
// With one measure at hand (no surface) a cheap home really in pesos looks the same: re-priced in pesos,
// 21 of the 21.993 dollar adverts of that day would have been taken for dollars. So one measure is enough
// only for a publisher caught in the same mistake on another advert; the rest stay as the portal says.
// That leaves 8, flats of three bedrooms at US$ 25.000. An advert whose own words ask pesos is never touched.
//
// The row says that its currency was inferred, the page says it too, and its price is no evidence
// about other homes (`isPriceEvidence`). The same idea for rents: classes/rentals/currency.ts.
import { flatten } from "../rentals/normalize";
import { quantile } from "../marketseries/stats";
import type { PublicSaleListing } from "./types";

export const SALE_CURRENCY_POLICY = Object.freeze({
  /** Adverts in dollars a market needs to judge a peso price. */
  minimum: 20,
  tooCheap: 0.5,
  tooDear: 4,
});

export type SalePriced = Pick<PublicSaleListing, "price" | "department" | "propertyType" | "bedrooms" | "areas" | "sellerName" | "currencyInferred"> & Partial<Pick<PublicSaleListing, "title" | "description">>;
type Band = { p10: number; p90: number } | null;
export type SaleMarket = (row: SalePriced) => { perM2: Band; total: Band };
/** `maybe_usd`: one measure says dollars, and there is no other to confirm it. */
export type SaleCurrencyVerdict = "as_published" | "usd" | "maybe_usd" | "neither";

/** The surface a price per square metre means: never the plot of a house. */
const surface = ({ areas, propertyType }: SalePriced): number | null => {
  const m2 = areas.built ?? (propertyType === "apartamento" ? areas.total : null);
  return m2 !== null && m2 >= 15 && m2 <= 5_000 ? m2 : null;
};
const rooms = (bedrooms: number | null): string => bedrooms === null ? "?" : String(Math.min(Math.max(bedrooms, 1), 3));
const marketKey = (row: SalePriced): string => `${flatten(row.department)}|${row.propertyType}`;

const ASKS_PESOS = /\b(?:vend\w*|ventas?|precio|valor)\b(?:[^.\n]|\.(?=\d)){0,40}(?:\b(?:pesos|moneda nacional|uyu)\b|\$\s?u\b(?!\$))/i;

/** What homes ask in dollars, by department and type. */
export function saleMarket(rows: readonly SalePriced[]): SaleMarket {
  const seen = new Map<string, number[]>();
  const add = (key: string, value: number): void => { const list = seen.get(key); if (list) list.push(value); else seen.set(key, [value]); };
  for (const row of rows) {
    if (row.price.currency !== "USD" || !isPriceEvidence(row)) continue;
    const m2 = surface(row);
    if (m2) add(`m2|${marketKey(row)}`, row.price.amount / m2);
    add(`total|${marketKey(row)}|${rooms(row.bedrooms)}`, row.price.amount);
  }
  const bands = new Map<string, Band>([...seen].map(([key, values]) => {
    values.sort((a, b) => a - b);
    return [key, values.length < SALE_CURRENCY_POLICY.minimum ? null : { p10: quantile(values, 0.1), p90: quantile(values, 0.9) }];
  }));
  return row => ({
    perM2: bands.get(`m2|${marketKey(row)}`) ?? null,
    total: bands.get(`total|${marketKey(row)}|${rooms(row.bedrooms)}`) ?? null,
  });
}

export function saleCurrencyVerdict(row: SalePriced, market: SaleMarket, usdUyu: number): SaleCurrencyVerdict {
  if (row.price.currency !== "UYU" || !(usdUyu > 0) || ASKS_PESOS.test(`${row.title ?? ""}\n${row.description ?? ""}`)) return "as_published";
  const { perM2, total } = market(row), m2 = surface(row), { amount } = row.price;
  const measures = [perM2 && m2 ? { asked: amount / m2, band: perM2 } : null, total ? { asked: amount, band: total } : null]
    .filter((measure): measure is { asked: number; band: NonNullable<Band> } => measure !== null);
  const tooCheap = (usd: number, band: NonNullable<Band>): boolean => usd < band.p10 * SALE_CURRENCY_POLICY.tooCheap;
  if (!measures.length || !measures.every(({ asked, band }) => tooCheap(asked / usdUyu, band))) return "as_published";
  const ordinary = measures.every(({ asked, band }) => !tooCheap(asked, band) && asked <= band.p90 * SALE_CURRENCY_POLICY.tooDear);
  if (measures.length === 1) return ordinary ? "maybe_usd" : "as_published";
  return ordinary ? "usd" : "neither";
}

/**
 * Reads the currency of one advert against a catalogue: the advert as it is published, or null when its
 * price means nothing. The catalogue may be the published one, with its currencies already read.
 */
export function saleCurrencyReader(catalog: readonly SalePriced[], usdUyu: number): <T extends SalePriced>(row: T) => T | null {
  const market = saleMarket(catalog);
  const careless = new Set(catalog.filter(row => !isPriceEvidence(row) || saleCurrencyVerdict(row, market, usdUyu) === "usd").map(row => flatten(row.sellerName)));
  careless.delete("");
  return row => {
    const verdict = saleCurrencyVerdict(row, market, usdUyu);
    if (verdict === "neither") return null;
    if (verdict === "as_published" || (verdict === "maybe_usd" && !careless.has(flatten(row.sellerName)))) return row;
    return { ...row, price: { ...row.price, currency: "USD" }, currencyInferred: true };
  };
}

/** The catalogue with each peso price read as what it is. */
export function resolveSaleCurrencies(rows: readonly PublicSaleListing[], usdUyu: number): { listings: PublicSaleListing[]; inferred: number; withheld: number } {
  const read = saleCurrencyReader(rows, usdUyu), listings = rows.flatMap(row => read(row) ?? []);
  return { listings, inferred: listings.filter(row => !isPriceEvidence(row)).length, withheld: rows.length - listings.length };
}

/** A price whose currency we deduced says nothing about what other homes ask. */
export const isPriceEvidence = (row: { currencyInferred?: boolean }): boolean => row.currencyInferred !== true;
