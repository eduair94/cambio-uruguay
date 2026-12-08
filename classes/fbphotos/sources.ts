// Which directories publish Facebook Marketplace items, and where each keeps the item id.
//
// Measured 2026-12-07 (Facebook rows published): equipar 13.555, computadoras 5.140, autos 3.802,
// movilidad 852, cortadoras 299, motos 11. Reading all of them is ~23.000 item pages, so the queue
// goes by tier: what a visitor actually opened first (queue.ts), then the small directories whose
// pages are mostly Facebook, then the rest, newest first.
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
}

export const FB_DIRECTORY_SOURCES: readonly FbDirectorySource[] = [
  { collection: "cortacespedlistings", tier: 1, freshDays: 4 },
  { collection: "movilidadlistings", tier: 1, freshDays: 5 },
  { collection: "motocatalog", tier: 1, freshDays: null },
  { collection: "computercatalog", tier: 2, freshDays: null },
  { collection: "carcatalog", tier: 3, freshDays: null },
  { collection: "equiparlistings", tier: 3, freshDays: 5 },
];

/** The fields the id can live in, read by `facebookItemIdOfRow`. */
export const FB_ROW_PROJECTION = { _id: 0, url: 1, listingId: 1, key: 1, sourceId: 1, firstSeen: 1, lastSeen: 1 } as const;

const ITEM_URL = /facebook\.com\/marketplace\/item\/(\d{6,20})/;

/** The Marketplace item id of a Facebook row, whichever way its directory stores it. */
export function facebookItemIdOfRow(row: Record<string, unknown>): string | null {
  const url = typeof row.url === "string" ? ITEM_URL.exec(row.url)?.[1] : undefined;
  if (url) return url;
  for (const [field, pattern] of [["listingId", /^fb:(\d{6,20})$/], ["key", /^fb-(\d{6,20})$/], ["sourceId", /^(\d{6,20})$/]] as const) {
    const value = row[field];
    const match = typeof value === "string" ? pattern.exec(value) : null;
    if (match) return match[1]!;
  }
  return null;
}

const iso = (value: unknown): string => (value instanceof Date ? value.toISOString() : typeof value === "string" ? value : "");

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
