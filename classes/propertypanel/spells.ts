// The adverts for rent as the time model reads them: the ones on offer and the ones that left.
//
// Not seeing an advert does not prove it left: our harvests are samples. Where a portal answers about
// one advert (classes/closedlistings/portals.ts) its answer decides: on 2026-12-30, 767 of the 3.316
// InfoCasas adverts we took for rented were still published. Mercado Libre and Facebook give no such
// answer, and there an advert unseen for ten days keeps counting as gone.
//
// Those answers are deleted at 90 days and each one overwrites the last, so this module keeps them on
// the departure itself (`portal`): without that, by March every confirmed departure would read as
// «never answered», and an advert up on the 21st and down on the 28th as gone since we last saw it.
import { appConnection } from "../appdb";
import { readChecks, type ClosedCheck } from "../closedlistings/confirm";
import { CLOSED_PORTALS, checkId } from "../closedlistings/portals";
import { RENTAL_DEPARTURE_DAYS, RENTAL_DEPARTURES_COLLECTION } from "../rentals/departures";
import type { Spell } from "./time";

const DAY = 86_400_000;
const BATCH = 1_000;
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
    const list = key && prices.get(key);
    if (list) list.push(row.priceUyu);
    else if (key) prices.set(key, [row.priceUyu]);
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

/** What the portal last said of an advert that left our readings, kept on its departure. */
export interface PortalVerdict {
  answer: "up" | "down";
  at: string;
  /** Last day it said it was up: the advert lasted at least until then. */
  upAt: string | null;
}

const day = (iso: string): string => String(iso).slice(0, 10);

/** PURE. The verdict with today's answer added. One from before we last saw the advert says nothing. */
export function portalVerdict(lastSeen: string, stored: PortalVerdict | null | undefined, check: ClosedCheck | undefined): PortalVerdict | null {
  const known = stored && day(stored.at) >= day(lastSeen) ? stored : null;
  if (!check || check.answer === "unclear" || day(check.at) < day(lastSeen) || (known && known.at >= check.at)) return known;
  return { answer: check.answer, at: check.at, upAt: check.answer === "up" ? check.at : known?.upAt ?? null };
}

/** Clear answers a portal needs before they stand for the adverts it said nothing clear about. */
const CLEAR_ANSWERS = 100;

/** PURE. Of each portal's clear answers, how many were «down». */
export function downShares(rows: readonly { source: string; verdict: PortalVerdict | null }[]): Map<string, number> {
  const counts = new Map<string, { down: number; clear: number }>();
  for (const { source, verdict } of rows) {
    if (!verdict) continue;
    const count = counts.get(source) ?? { down: 0, clear: 0 };
    count.clear++;
    if (verdict.answer === "down") count.down++;
    counts.set(source, count);
  }
  return new Map([...counts].flatMap(([source, { down, clear }]) => (clear < CLEAR_ANSWERS ? [] : [[source, down / clear] as const])));
}

/** PURE. How sure it is that an advert on record as gone left, and the last day it was known to be up. */
export function settled(row: { source: string; lastSeen: string }, verdict: PortalVerdict | null, shares: ReadonlyMap<string, number>): { gone: number; lastSeen: string } {
  if (!ANSWERING.has(row.source)) return { gone: 1, lastSeen: row.lastSeen };
  if (verdict?.answer === "up") return { gone: 0, lastSeen: day(verdict.at) };
  if (verdict) return { gone: 1, lastSeen: verdict.upAt ? day(verdict.upAt) : row.lastSeen };
  // Not asked yet, or no clear answer: it counts for as much as its portal's clear ones say.
  return { gone: shares.get(row.source) ?? 0, lastSeen: row.lastSeen };
}

const HOMES = { $in: ["apartamento", "casa"] };

export interface RentalSpells {
  spells: Spell[];
  /** The ones on offer now, by advert. */
  live: Map<string, Spell>;
  range: { from: number; to: number };
  /** Verdicts to keep (`saveVerdicts`): new or changed. */
  verdicts: { advertId: string; portal: PortalVerdict }[];
}

