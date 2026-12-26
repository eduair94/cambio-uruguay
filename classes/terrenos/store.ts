import { createHash } from "crypto";
import { appConnection } from "../appdb";
import { rentalOpportunityListings } from "../propertyopportunities/rentalAdapter";
import { loadRentalMarket } from "../propertyopportunities/store";
import { SALE_CATALOG_COLLECTION } from "../propertysales/store";
import type { PublicSaleListing } from "../propertysales/types";
import { buildYieldModel, type YieldModel } from "../propertyyield/estimate";
import { loadSeasonalListings } from "../propertyyield/store";
import type { LandCatalog, LandCatalogMeta } from "./catalog";
import type { LandStored } from "./project";
import type { LandHarvest, LandReading, LandSoil, LandSource } from "./types";

/** PRIVATE: every advert as its portal published it, with its prices. No API reads it. */
export const LAND_LISTINGS = "landlistings";
/** PRIVATE: official land category and flood area, by point. */
export const LAND_SOILS = "landsoils";
/** PUBLIC: the directory, one document per advert, and its meta. */
export const LAND_CATALOG = "landcatalog";
export const LAND_METAS = "landmetas";

/** Complete reads in a row an advert has to be missing from before it counts as gone. */
const MISSES = 2;
const KEEP_DAYS = 400;
/** A withdrawn advert that comes back within these days keeps its first day and its prices. */
const RETURN_DAYS = 60;
const DAY = 86_400_000;

export interface LandDoc extends LandStored {
  id: string;
  source: LandSource;
  lastSeen: string;
  missed: number;
  retiredAt: string | null;
  hash: string;
}

export interface LandSourceState {
  key: LandSource;
  readAt: string;
  /** Last read of the whole list. */
  fullAt: string | null;
  observed: number;
  complete: boolean;
  note: string;
}

const hashOf = (value: unknown): string => createHash("sha1").update(JSON.stringify(value)).digest("base64").slice(0, 16);

/** What the advert says, without the clock: an advert read again and unchanged is not written again. */
function readingHash({ lastSeen, detailReadAt, advertiser, ...rest }: LandReading): string {
  return hashOf([rest, Boolean(detailReadAt), advertiser.sellerType, advertiser.agency?.key ?? null, advertiser.ownerDirect?.declared ?? null,
    advertiser.publicContact?.channels.map(channel => channel.value) ?? null]);
}

/** An advert seen again gives the same declaration on the day it was seen. */
function seenAgain(listing: LandReading, readAt: string): LandReading {
  const { agency, ownerDirect } = listing.advertiser;
  if (listing.source !== "infocasas") return { ...listing, lastSeen: readAt };
  return { ...listing, lastSeen: readAt, advertiser: {
    ...listing.advertiser, ...(agency ? { agency: { ...agency, observedAt: readAt } } : {}), ...(ownerDirect ? { ownerDirect: { ...ownerDirect, observedAt: readAt } } : {}),
  } };
}

export interface LandMerge {
  docs: Map<string, LandDoc>;
  /** New or changed adverts: the whole document is written. */
  changed: LandDoc[];
  /** Read again and equal: only their date moves. */
  same: string[];
  missed: string[];
  retired: string[];
}

/** Applies one harvest to what is stored. Pure, so a dry run decides exactly what a real one would. */
export function mergeHarvest(stored: ReadonlyMap<string, LandDoc>, harvest: LandHarvest): LandMerge {
  const docs = new Map(stored), changed: LandDoc[] = [], same: string[] = [], missed: string[] = [], retired: string[] = [];
  const day = harvest.readAt.slice(0, 10), seen = new Set<string>();
  for (const listing of harvest.listings) {
    seen.add(listing.id);
    const before = stored.get(listing.id), hash = readingHash(listing), last = before?.prices.at(-1);
    const prices = last && last.amount === listing.amount && last.currency === listing.currency ? before!.prices
      : [...(before?.prices ?? []), { day, amount: listing.amount, currency: listing.currency }].slice(-40);
    const doc: LandDoc = {
      id: listing.id, source: listing.source, listing: { ...listing, lastSeen: harvest.readAt }, firstSeen: before?.firstSeen ?? harvest.readAt,
      lastSeen: harvest.readAt, prices, missed: 0, retiredAt: null, hash,
    };
    docs.set(doc.id, doc);
    if (before && before.hash === hash && !before.missed && !before.retiredAt) same.push(doc.id); else changed.push(doc);
  }
  for (const id of harvest.withdrawn) {
    const doc = stored.get(id);
    if (doc && !doc.retiredAt) { docs.set(id, { ...doc, retiredAt: harvest.readAt }); retired.push(id); }
  }
  if (harvest.complete) {
    for (const doc of stored.values()) {
      if (doc.source !== harvest.source || doc.retiredAt || seen.has(doc.id) || harvest.withdrawn.includes(doc.id)) continue;
      const count = doc.missed + 1;
      docs.set(doc.id, { ...doc, missed: count, retiredAt: count >= MISSES ? harvest.readAt : null });
      (count >= MISSES ? retired : missed).push(doc.id);
    }
  }
  return { docs, changed, same, missed, retired };
}

