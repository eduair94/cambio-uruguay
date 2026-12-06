import { appConnection } from "../appdb";
import { YIELD_POLICY } from "./estimate";
import type { SeasonalHarvestResult } from "./seasonalSource";
import type { PropertyYieldSnapshot, SeasonalRentalListing } from "./types";

/** PRIVATE: own temporary-rental adverts. No API reads this collection. */
export const SEASONAL_COLLECTION = "seasonalrentallistings";
export const SEASONAL_META_COLLECTION = "seasonalrentalmetas";
/** PUBLIC through /api/property-yield, one document. */
export const YIELD_SNAPSHOT_COLLECTION = "propertyyieldsnapshots";

export interface SeasonalReadMeta {
  key: "infocasas";
  readAt: string;
  observed: number;
  pagesRead: number;
  failedPages: number;
  capped: boolean;
}

/** A thin or failed read never refreshes the meta, so the previous summer keeps its own date. */
export function seasonalHarvestRefusal(harvest: SeasonalHarvestResult, previous: SeasonalReadMeta | null): string | null {
  if (!harvest.ok || !harvest.listings.length) return "Seasonal harvest returned no priced advert";
  if (harvest.coverage.failedPages >= 5 && harvest.coverage.failedPages > harvest.coverage.pagesRequested * 0.2) return "Seasonal pages failed above the accepted rate";
  if (previous && previous.observed > 200 && harvest.listings.length < previous.observed * 0.4) return "Seasonal coverage collapsed";
  if (previous && previous.readAt > harvest.readAt) return "Refusing an older seasonal capture";
  return null;
}

export async function loadSeasonalReadMeta(): Promise<SeasonalReadMeta | null> {
  return await appConnection().collection(SEASONAL_META_COLLECTION)
    .findOne({ key: "infocasas" }, { projection: { _id: 0 } }) as unknown as SeasonalReadMeta | null;
}

export async function saveSeasonalHarvest(harvest: SeasonalHarvestResult): Promise<void> {
  const previous = await loadSeasonalReadMeta();
  const refusal = seasonalHarvestRefusal(harvest, previous);
  if (refusal) throw new Error(`${refusal}; keeping the previous seasonal readings`);
  const collection = appConnection().collection(SEASONAL_COLLECTION);
  await collection.createIndex({ id: 1 }, { unique: true });
  await collection.createIndex({ lastSeen: -1 });
  for (let offset = 0; offset < harvest.listings.length; offset += 300) {
    await collection.bulkWrite(harvest.listings.slice(offset, offset + 300).map(listing => ({
      replaceOne: { filter: { id: listing.id }, replacement: listing, upsert: true },
    })), { ordered: true });
  }
  // History beyond a year describes summers that already happened twice.
  await collection.deleteMany({ lastSeen: { $lt: new Date(Date.parse(harvest.readAt) - 365 * 86_400_000).toISOString() } });
  const meta: SeasonalReadMeta = { key: "infocasas", readAt: harvest.readAt, observed: harvest.listings.length,
    pagesRead: harvest.coverage.pagesRead, failedPages: harvest.coverage.failedPages, capped: harvest.coverage.capped };
  await appConnection().collection(SEASONAL_META_COLLECTION).replaceOne({ key: "infocasas" }, meta, { upsert: true });
}

export async function loadSeasonalListings(now: string): Promise<SeasonalRentalListing[]> {
  const since = new Date(Date.parse(now) - YIELD_POLICY.seasonalFreshDays * 86_400_000).toISOString();
  return await appConnection().collection(SEASONAL_COLLECTION)
    .find({ lastSeen: { $gte: since } }, { projection: { _id: 0 }, maxTimeMS: 30_000 }).toArray() as unknown as SeasonalRentalListing[];
}

export function yieldSnapshotRefusal(next: PropertyYieldSnapshot, previous: PropertyYieldSnapshot | null): string | null {
  if (!Number.isFinite(Date.parse(next.generatedAt))) return "Invalid yield snapshot date";
  if (previous && next.generatedAt < previous.generatedAt) return "Newer yield snapshot already exists";
  if (previous && previous.annualZones.length > 20 && next.annualZones.length < previous.annualZones.length * 0.4) return "Yield zones collapsed";
  if (Buffer.byteLength(JSON.stringify(next), "utf8") > 4 * 1024 * 1024) return "Yield snapshot exceeds the storage budget";
  return null;
}

export async function saveYieldSnapshot(snapshot: PropertyYieldSnapshot): Promise<void> {
  const collection = appConnection().collection(YIELD_SNAPSHOT_COLLECTION);
  const previous = await collection.findOne({ key: "uy" }, { projection: { _id: 0 } }) as unknown as PropertyYieldSnapshot | null;
  const refusal = yieldSnapshotRefusal(snapshot, previous);
  if (refusal) throw new Error(`${refusal}; keeping the previous yield snapshot`);
  await collection.createIndex({ key: 1 }, { unique: true });
  await collection.replaceOne({ key: "uy" }, snapshot, { upsert: true });
}
