// The adverts for rent as the time model reads them: the ones on offer and the ones that left.
//
// Not seeing an advert does not prove it left: our harvests are samples. Where a portal answers about
// one advert (classes/closedlistings/portals.ts) its answer decides: on 2026-12-30, 767 of the 3.316
// InfoCasas adverts we took for rented were still published. Mercado Libre and Facebook give no such
// answer, and there an advert unseen for ten days keeps counting as gone.
import { appConnection } from "../appdb";
import { checkOf, readChecks, type ClosedCheck } from "../closedlistings/confirm";
import { CLOSED_PORTALS, checkId } from "../closedlistings/portals";
import { RENTAL_DEPARTURE_DAYS, RENTAL_DEPARTURES_COLLECTION } from "../rentals/departures";
import type { Spell } from "./time";

const DAY = 86_400_000;
/** First day whose departures were recorded (classes/rentals/departures.ts). */
export const DEPARTURES_SINCE = "2026-12-01";
export const dayOf = (iso: string): number => Math.floor(Date.parse(String(iso).slice(0, 10)) / DAY);

/** Median of the asking rents alike (place, type, bedrooms): what a price is compared with until a home has its own estimate. */
export const PEERS = 8;

interface Raw extends Omit<Spell, "gapPct"> { priceUyu: number }

/** PURE. Adds to each advert how far its rent is from its peers', in percent; null with few peers. */
export function withGaps(rows: readonly Raw[]): Spell[] {
  const keyOf = (row: Raw): string | null => (row.neighborhood && row.bedrooms !== null && row.priceUyu > 0
    ? [row.department, row.neighborhood, row.propertyType, row.bedrooms].join("|") : null);
  const prices = new Map<string, number[]>();
  for (const row of rows) {
    const key = keyOf(row);
    if (key) prices.set(key, [...(prices.get(key) ?? []), row.priceUyu]);
  }
  const medians = new Map([...prices].flatMap(([key, values]) => (values.length < PEERS ? [] : [[key, values.sort((a, b) => a - b)[Math.floor(values.length / 2)]!] as const])));
  return rows.map(({ priceUyu, ...row }) => {
    const median = medians.get(keyOf({ ...row, priceUyu }) ?? "");
    return { ...row, gapPct: median ? 100 * (priceUyu / median - 1) : null };
  });
}

/** Published when the portal says, or when we first saw it if that was before. */
export function publishedDay(firstSeen: unknown, publishedAt: unknown): number {
  const days = [firstSeen, publishedAt].flatMap(value => (typeof value === "string" && value ? [dayOf(value)] : [])).filter(Number.isFinite);
  return days.length ? Math.min(...days) : NaN;
}

const ANSWERING = new Set<string>(CLOSED_PORTALS.map(portal => portal.key));

/** PURE. Whether an advert on record as gone really is, and the last day it was known to be up. */
export function settled(row: { advertId: string; source: string; lastSeen: string }, checks: ReadonlyMap<string, ClosedCheck>): { gone: boolean; lastSeen: string } {
  if (!ANSWERING.has(row.source)) return { gone: true, lastSeen: row.lastSeen };
  const check = checkOf(checks, checkId(row.advertId) ?? "", row.lastSeen);
  if (check?.answer === "up") return { gone: false, lastSeen: check.at.slice(0, 10) };
  // Not asked yet, or no clear answer: up until we last saw it, and nothing is known since.
  return { gone: check?.answer === "down", lastSeen: row.lastSeen };
}

const HOMES = { $in: ["apartamento", "casa"] };

/** `live`: the ones on offer now, by advert. */
export async function rentalSpells(now: Date): Promise<{ spells: Spell[]; live: Map<string, Spell>; range: { from: number; to: number } }> {
  const db = appConnection().db!, options = { maxTimeMS: 60_000, batchSize: 5_000 };
  const today = dayOf(now.toISOString()), from = dayOf(DEPARTURES_SINCE);
  const [departures, homes, checks] = await Promise.all([
    db.collection(RENTAL_DEPARTURES_COLLECTION).find({ propertyType: HOMES, outcome: { $ne: "returned" } }, {
      ...options, projection: { _id: 0, advertId: 1, source: 1, outcome: 1, firstSeen: 1, publishedAt: 1, lastSeen: 1, priceUyu: 1, neighborhood: 1, department: 1, bedrooms: 1, propertyType: 1 },
    }).toArray(),
    db.collection("rentallistings").find({ propertyType: HOMES, lastSeen: { $gte: DEPARTURES_SINCE } }, {
      ...options, projection: { _id: 0, neighborhood: 1, department: 1, bedrooms: 1, propertyType: 1, "offers.source": 1, "offers.listingId": 1, "offers.firstSeen": 1, "offers.publishedAt": 1, "offers.lastSeen": 1, "offers.priceUyu": 1 },
    }).toArray(),
    readChecks(),
  ]);
  const rows = new Map<string, Raw>();
  const put = (id: string, home: any, advert: any, gone: boolean): void => {
    const start = publishedDay(advert.firstSeen, advert.publishedAt), end = dayOf(advert.lastSeen);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < from) return;
    rows.set(id, {
      start, end, gone, source: String(advert.source), department: String(home.department ?? ""), neighborhood: String(home.neighborhood ?? ""),
      propertyType: String(home.propertyType), bedrooms: typeof home.bedrooms === "number" ? home.bedrooms : null, priceUyu: Number(advert.priceUyu) || 0,
    });
  };
  for (const row of departures) {
    const advert = { advertId: String(row.advertId), source: String(row.source), lastSeen: String(row.lastSeen) };
    const verdict = row.outcome === "marked_rented" ? { gone: true, lastSeen: advert.lastSeen }
      : row.outcome === "assumed_rented" ? settled(advert, checks) : { gone: false, lastSeen: advert.lastSeen };
    put(advert.advertId, row, { ...row, lastSeen: verdict.lastSeen }, verdict.gone);
  }
  // On offer now wins over an old departure of the same advert.
  const onOffer = new Set<string>();
  for (const row of homes) {
    for (const offer of row.offers ?? []) {
      if (today - dayOf(offer.lastSeen) > RENTAL_DEPARTURE_DAYS) continue;
      put(String(offer.listingId), row, offer, false);
      onOffer.add(String(offer.listingId));
    }
  }
  const spells = withGaps([...rows.values()]), live = new Map([...rows.keys()].flatMap((id, i) => (onOffer.has(id) ? [[id, spells[i]!] as const] : [])));
  return { spells, live, range: { from, to: today - RENTAL_DEPARTURE_DAYS - 1 } };
}
