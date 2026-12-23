// The used side of an item, completed with the adverts other runs of the same day and a half read.
//
// `saveEquiparCatalog` replaces each item whole, and the used market is almost all Marketplace: the
// daily run reads its whole search plan, the hourly one 13 searches of it, a different slice each
// hour. So 23 hours a day most items had fewer used adverts than a band needs (five). Measured on
// 2026-12-23: 4 of the 72 items published a used band in one hour and 17 in another, the savings
// and the baskets that prefer used moved with it, and the median used scooter went from $ 20.000 to
// $ 12.500 because that hour had seen seven of them.
//
// Every advert is already stored in the directory with the day it was really read, so the catalogue
// takes from there what this run did not see. Only the used side: the new one feeds products too,
// which need the catalogue id the directory does not keep, and it has its own snapshot
// (storeSnapshot.ts). The result is for the bands alone: it never goes back to the directory, to
// pricewatch or to the guard against a thin run, which must see only what this run read.
import type { Model } from "mongoose";
import type { RetailListing } from "../retail/types";
import type { EquiparListingRow } from "./listings";
import { STORE_SNAPSHOT_MAX_AGE_MS } from "./storeSnapshot";

/** Same window as the store snapshot: it covers one missed daily run and no more. */
export const USED_MARKET_MAX_AGE_MS = STORE_SNAPSHOT_MAX_AGE_MS;

export type StoredUsedRow = Pick<
  EquiparListingRow,
  | "listingId"
  | "category"
  | "source"
  | "sellerKey"
  | "sellerName"
  | "channel"
  | "title"
  | "url"
  | "price"
  | "currency"
  | "observedAt"
> & { image?: string | null; location?: string | null };

/** A stored advert as the harvest would hand it: tagged with its category, so it is not classified again. */
const asListing = (row: StoredUsedRow): RetailListing => ({
  listingId: row.listingId,
  source: row.source,
  sellerKey: row.sellerKey,
  sellerName: row.sellerName,
  channel: row.channel as RetailListing["channel"],
  title: row.title,
  url: row.url,
  price: row.price,
  currency: row.currency,
  condition: "used",
  available: true,
  image: row.image ?? null,
  brand: "",
  model: "",
  catalogId: null,
  attributes: { CATEGORY_SPEC: row.category },
  rating: null,
  ratingCount: 0,
  location: row.location ?? null,
  freeShipping: null,
  officialStore: false,
  observedAt: row.observedAt,
});

/**
 * The listings the bands are built from, plus the stored used adverts this run did not read.
 *
 * `read` is everything the run harvested, not only what passed: an advert it saw and dropped (sold,
 * a wrong unit, deduced dollars) must not come back from the directory.
 */
export function completeUsedMarket(
  forBands: readonly RetailListing[],
  read: readonly Pick<RetailListing, "listingId">[],
  stored: readonly StoredUsedRow[],
  nowMs: number
): RetailListing[] {
  const seen = new Set([...forBands, ...read].map((listing) => listing.listingId));
  const missing = stored.filter(
    (row) => !seen.has(row.listingId) && nowMs - Date.parse(row.observedAt) <= USED_MARKET_MAX_AGE_MS
  );
  return [...forBands, ...missing.map(asListing)];
}

/**
 * The used adverts still published that were read inside the window. Not the sold, reserved or paused
 * ones (classes/fbphotos/unavailable.ts), nor those whose dollars were deduced, which never count
 * toward a band. Doubtful prices do come: the band's own screen judges them with the rest.
 */
export async function loadStoredUsed(model: Model<any>, nowMs: number): Promise<StoredUsedRow[]> {
  const since = new Date(nowMs - USED_MARKET_MAX_AGE_MS).toISOString().slice(0, 10);
  return (await model
    .find({ lastSeen: { $gte: since }, condition: "used", unavailable: null, currencyInferred: { $ne: true } })
    .select({
      _id: 0,
      listingId: 1,
      category: 1,
      source: 1,
      sellerKey: 1,
      sellerName: 1,
      channel: 1,
      title: 1,
      url: 1,
      image: 1,
      price: 1,
      currency: 1,
      location: 1,
      observedAt: 1,
    })
    .lean()) as unknown as StoredUsedRow[];
}

/** The two jobs' step: a directory that cannot be read leaves the bands on what this run saw. */
export async function withStoredUsed(
  tag: string,
  load: (nowMs: number) => Promise<StoredUsedRow[]>,
  forBands: readonly RetailListing[],
  read: readonly Pick<RetailListing, "listingId">[]
): Promise<readonly RetailListing[]> {
  const nowMs = Date.now();
  try {
    const listings = completeUsedMarket(forBands, read, await load(nowMs), nowMs);
    console.log(`[${tag}] usados de otras corridas sumados a las bandas: ${listings.length - forBands.length}`);
    return listings;
  } catch (error) {
    console.error(`[${tag}] no se pudieron leer los usados guardados; las bandas salen sólo de esta corrida`, error);
    return forBands;
  }
}