export async function rentalSpells(now: Date): Promise<RentalSpells> {
  const db = appConnection().db!, options = { maxTimeMS: 60_000, batchSize: 5_000 };
  const today = dayOf(now.toISOString()), from = dayOf(DEPARTURES_SINCE);
  const [departures, homes, checks] = await Promise.all([
    db.collection(RENTAL_DEPARTURES_COLLECTION).find({ propertyType: HOMES, outcome: { $ne: "returned" } }, {
      ...options, projection: { _id: 0, advertId: 1, source: 1, outcome: 1, firstSeen: 1, publishedAt: 1, lastSeen: 1, priceUyu: 1, neighborhood: 1, department: 1, bedrooms: 1, propertyType: 1, portal: 1 },
    }).toArray(),
    db.collection("rentallistings").find({ propertyType: HOMES, lastSeen: { $gte: DEPARTURES_SINCE } }, {
      ...options, projection: { _id: 0, neighborhood: 1, department: 1, bedrooms: 1, propertyType: 1, "offers.source": 1, "offers.listingId": 1, "offers.firstSeen": 1, "offers.publishedAt": 1, "offers.lastSeen": 1, "offers.priceUyu": 1 },
    }).toArray(),
    readChecks(),
  ]);
  const rows = new Map<string, Raw>();
  const put = (id: string, home: any, advert: any, gone: number): void => {
    const start = publishedDay(advert.firstSeen, advert.publishedAt), end = dayOf(advert.lastSeen);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < from) return;
    rows.set(id, {
      start, end, gone, source: String(advert.source), department: String(home.department ?? ""), neighborhood: String(home.neighborhood ?? ""),
      propertyType: String(home.propertyType), bedrooms: typeof home.bedrooms === "number" ? home.bedrooms : null, priceUyu: Number(advert.priceUyu) || 0,
    });
  };
  const judged = departures.map(row => {
    const advertId = String(row.advertId), source = String(row.source), lastSeen = String(row.lastSeen);
    const verdict = ANSWERING.has(source) ? portalVerdict(lastSeen, row.portal, checks.get(checkId(advertId) ?? "")) : null;
    return { row, advertId, source, lastSeen, verdict, assumed: row.outcome === "assumed_rented" };
  });
  const shares = downShares(judged.filter(item => item.assumed));
  for (const { row, advertId, source, lastSeen, verdict, assumed } of judged) {
    const end = row.outcome === "marked_rented" ? { gone: 1, lastSeen } : assumed ? settled({ source, lastSeen }, verdict, shares) : { gone: 0, lastSeen };
    put(advertId, row, { ...row, lastSeen: end.lastSeen }, end.gone);
  }
  const verdicts = judged.flatMap(({ row, advertId, verdict }) => (verdict && verdict.at !== row.portal?.at ? [{ advertId, portal: verdict }] : []));
  // On offer now wins over an old departure of the same advert.
  const onOffer = new Set<string>();
  for (const row of homes) {
    for (const offer of row.offers ?? []) {
      if (today - dayOf(offer.lastSeen) > RENTAL_DEPARTURE_DAYS) continue;
      put(String(offer.listingId), row, offer, 0);
      onOffer.add(String(offer.listingId));
    }
  }
  const spells = withGaps([...rows.values()]), live = new Map([...rows.keys()].flatMap((id, i) => (onOffer.has(id) ? [[id, spells[i]!] as const] : [])));
  return { spells, live, verdicts, range: { from, to: today - RENTAL_DEPARTURE_DAYS - 1 } };
}

/** Keeps the portals' answers on the departures they are about, before they are deleted. */
export async function saveVerdicts(verdicts: RentalSpells["verdicts"]): Promise<void> {
  const collection = appConnection().db!.collection(RENTAL_DEPARTURES_COLLECTION);
  for (let offset = 0; offset < verdicts.length; offset += BATCH) {
    await collection.bulkWrite(verdicts.slice(offset, offset + BATCH).map(({ advertId, portal }) => ({
      updateOne: { filter: { advertId }, update: { $set: { portal } } },
    })), { ordered: false });
  }
}
