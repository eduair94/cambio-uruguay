// The currency of a Marketplace card, for the directories that read Marketplace through this
// reader (equipar, monopatines, bicicletas).
//
// Facebook writes every price as UYU unless the seller picks otherwise, and most sellers of an
// e-bike or a fridge price it in dollars anyway. Measured 2026-12-05 on /bicicletas-electricas-uruguay:
// the fifteen "cheapest" bikes were all Marketplace cards at "$ 150" to "$ 700" — "Bicicleta
// eléctrica trinx. Dólares 150", "Bicicleta Eléctrica Star Fat Bike 20\" Precio en Dólares" at
// "$ 650" — and the used band could not catch them, because in a category where nearly every used
// listing comes from Marketplace, those misread prices ARE the distribution.
//
// The rule is the one computadoras already uses (classes/facebook/currency.ts), read against what
// MercadoLibre says the SAME category costs:
//   - the title SAYS dollars for that amount → the card is in dollars. A fact of the listing.
//   - it does not, but the price only makes sense in dollars → the card is dropped from the run.
//     A deduced currency is never published here: the directory has no place to say "we guessed",
//     and a guessed price is exactly the one that would lead "the cheapest". Precision over recall.
// Everything else stays as Facebook declared it, and the bands judge it as before.
import { readCurrency } from "../facebook/currency";
import { percentile } from "../precios/plausibility";
import type { RetailListing } from "./types";

/** Below this many MercadoLibre listings a category median is noise: nothing is deduced from it. */
const MIN_REFERENCE = 5;

export interface FbCurrencyResult {
  listings: RetailListing[];
  /** Cards whose title said dollars: now in USD. */
  converted: number;
  /** Cards whose price only made sense in dollars, with nothing written to say so: left out. */
  dropped: number;
  /**
   * Their ids. A row an earlier run stored with the misread price would stay served for the
   * directory's freshness window; the save marks these `suspect` (stored, never served) at once.
   */
  droppedIds: string[];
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

export function applyFacebookCurrency(listings: readonly RetailListing[], usdUyu: number): FbCurrencyResult {
  const reference = mlMedianUsdBySpec(listings, usdUyu);
  const out: RetailListing[] = [];
  let converted = 0;
  const droppedIds: string[] = [];
  for (const listing of listings) {
    if (listing.source !== "facebook" || listing.currency !== "UYU") {
      out.push(listing);
      continue;
    }
    const spec = listing.attributes.CATEGORY_SPEC;
    const read = readCurrency({
      amount: listing.price,
      currency: listing.currency,
      text: listing.title,
      referenceUsd: (spec && reference.get(spec)) || null,
      usdUyu,
    });
    if (read.currency === "UYU") out.push(listing);
    else if (read.inferred) droppedIds.push(listing.listingId);
    else {
      converted += 1;
      out.push({ ...listing, currency: "USD" });
    }
  }
  return { listings: out, converted, dropped: droppedIds.length, droppedIds };
}
