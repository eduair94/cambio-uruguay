// The currency of a Marketplace card, for the directories that read Marketplace through this
// reader (equipar, monopatines, bicicletas).
//
// Facebook writes every price as UYU unless the seller picks otherwise, and most sellers of an
// e-bike or a fridge price it in dollars anyway. Measured 2026-12-05 on /bicicletas-electricas-uruguay:
// 339 Marketplace bikes, nearly all between "$ 150" and "$ 790" — "Bicicleta eléctrica trinx.
// Dólares 150", "Bicicleta Eléctrica Star Fat Bike 20\" Precio en Dólares" at "$ 650" — and they led
// "the cheapest". The used band could not catch them: in a category where nearly every used listing
// comes from Marketplace, those misread prices ARE the distribution.
//
// Two ways to know, in this order:
//   1. The title SAYS dollars for that amount (classes/facebook/currency.ts, the reader computadoras
//      uses). A fact of the listing.
//   2. Both readings agree, against what MercadoLibre says the SAME category costs (its median, in
//      dollars, with at least five listings and at least US$ 150 — under that a cheap category's
//      real peso prices would look absurd): as pesos the price is absurd (under 5 % of the median:
//      a used e-bike at US$ 15), as dollars it is ordinary (0.1× to 2.5× the median). The rule
//      rentals already uses (classes/rentals/currency.ts), with the same two-sided check.
//      computadoras' own deduction asks for at least 0.3× its reference, which is USED parts; here
//      the reference is mostly NEW, and a used bike at US$ 400 against a new median of US$ 1.500
//      sits at 0.27 — it let almost every misread bike through.
// A deduced currency is marked on the listing (`CURRENCY_INFERRED`), never counts toward a price
// band (the sync builds the catalog without it), and the card says it. When neither reading is
// plausible the card stays as Facebook declared it: there is nothing to correct it TO, and the
// bands judge it as before.
import { textSaysUsd } from "../facebook/currency";
import { percentile } from "../precios/plausibility";
import type { RetailListing } from "./types";

/** Below this many MercadoLibre listings a category median is noise: nothing is deduced from it. */
const MIN_REFERENCE = 5;
/** Under this median (dollars) a category is cheap enough that a real peso price can look absurd. */
const MIN_REFERENCE_USD = 150;
/** As pesos, under this share of the median, the price is not a price for this category. */
const PESOS_ABSURD = 0.05;
/** As dollars, the price has to sit inside this range of the median. */
const DOLLARS_ORDINARY = { low: 0.1, high: 2.5 } as const;
/** Nobody writes a dollar amount this large for these categories: above it, pesos. */
const MAX_DOLLAR_AMOUNT = 6_000;

export const CURRENCY_INFERRED = "CURRENCY_INFERRED";

/** The listing's currency was deduced from its amount, not declared: it never counts toward a band. */
export const currencyInferred = (listing: RetailListing): boolean =>
  listing.attributes[CURRENCY_INFERRED] === "1";

export interface FbCurrencyResult {
  listings: RetailListing[];
  /** Cards whose title said dollars: now in USD. */
  said: number;
  /** Cards whose price only made sense in dollars: now in USD, marked {@link CURRENCY_INFERRED}. */
  inferred: number;
}

const toUsd = (listing: RetailListing, usdUyu: number): number =>
  listing.currency === "USD" ? listing.price : listing.price / usdUyu;

/** MercadoLibre's median per category, in dollars, with at least {@link MIN_REFERENCE} listings. */
function mlMedianUsdBySpec(listings: readonly RetailListing[], usdUyu: number): Map<string, number> {
  const bySpec = new Map<string, number[]>();
  for (const listing of listings) {
    const spec = listing.attributes.CATEGORY_SPEC;
    if (listing.source !== "mercadolibre" || !spec) continue;
    const bucket = bySpec.get(spec) ?? [];
    bucket.push(toUsd(listing, usdUyu));
    bySpec.set(spec, bucket);
  }
  const medians = new Map<string, number>();
  for (const [spec, prices] of bySpec) {
    if (prices.length < MIN_REFERENCE) continue;
    medians.set(spec, percentile([...prices].sort((a, b) => a - b), 0.5));
  }
  return medians;
}

/** Only dollars make sense: absurd in pesos, ordinary in dollars, against the category median. */
export function onlyDollarsFit(amount: number, referenceUsd: number | null, usdUyu: number): boolean {
  if (!referenceUsd || referenceUsd < MIN_REFERENCE_USD || !(usdUyu > 0)) return false;
  if (amount > MAX_DOLLAR_AMOUNT) return false;
  const absurdInPesos = amount / usdUyu < referenceUsd * PESOS_ABSURD;
  const ordinaryInDollars =
    amount >= referenceUsd * DOLLARS_ORDINARY.low && amount <= referenceUsd * DOLLARS_ORDINARY.high;
  return absurdInPesos && ordinaryInDollars;
}

export function applyFacebookCurrency(listings: readonly RetailListing[], usdUyu: number): FbCurrencyResult {
  const reference = mlMedianUsdBySpec(listings, usdUyu);
  const out: RetailListing[] = [];
  let said = 0;
  let inferred = 0;
  for (const listing of listings) {
    if (listing.source !== "facebook" || listing.currency !== "UYU") {
      out.push(listing);
      continue;
    }
    if (listing.price < 20_000 && textSaysUsd(listing.title, listing.price)) {
      said += 1;
      out.push({ ...listing, currency: "USD" });
      continue;
    }
    const spec = listing.attributes.CATEGORY_SPEC;
    if (onlyDollarsFit(listing.price, (spec && reference.get(spec)) || null, usdUyu)) {
      inferred += 1;
      out.push({ ...listing, currency: "USD", attributes: { ...listing.attributes, [CURRENCY_INFERRED]: "1" } });
      continue;
    }
    out.push(listing);
  }
  return { listings: out, said, inferred };
}
