// Dealers publish the same car on Mercado Libre, on their own website and on Facebook (multiaviso
// does it in one click). Counting it three times would fake a cohort, so a car seen in several
// sources keeps ONE row: the source with the lowest priority number (ML, then websites, then
// Facebook). Same brand, model and year, km within max(500, 1 %) and price within 3 %. Facebook's
// own reposts of one advert are folded first (facebookCopies).
import { EXCLUDING_FLAGS } from "./analyze";
import { referenceFor, type CarGuideEntry } from "./catalog/guide";
import type { PublicCarListing, PublicCarSourceCoverage } from "./publicTypes";
import { CAR_SOURCES, CAR_SOURCE_LIST } from "./sources/registry";
import { quantile } from "./stats";
import type { CarListing, CarSource } from "./types";
import { wordText } from "./normalize";

const DUPLICATE = { kmAbsolute: 500, kmRatio: 0.01, priceRatio: 0.03 } as const;

/** The same car in two adverts: same brand, model and year, km within max(500, 1 %), price within 3 %. */
export function carTwins(a: CarListing, b: CarListing): boolean {
  return a.brandId === b.brandId && a.modelId === b.modelId && a.year === b.year && a.km !== null && b.km !== null &&
    Math.abs(a.km - b.km) <= Math.max(DUPLICATE.kmAbsolute, a.km * DUPLICATE.kmRatio) &&
    Math.abs(a.priceUsd - b.priceUsd) <= a.priceUsd * DUPLICATE.priceRatio;
}

/**
 * Facebook copies of one advert. Dealers repost the same car every few days (Marketplace ranks the
 * fresh one higher) and the old copy stays live, so a Saveiro Cross showed up three times, each
 * counted in its cohort (2026-12-11: 65 groups, 80 extra rows in 4,101 published Facebook cars).
 * Facebook gives no seller id and recompresses every photo, so the copy is the TEXT: the same title
 * word for word, the same listed price and currency, the same car and year, the same department
 * (and neighbourhood when both say one), and no kilometre reading that disagrees. A title under
 * three words ("Peugeot 208") is what strangers also write, so it needs both readings and equal.
 */
const COPY_MIN_TITLE_WORDS = 3;
const copyTitle = (title: string): string => wordText(title).trim();
export function facebookCopies(a: CarListing, b: CarListing): boolean {
  if (a.source !== "facebook" || b.source !== "facebook") return false;
  if (a.brandId !== b.brandId || a.modelId !== b.modelId || a.year !== b.year) return false;
  if (a.price !== b.price || a.currency !== b.currency || !a.department || a.department !== b.department) return false;
  if (a.neighborhood && b.neighborhood && a.neighborhood !== b.neighborhood) return false;
  const title = copyTitle(a.title);
  if (!title || title !== copyTitle(b.title)) return false;
  if (a.km !== null && b.km !== null) return Math.abs(a.km - b.km) <= Math.max(DUPLICATE.kmAbsolute, a.km * DUPLICATE.kmRatio);
  return title.split(" ").length >= COPY_MIN_TITLE_WORDS;
}

/**
 * One row per Facebook copy group. The survivor is the oldest copy still seen on the latest day it
 * was read (its URL is the one already shared and indexed), and it carries the group's first
 * sighting: a repost is not a new car, so "publicado en los últimos N días" must not believe it.
 */
function collapseFacebookCopies(listings: readonly CarListing[]): { kept: CarListing[]; copies: number } {
  const day = (iso: string) => iso.slice(0, 10);
  const order = [...listings].sort((a, b) =>
    day(b.lastSeen).localeCompare(day(a.lastSeen)) || a.firstSeen.localeCompare(b.firstSeen) || a.key.localeCompare(b.key));
  const groups = new Map<string, CarListing[]>();
  const kept: CarListing[] = [];
  let copies = 0;
  for (const listing of order) {
    if (listing.source !== "facebook") {
      kept.push(listing);
      continue;
    }
    const car = `${listing.brandId}|${listing.modelId}|${listing.year}|${listing.price}`;
    const group = groups.get(car) ?? [];
    const survivor = group.find(peer => facebookCopies(peer, listing));
    if (survivor) {
      copies++;
      if (listing.firstSeen < survivor.firstSeen) survivor.firstSeen = listing.firstSeen;
      continue;
    }
    const own = { ...listing };
    group.push(own);
    groups.set(car, group);
    kept.push(own);
  }
  return { kept, copies };
}

export function dedupeAcrossSources(listings: readonly CarListing[]): { kept: CarListing[]; duplicates: Partial<Record<CarSource, number>> } {
  const collapsed = collapseFacebookCopies(listings);
  const sorted = [...collapsed.kept].sort((a, b) => CAR_SOURCES[a.source].priority - CAR_SOURCES[b.source].priority || a.key.localeCompare(b.key));
  const keptByCar = new Map<string, CarListing[]>();
  const kept: CarListing[] = [];
  const duplicates: Partial<Record<CarSource, number>> = collapsed.copies ? { facebook: collapsed.copies } : {};
  for (const listing of sorted) {
    const car = `${listing.brandId}|${listing.modelId}|${listing.year}`;
    const peers = keptByCar.get(car) ?? [];
    const copy = peers.some(peer => peer.source !== listing.source && carTwins(peer, listing));
    if (copy) {
      duplicates[listing.source] = (duplicates[listing.source] ?? 0) + 1;
      continue;
    }
    peers.push(listing);
    keptByCar.set(car, peers);
    kept.push(listing);
  }
  return { kept, duplicates };
}

export function attachReferences(listings: readonly CarListing[], guide: ReadonlyMap<string, CarGuideEntry>): CarListing[] {
  return listings.map(listing => ({ ...listing, reference: referenceFor(listing, guide) }));
}

/** Our own median asking price per brand+model+year (≥3 clean dollar adverts): the first reference for a deduced currency. */
export function referenceMedians(listings: readonly CarListing[]): Map<string, number> {
  const prices = new Map<string, number[]>();
  for (const listing of listings) {
    if (listing.priceConverted || listing.currencyInferred || listing.priceUsd < 1_000 || listing.priceUsd > 500_000) continue;
    if (listing.flags.some(flag => EXCLUDING_FLAGS.has(flag))) continue;
    const key = `${listing.brandId}|${listing.modelId}|${listing.year}`;
    const group = prices.get(key);
    if (group) group.push(listing.priceUsd);
    else prices.set(key, [listing.priceUsd]);
  }
  const medians = new Map<string, number>();
  for (const [key, group] of prices) if (group.length >= 3) medians.set(key, quantile(group, 0.5));
  return medians;
}

export function sourceCoverage(
  rows: readonly Pick<PublicCarListing, "source">[],
  duplicates: Partial<Record<CarSource, number>>,
  metas: ReadonlyMap<CarSource, { lastOkAt: string | null; ok: boolean }>,
): PublicCarSourceCoverage[] {
  return CAR_SOURCE_LIST.map(source => ({
    source,
    name: CAR_SOURCES[source].name,
    listings: rows.filter(row => row.source === source).length,
    duplicates: duplicates[source] ?? 0,
    lastReadAt: metas.get(source)?.lastOkAt ?? null,
    ok: metas.get(source)?.ok ?? false,
  }));
}
