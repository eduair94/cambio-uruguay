// Which directories publish Facebook Marketplace items, and where each keeps the item id.
//
// Measured 2026-12-07 (Facebook rows published): equipar 13.555, computadoras 5.140, autos 3.802,
// movilidad 852, cortadoras 299, motos 11. Reading all of them is ~23.000 item pages, so the queue
// goes by tier: what a visitor actually opened first (queue.ts), then the small directories whose
// pages are mostly Facebook, then the rest, newest first.
//
// Alquileres joined on 2026-12-10 with 21.745 properties carrying a Facebook offer seen in the last
// 10 days: until then their quick view and their ficha asked for the copied photos and nothing ever
// read them (lane 2 only reads what a directory lists), so a Facebook rental showed the card's one
// 261 px crop for good. Its rows are properties whose adverts sit in `offers[]`.
import type { ListedItem } from "./types";

export interface FbDirectorySource {
  /** APP DB collection. */
  collection: string;
  tier: number;
  /**
   * Rows stay in the collection after the page stops showing them (equipar prunes at 30 days and
   * shows 4): only rows seen since this many days are published. Null for catalogues, which hold
   * only what they publish.
   */
  freshDays: number | null;
  /**
   * The rows are properties and the adverts sit in `offers[]` (alquileres): each Facebook offer is an
   * item, fresh by its own `lastSeen`, and the property's `lastSeen` (never older than its newest
   * offer's) lets the read use that index instead of scanning the collection.
   */
  offers?: true;
}

export const FB_DIRECTORY_SOURCES: readonly FbDirectorySource[] = [
  { collection: "cortacespedlistings", tier: 1, freshDays: 4 },
  { collection: "contenedorlistings", tier: 1, freshDays: 4 },
  { collection: "movilidadlistings", tier: 1, freshDays: 5 },
  { collection: "tecnologialistings", tier: 2, freshDays: 4 },
  { collection: "motocatalog", tier: 1, freshDays: null },
  // Los autos por partes de /repuestos-de-autos-uruguay (~300): PART_FRESH_DAYS en classes/repuestos/store.ts.
  { collection: "carpartlistings", tier: 1, freshDays: 10 },
  { collection: "computercatalog", tier: 2, freshDays: null },
  { collection: "carcatalog", tier: 3, freshDays: null },
  { collection: "equiparlistings", tier: 3, freshDays: 5 },
  // RENTAL_STALE_DAYS (app/utils/rentals.ts): what the directory still shows.
  { collection: "rentallistings", tier: 3, freshDays: 10, offers: true },
];

const iso = (value: unknown): string => (value instanceof Date ? value.toISOString() : typeof value === "string" ? value : "");

/** The fields the id can live in, read by `facebookItemIdOfRow`. */
export const FB_ROW_PROJECTION = { _id: 0, url: 1, listingId: 1, key: 1, sourceId: 1, firstSeen: 1, lastSeen: 1 } as const;

/** The same for a source whose adverts sit in `offers[]`. */
export const FB_OFFER_PROJECTION = {
  _id: 0,
  "offers.source": 1,
  "offers.url": 1,
  "offers.listingId": 1,
  "offers.firstSeen": 1,
  "offers.lastSeen": 1,
} as const;

/** The query of one source: its Facebook rows, fresh ones only when the directory prunes by age. */
export function facebookSourceFilter(source: FbDirectorySource, now: Date): Record<string, unknown> {
  const cutoff = source.freshDays === null ? null : freshCutoff(now, source.freshDays);
  if (source.offers) {
    const offer: Record<string, unknown> = { source: "facebook" };
    if (cutoff) offer.lastSeen = { $gte: cutoff };
    return cutoff ? { lastSeen: { $gte: cutoff }, offers: { $elemMatch: offer } } : { offers: { $elemMatch: offer } };
  }
  return cutoff ? { source: "facebook", lastSeen: { $gte: cutoff } } : { source: "facebook" };
}

/**
 * The rows `mergeListed` reads from one stored document: the document itself, or each of its fresh
 * Facebook offers when the source keeps its adverts in `offers[]` (a property can also carry an
 * InfoCasas advert, or a Facebook one the harvest stopped seeing weeks ago).
 */
export function facebookSourceRows(source: FbDirectorySource, doc: Record<string, unknown>, now: Date): Record<string, unknown>[] {
  if (!source.offers) return [doc];
  const cutoff = source.freshDays === null ? "" : freshCutoff(now, source.freshDays);
  const offers = Array.isArray(doc.offers) ? (doc.offers as unknown[]) : [];
  return offers.filter((offer): offer is Record<string, unknown> => {
    if (!offer || typeof offer !== "object") return false;
    const row = offer as Record<string, unknown>;
    return row.source === "facebook" && (!cutoff || iso(row.lastSeen) >= cutoff);
  });
}

const ITEM_URL = /facebook\.com\/marketplace\/item\/(\d{6,20})/;

/** The Marketplace item id of a Facebook row, whichever way its directory stores it. */
export function facebookItemIdOfRow(row: Record<string, unknown>): string | null {
  const url = typeof row.url === "string" ? ITEM_URL.exec(row.url)?.[1] : undefined;
  if (url) return url;
  for (const [field, pattern] of [["listingId", /^(?:fb|facebook):(\d{6,20})$/], ["key", /^fb-(\d{6,20})$/], ["sourceId", /^(\d{6,20})$/]] as const) {
    const value = row[field];
    const match = typeof value === "string" ? pattern.exec(value) : null;
    if (match) return match[1]!;
  }
  return null;
}


/**
 * Every listed item once, at the best tier any directory gives it (an item can be both a
 * monopatín and an equipar row), with its earliest first sighting and its latest last one: one
 * directory that still sees it is enough to say the harvest has not lost it.
 */
export function mergeListed(rows: ReadonlyArray<{ tier: number; row: Record<string, unknown> }>): Map<string, ListedItem> {
  const out = new Map<string, ListedItem>();
  for (const { tier, row } of rows) {
    const id = facebookItemIdOfRow(row);
    if (!id) continue;
    const lastSeen = iso(row.lastSeen);
    const firstSeen = iso(row.firstSeen) || lastSeen;
    const known = out.get(id);
    if (!known) {
      out.set(id, { id, tier, firstSeen, lastSeen });
      continue;
    }
    known.tier = Math.min(known.tier, tier);
    if (firstSeen && (!known.firstSeen || firstSeen < known.firstSeen)) known.firstSeen = firstSeen;
    if (lastSeen > known.lastSeen) known.lastSeen = lastSeen;
  }
  return out;
}

/** The `lastSeen` cutoff of a listing collection, as the day string those collections store. */
export function freshCutoff(now: Date, days: number): string {
  return new Date(now.getTime() - days * 86_400_000).toISOString().slice(0, 10);
}
