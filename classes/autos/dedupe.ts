// Dealers publish the same car on Mercado Libre, on their own website and on Facebook (multiaviso
// does it in one click). Counting it three times would fake a cohort, so a car seen in several
// sources keeps ONE row: the source with the lowest priority number (ML, then websites, then
// Facebook). Same brand, model and year, km within max(500, 1 %) and price within 3 %. Before that, a
// seller's own reposts inside one source are folded (advertCopies).
import { EXCLUDING_FLAGS } from "./analyze";
import { referenceFor, type CarGuideEntry } from "./catalog/guide";
import type { PublicCarListing, PublicCarSourceCoverage } from "./publicTypes";
import { CAR_SOURCES, USED_CAR_SOURCES } from "./sources/registry";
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
 * Two adverts of ONE car in the same source: the seller reposts it (Marketplace ranks the fresh copy
 * higher, and the old one stays live), so a Saveiro Cross showed up three times and counted three
 * times in its cohort (2026-12-11). Two ways to know, measured that day on the published catalog:
 *
 * - **Same seller, same car and year, the same kilometres to the unit** (a real reading, not a
 *   placeholder): the same car whatever the price or the title say. Reposts change both (9 of the 32
 *   Facebook copies had another price). Exact, not ±1 %: on a dealer's website every car has the
 *   same "seller", and at ±1 % an Onix LT azul and an Onix Premier gris were "one car". Exact: 32
 *   copies on Facebook, 109 on Mercado Libre, 1 on Julio, none on the other websites.
 * - **Facebook without kilometres**: the same title word for word, the same price and currency, the
 *   same department (and neighbourhood when both say one), a title of three words or more
 *   ("Peugeot 208" is what strangers also write). Same seller alone is not enough there: a dealer
 *   has a Saveiro at 10,990 and a Saveiro Cross at 15,490, both 2018.
 * - **The same text from another Facebook account**: a dealer posts from the salespeople's
 *   profiles too (the same phone number in the text of four accounts; 452 groups of 2 to 8
 *   accounts on 2026-12-11). Only when the title says three words of its own beyond the year, the
 *   brand and the model: "Kia Picanto 2017" at 7,500 from two accounts can be two Picantos,
 *   "Saveiro Cross vendo permuto financio" at 15,490 is one.
 *
 * Two versions that disagree are two cars, whatever else matches.
 */
const COPY_MIN_TITLE_WORDS = 3;
const COPY_OTHER_ACCOUNT_OWN_WORDS = 3;
const COPY_MIN_KM = 1_000;
const copyTitle = (title: string): string => wordText(title).trim();
const realKm = (listing: CarListing): listing is CarListing & { km: number } =>
  listing.km !== null && listing.km >= COPY_MIN_KM && listing.kmQuality === "ok";

/** Distinct words of the title that are not the year, the brand or the model. */
function ownWords(listing: CarListing, title: string): number {
  const generic = new Set([String(listing.year), ...copyTitle(`${listing.brand ?? ""} ${listing.model ?? ""}`).split(" ")]);
  return new Set(title.split(" ").filter(word => word && !generic.has(word))).size;
}

export function advertCopies(a: CarListing, b: CarListing): boolean {
  if (a.source !== b.source || a.brandId !== b.brandId || a.modelId !== b.modelId || a.year !== b.year) return false;
  if (a.trim && b.trim && a.trim !== b.trim) return false;
  if (a.sellerId && a.sellerId === b.sellerId && realKm(a) && realKm(b)) return a.km === b.km;
  if (a.source !== "facebook") return false;
  if (a.price !== b.price || a.currency !== b.currency || !a.department || a.department !== b.department) return false;
  if (a.neighborhood && b.neighborhood && a.neighborhood !== b.neighborhood) return false;
  const title = copyTitle(a.title);
  if (!title || title !== copyTitle(b.title)) return false;
  if (a.km !== null && b.km !== null && a.km !== b.km) return false;
  if (a.sellerId && b.sellerId && a.sellerId !== b.sellerId) return ownWords(a, title) >= COPY_OTHER_ACCOUNT_OWN_WORDS;
  return a.km !== null && b.km !== null || title.split(" ").length >= COPY_MIN_TITLE_WORDS;
}

/**
 * One row per copy group. The survivor is the oldest copy still seen on the latest day it was read
 * (its URL is the one already shared and indexed), and it carries the group's first sighting: a
 * repost is not a new car, so "publicado en los últimos N días" must not believe it.
 */
function collapseCopies(listings: readonly CarListing[]): { kept: CarListing[]; copies: Partial<Record<CarSource, number>> } {
  const day = (iso: string) => iso.slice(0, 10);
  const order = [...listings].sort((a, b) =>
    day(b.lastSeen).localeCompare(day(a.lastSeen)) || a.firstSeen.localeCompare(b.firstSeen) || a.key.localeCompare(b.key));
  const groups = new Map<string, CarListing[]>();
  const kept: CarListing[] = [];
  const copies: Partial<Record<CarSource, number>> = {};
  for (const listing of order) {
    const car = `${listing.source}|${listing.brandId}|${listing.modelId}|${listing.year}`;
    const group = groups.get(car) ?? [];
    const survivor = group.find(peer => advertCopies(peer, listing));
    if (survivor) {
      copies[listing.source] = (copies[listing.source] ?? 0) + 1;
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
  const collapsed = collapseCopies(listings);
  const sorted = [...collapsed.kept].sort((a, b) => CAR_SOURCES[a.source].priority - CAR_SOURCES[b.source].priority || a.key.localeCompare(b.key));
  const keptByCar = new Map<string, CarListing[]>();
  const kept: CarListing[] = [];
  const duplicates: Partial<Record<CarSource, number>> = { ...collapsed.copies };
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
  return USED_CAR_SOURCES.map(source => ({
    source,
    name: CAR_SOURCES[source].name,
    listings: rows.filter(row => row.source === source).length,
    duplicates: duplicates[source] ?? 0,
    lastReadAt: metas.get(source)?.lastOkAt ?? null,
    ok: metas.get(source)?.ok ?? false,
  }));
}