/** A read that brought far less than the last one says nothing about the market: it is not stored. */
export function harvestRefusal(harvest: LandHarvest, previous: LandSourceState | null): string | null {
  if (!harvest.listings.length) return `${harvest.source}: no se leyó ningún aviso`;
  if (harvest.mode === "full" && previous && previous.observed > 100 && harvest.listings.length < previous.observed * 0.5) return `${harvest.source}: ${harvest.listings.length} avisos contra ${previous.observed} de la lectura anterior`;
  if (harvest.failedPages >= 3 && harvest.failedPages > harvest.pagesRequested * 0.3) return `${harvest.source}: ${harvest.failedPages} de ${harvest.pagesRequested} páginas sin respuesta`;
  return null;
}

export function sourceState(harvest: LandHarvest, previous: LandSourceState | null, observed: number): LandSourceState {
  const whole = harvest.mode === "full" && harvest.failedPages <= harvest.pagesRequested * 0.05 && harvest.note !== "sin tiempo";
  return {
    key: harvest.source, readAt: harvest.readAt, fullAt: whole ? harvest.readAt : previous?.fullAt ?? null,
    observed: harvest.mode === "full" ? harvest.listings.length : previous?.observed ?? observed,
    complete: harvest.mode === "full" ? harvest.complete : previous?.complete ?? false, note: harvest.note,
  };
}

const collection = (name: string) => appConnection().collection(name);
const chunks = <T>(list: readonly T[], size: number): T[][] => Array.from({ length: Math.ceil(list.length / size) }, (_, index) => list.slice(index * size, (index + 1) * size));

export async function loadLandDocs(): Promise<Map<string, LandDoc>> {
  const since = new Date(Date.now() - RETURN_DAYS * DAY).toISOString();
  const rows = await collection(LAND_LISTINGS).find({ lastSeen: { $gte: since } }, { projection: { _id: 0 }, maxTimeMS: 60_000 }).toArray() as unknown as LandDoc[];
  return new Map(rows.map(doc => [doc.id, { ...doc, listing: seenAgain(doc.listing, doc.lastSeen) }]));
}

export async function saveLandMerge(merge: LandMerge, readAt: string): Promise<void> {
  const listings = collection(LAND_LISTINGS);
  await listings.createIndex({ id: 1 }, { unique: true });
  await listings.createIndex({ lastSeen: 1 });
  for (const part of chunks(merge.changed, 300)) {
    await listings.bulkWrite(part.map(doc => ({ replaceOne: { filter: { id: doc.id }, replacement: doc, upsert: true } })), { ordered: false });
  }
  for (const part of chunks(merge.same, 2_000)) await listings.updateMany({ id: { $in: part } }, { $set: { lastSeen: readAt } });
  if (merge.missed.length) await listings.updateMany({ id: { $in: merge.missed } }, { $inc: { missed: 1 } });
  if (merge.retired.length) await listings.updateMany({ id: { $in: merge.retired } }, { $set: { retiredAt: readAt } });
  await listings.deleteMany({ lastSeen: { $lt: new Date(Date.parse(readAt) - KEEP_DAYS * DAY).toISOString() } });
}

export async function loadLandStates(): Promise<Map<LandSource, LandSourceState>> {
  const doc = await collection(LAND_METAS).findOne({ key: "sources" }, { projection: { _id: 0 } }) as unknown as { sources: LandSourceState[] } | null;
  return new Map((doc?.sources ?? []).map(state => [state.key, state]));
}
export async function saveLandStates(states: ReadonlyMap<LandSource, LandSourceState>): Promise<void> {
  await collection(LAND_METAS).createIndex({ key: 1 }, { unique: true });
  await collection(LAND_METAS).replaceOne({ key: "sources" }, { key: "sources", sources: [...states.values()] }, { upsert: true });
}

export async function loadLandSoils(since: string): Promise<Map<string, LandSoil>> {
  const rows = await collection(LAND_SOILS).find({ readAt: { $gte: since } }, { projection: { _id: 0 }, maxTimeMS: 30_000 }).toArray() as unknown as Array<LandSoil & { key: string }>;
  return new Map(rows.map(({ key, ...soil }) => [key, soil]));
}
export async function saveLandSoil(key: string, soil: LandSoil): Promise<void> {
  await collection(LAND_SOILS).replaceOne({ key }, { key, ...soil }, { upsert: true });
}

