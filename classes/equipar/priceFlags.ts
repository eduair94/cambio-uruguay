// Which stored adverts carry a price nobody should read as a price, decided over the WHOLE directory.
//
// `buildEquiparListings` screens each advert against the adverts of its own run. The daily run reads
// everything; the hourly one reads 13 Marketplace searches, so most items reach it with fewer than the
// eight adverts a band needs, and without a band every price is "ok". Two things followed, measured on
// 2026-12-23 in /equipar-casa-uruguay/productos (sorted by "menor precio", so they opened the page):
//
//   * the hourly run rewrote `suspect: false` over the mark the daily one had put, and
//   * an advert the daily run rejected was not rewritten at all, so its old unmarked row stayed listed.
//
// 24 of the first 24 rows were "$ 1" to "$ 15". Here the band is built from the run's rows plus the
// stored ones the run did not see, and both get their mark from it, so one run cannot undo another.
import type { Model } from "mongoose";
import { articleBand, type PrecioBand } from "../precios/plausibility";
import { lowPriceFlag, type FlaggableOffer, type PriceFlag } from "./bands";
import type { EquiparListingRow } from "./listings";

/** The app stops serving a row after this many days (EQUIPAR_PRODUCTOS_STALE_DAYS); the market is what it serves. */
export const DIRECTORY_FRESH_DAYS = 4;

export interface StoredPrice extends FlaggableOffer {
  listingId: string;
  category: string;
  variant: string;
  condition: "new" | "used";
  currencyInferred?: boolean;
  suspect?: boolean;
  priceFlag?: PriceFlag | null;
}

export interface PriceFlagChange {
  listingId: string;
  priceFlag: PriceFlag | null;
}

const itemOf = (row: Pick<StoredPrice, "category" | "variant" | "condition">): string =>
  `${row.category}|${row.variant}|${row.condition}`;
const categoryOf = (row: Pick<StoredPrice, "category" | "condition">): string => `${row.category}|${row.condition}`;

/** One band per group. A deduced currency never counts toward it (classes/retail/fbCurrency.ts). */
function bandsBy(rows: readonly StoredPrice[], groupOf: (row: StoredPrice) => string): Map<string, PrecioBand | null> {
  const prices = new Map<string, number[]>();
  for (const row of rows) {
    if (row.currencyInferred) continue;
    const list = prices.get(groupOf(row));
    if (list) list.push(row.priceUyu);
    else prices.set(groupOf(row), [row.priceUyu]);
  }
  return new Map([...prices].map(([group, list]) => [group, articleBand(list)]));
}

/**
 * The flag of any row against its own item and condition. An item too rare to have a band (a large
 * used microwave) falls back to its whole category, and only for the twentieth of the median: the
 * sizes of a category differ several times over, never twenty.
 */
function flagger(rows: readonly StoredPrice[]): (row: StoredPrice) => PriceFlag | null {
  const items = bandsBy(rows, itemOf);
  const categories = bandsBy(rows, categoryOf);
  return (row) => {
    const own = items.get(itemOf(row));
    if (own) return lowPriceFlag(row, own);
    const category = categories.get(categoryOf(row));
    return lowPriceFlag(row, category ? { p50: category.p50, suspectBelow: 0 } : null);
  };
}

/**
 * The run's rows with their final mark, and the stored rows the run did not write whose mark is no
 * longer the right one (only those: the rest is not rewritten).
 */
export function settlePriceFlags<T extends EquiparListingRow>(
  rows: readonly T[],
  stored: readonly StoredPrice[]
): { rows: T[]; changes: PriceFlagChange[] } {
  const written = new Set(rows.map((row) => row.listingId));
  const unseen = stored.filter((row) => !written.has(row.listingId));
  const flagOf = flagger([...rows, ...unseen]);

  const changes: PriceFlagChange[] = [];
  for (const row of unseen) {
    const priceFlag = flagOf(row);
    if (Boolean(row.suspect) !== Boolean(priceFlag) || (row.priceFlag ?? null) !== priceFlag)
      changes.push({ listingId: row.listingId, priceFlag });
  }
  return {
    rows: rows.map((row) => {
      const priceFlag = flagOf(row);
      return { ...row, suspect: Boolean(priceFlag), priceFlag };
    }),
    changes,
  };
}

const BATCH = 500;

/**
 * Reads the stored market, corrects the marks of what the run did not see and returns the run's rows
 * ready to save. Runs BEFORE the save, so no reader finds a "$ 1" advert unmarked in between.
 */
export async function settleStoredPriceFlags<T extends EquiparListingRow>(
  model: Model<any>,
  rows: readonly T[],
  today: string
): Promise<{ rows: T[]; changed: number }> {
  const since = new Date(Date.parse(`${today}T12:00:00Z`) - DIRECTORY_FRESH_DAYS * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const stored = (await model
    .find({ lastSeen: { $gte: since }, unavailable: null })
    .select({
      _id: 0,
      listingId: 1,
      category: 1,
      variant: 1,
      condition: 1,
      source: 1,
      price: 1,
      currency: 1,
      priceUyu: 1,
      currencyInferred: 1,
      suspect: 1,
      priceFlag: 1,
    })
    .lean()) as unknown as StoredPrice[];
  const settled = settlePriceFlags(rows, stored);
  for (let at = 0; at < settled.changes.length; at += BATCH) {
    await model.bulkWrite(
      settled.changes.slice(at, at + BATCH).map(({ listingId, priceFlag }) => ({
        updateOne: { filter: { listingId }, update: { $set: { suspect: Boolean(priceFlag), priceFlag } } },
      })),
      { ordered: false }
    );
  }
  return { rows: settled.rows, changed: settled.changes.length };
}
