// Price bands, and the two rules that keep them honest.
//
// 1. New and used are NEVER pooled. They are different markets with different guarantees: a used
//    fridge at a quarter of retail is a real option, and averaging it into "what a fridge costs"
//    produces a number that describes neither market.
//
// 2. A saving is only published when BOTH sides cleared the sample floor. "38% cheaper used",
//    computed from three Marketplace posts, is a number we invented — and it would be the headline.
import { articleBand, percentile, priceVerdict, type PrecioBand } from "../precios/plausibility";
import { isPlaceholderPrice } from "../pricehistory/placeholder";
import type { EquiparBand, EquiparOffer } from "./types";

/** Below this, a band describes noise. Same floor the supermarket index uses. */
export const MIN_BAND_SAMPLE = 8;

/**
 * The used market is genuinely thinner than retail — one Marketplace search answers where sixteen
 * storefronts do — so its floor is lower. Five posts is still a signal; two is a coincidence.
 */
export const MIN_USED_BAND_SAMPLE = 5;

export function bandOf(
  pricesUyu: readonly number[],
  minSample: number = MIN_BAND_SAMPLE
): EquiparBand | null {
  const sorted = pricesUyu.filter((price) => Number.isFinite(price) && price > 0).sort((a, b) => a - b);
  if (sorted.length < minSample) return null;
  return {
    p25: Math.round(percentile(sorted, 0.25)),
    median: Math.round(percentile(sorted, 0.5)),
    p75: Math.round(percentile(sorted, 0.75)),
    min: Math.round(sorted[0]!),
    n: sorted.length,
  };
}

export interface ScreenedOffers {
  kept: EquiparOffer[];
  /**
   * Rows under p10/2 of their own category. They are NOT deleted — we do not know that a price is
   * impossible, only that it is far enough from its own distribution to be worth doubting — but
   * they never lead a "cheapest" ranking. This is the same verdict the supermarket index uses, and
   * it exists because the $18,50 row that survives a crude band is exactly the row that wins.
   *
   * A Marketplace row is flagged here even when it falls under p10/3: a person typed "$ 1" on a real
   * advert, so it is an advert without a price and not a bad reading.
   */
  suspect: EquiparOffer[];
  /** Why each offer of `suspect` is there. */
  flags: ReadonlyMap<EquiparOffer, PriceFlag>;
}

/**
 * Under one twentieth of its own median a price is not a price, however many rows say it. Measured
 * on 2026-12-07 over the published directories: ~100 Facebook rows sat there and none was flagged —
 * "$ 1" is Marketplace's "ask me" (46 used sommiers, sheets, dishes), "$ 20" a scooter or a futón
 * written in thousands, "$ 14" a 55-inch smart TV. They come in clusters, so they drag p10 down with
 * them and the p10 lines below cannot catch them; the median needs half the bucket to move.
 */
export const PLACEHOLDER_PRICE_RATIO = 20;

/** Pesos. Nothing in these directories costs this, whatever its band says or when it has none. */
export const SYMBOLIC_PRICE_MAX_UYU = 10;

/**
 * Why a low price is kept out of the lists, and what the page says about it.
 *
 * `simbolico`: the seller did not write a price ("$ 1", "$ 11", "$ 111.111", a fridge at "$ 12").
 * `bajo`: a price, but far under what its own item asks (p10/2).
 */
export type PriceFlag = "simbolico" | "bajo";

export type FlaggableOffer = Pick<EquiparOffer, "price" | "currency" | "priceUyu" | "source">;

/**
 * The amounts a person types to fill the field. Marketplace only: a shop's shelf really has a knife
 * at $ 32 and a blanket at $ 1.111 (measured 2026-12-23), and none of the 163 false prices served
 * that day came from one.
 */
function isTypedFiller(offer: FlaggableOffer): boolean {
  if (offer.source !== "facebook") return false;
  if (offer.priceUyu <= SYMBOLIC_PRICE_MAX_UYU || isPlaceholderPrice(offer.price)) return true;
  return offer.currency === "UYU" && (offer.price === 11 || offer.price === 111);
}

/** The flag of one price against the band of its own item and condition, or null when it reads as a price. */
export function lowPriceFlag(offer: FlaggableOffer, band: Pick<PrecioBand, "p50" | "suspectBelow"> | null): PriceFlag | null {
  if (!Number.isFinite(offer.priceUyu) || offer.priceUyu <= 0) return null;
  if (isTypedFiller(offer)) return "simbolico";
  if (!band) return null;
  if (offer.priceUyu < band.p50 / PLACEHOLDER_PRICE_RATIO) return offer.source === "facebook" ? "simbolico" : "bajo";
  return offer.priceUyu < band.suspectBelow ? "bajo" : null;
}

/**
 * Drops the impossible and flags the doubtful, using the distribution of the item ITSELF.
 *
 * A fixed multiplier cannot work here: the real spread of a sartén is not the spread of a heladera,
 * and one factor either erases the cheap category or lets anything through in the expensive one.
 */
export function screen(offers: readonly EquiparOffer[]): ScreenedOffers {
  const band = articleBand(offers.map((offer) => offer.priceUyu));
  const kept: EquiparOffer[] = [];
  const suspect: EquiparOffer[] = [];
  const flags = new Map<EquiparOffer, PriceFlag>();
  for (const offer of offers) {
    const flag = lowPriceFlag(offer, band);
    if (offer.source !== "facebook" || !flag) {
      if (priceVerdict(offer.priceUyu, band) === "reject") continue;
      if (!flag) {
        kept.push(offer);
        continue;
      }
    }
    suspect.push(offer);
    flags.set(offer, flag);
  }
  return { kept, suspect, flags };
}

/**
 * How much cheaper the used market is, against the NEW median. Null unless both sides have enough
 * observations to mean anything — the page then says so rather than showing a percentage.
 */
export function savingPct(newBand: EquiparBand | null, usedBand: EquiparBand | null): number | null {
  // Both bands existing already means new >= 8 and used >= 5 observations; there is no third floor
  // to apply here, and adding one would only hide comparisons that are already honest.
  if (!newBand || !usedBand) return null;
  if (usedBand.median >= newBand.median) return null;
  return Math.round(((newBand.median - usedBand.median) / newBand.median) * 100);
}