/** What the finished homes of each neighbourhood sell and rent for: the same model the sales directory publishes. */
export async function loadHomeMarket(now: string, usdUyu: number): Promise<YieldModel> {
  const [rentals, seasonal, sales] = await Promise.all([
    loadRentalMarket(), loadSeasonalListings(now),
    collection(SALE_CATALOG_COLLECTION).find({ propertyType: "casa" }, {
      projection: { _id: 0, department: 1, locality: 1, neighborhood: 1, propertyType: 1, bedrooms: 1, price: 1, areas: 1, conditions: 1 }, maxTimeMS: 30_000,
    }).toArray() as unknown as Promise<PublicSaleListing[]>,
  ]);
  if (!rentals.rows.length || !sales.length) throw new Error("No homes to compare with");
  return buildYieldModel({ rentals: rentalOpportunityListings(rentals.rows), seasonal, sales, now, usdUyu });
}

/** `sourceReadAt`: the older of the two portals' last reads, which is what the freshness watch looks at. */
export type PublicLandMeta = LandCatalogMeta & { sources: LandSourceState[]; sourceReadAt: string };
export const publicMeta = (meta: LandCatalogMeta, states: ReadonlyMap<LandSource, LandSourceState>): PublicLandMeta => {
  const sources = [...states.values()];
  return { ...meta, sources, sourceReadAt: sources.map(state => state.readAt).sort()[0] ?? meta.generatedAt };
};

export function catalogRefusal(next: LandCatalogMeta, previous: Pick<LandCatalogMeta, "total" | "generatedAt"> | null): string | null {
  if (!next.total) return "El directorio quedó vacío";
  if (previous && previous.total > 200 && next.total < previous.total * 0.5) return `El directorio cayó de ${previous.total} a ${next.total} avisos`;
  return previous && previous.generatedAt > next.generatedAt ? "Ya hay un directorio más nuevo" : null;
}

/** Writes only what changed since the last publication; returns how much that was. */
export async function publishLandCatalog(catalog: LandCatalog, states: ReadonlyMap<LandSource, LandSourceState>): Promise<{ written: number; moved: number; removed: number }> {
  const rows = collection(LAND_CATALOG), metas = collection(LAND_METAS);
  const previous = await metas.findOne({ key: "uy-land" }, { projection: { _id: 0, total: 1, generatedAt: 1 } }) as unknown as LandCatalogMeta | null;
  const refusal = catalogRefusal(catalog.meta, previous);
  if (refusal) throw new Error(`${refusal}: se conserva el anterior`);
  await rows.createIndex({ key: 1 }, { unique: true });
  await rows.createIndex({ rank: -1, key: 1 });
  await rows.createIndex({ zones: 1, rank: -1 });
  await rows.createIndex({ department: 1, kind: 1, rank: -1 });
  await rows.createIndex({ lastSeen: 1 });
  const stored = new Map((await rows.find({}, { projection: { _id: 0, key: 1, hash: 1 }, maxTimeMS: 30_000 }).toArray()).map(row => [row.key as string, row.hash as string]));
  const changed: Array<Record<string, unknown> & { key: string }> = [], moved = new Map<string, string[]>();
  for (const row of catalog.rows) {
    const { lastSeen, ownerDirect, agency, publicContact, ...content } = row;
    const hash = hashOf([content, ownerDirect?.declared ?? null, agency?.key ?? null, publicContact?.channels.map(channel => channel.value) ?? null]);
    if (stored.get(row.key) === hash) moved.set(lastSeen, [...(moved.get(lastSeen) ?? []), row.key]);
    else changed.push({ ...row, hash });
    stored.delete(row.key);
  }
  for (const part of chunks(changed, 300)) await rows.bulkWrite(part.map(row => ({ replaceOne: { filter: { key: row.key }, replacement: row, upsert: true } })), { ordered: false });
  for (const [lastSeen, keys] of moved) for (const part of chunks(keys, 2_000)) await rows.updateMany({ key: { $in: part } }, { $set: { lastSeen } });
  // Only after the new rows are in: whatever is left was not in this directory.
  const gone = [...stored.keys()];
  for (const part of chunks(gone, 2_000)) await rows.deleteMany({ key: { $in: part } });
  await metas.createIndex({ key: 1 }, { unique: true });
  await metas.replaceOne({ key: "uy-land" }, publicMeta(catalog.meta, states), { upsert: true });
  return { written: changed.length, moved: catalog.rows.length - changed.length, removed: gone.length };
}
