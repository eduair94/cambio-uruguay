// The `closed` block of the copies (./snapshots.ts): what makes one publishable, and what the sold
// pages filter by. Taken from `closedlistings`, whose verdicts are the only ones: a copy whose advert is
// no longer told (it is back on offer, or its 60 days are over) goes.
import { appConnection } from "../appdb";
import { CLOSED_SNAPSHOTS, copyIdOf } from "./snapshots";
import { CLOSED_COLLECTION } from "./store";
import { CLOSED_RUBROS, type ClosedListing, type ClosedRubro, type ClosedState } from "./types";

type Row = Record<string, any>;
const DAY = 86_400_000;
const BATCH = 1_000;
/** Longer than a run of the job that writes the list, portals included. */
const JUST_MADE_MS = 2 * 3_600_000;
/** A portal's own date older than this is the first life of an advert that was reused, not this one's. */
const LONGEST_LISTING_DAYS = 730;
/** What the rentals directory still shows (`RENTAL_STALE_DAYS`). */
const RENTAL_LIVE_DAYS = 10;

export interface ClosedBlock {
  state: ClosedState;
  /** 2 sold, 1 reserved or paused, 0 when we only know it left. */
  certain: 0 | 1 | 2;
  /** The day we first saw it closed; for `unlisted`, the last day it was published. */
  since: string;
  /** When it was put up: the portal's date, or else the first day we saw it (`listedExact: false`). */
  listedSince: string | null;
  listedExact: boolean;
  /** Whole days between the two. Never «days to sell» unless `state` is `sold`. */
  days: number | null;
}

export type Told = Pick<ClosedListing, "id" | "state" | "certain" | "since" | "firstSeen">;

/** PURE. */
export function closedBlock(told: Told, published: unknown, firstSeen: unknown): ClosedBlock {
  const until = Date.parse(told.since);
  const at = (value: unknown): number => {
    const ms = Date.parse(String(value ?? ""));
    return Number.isFinite(ms) && ms <= until + DAY ? ms : NaN;
  };
  const exact = until - at(published) <= LONGEST_LISTING_DAYS * DAY;
  const start = exact ? at(published) : at(firstSeen || told.firstSeen);
  const known = Number.isFinite(start);
  return {
    state: told.state,
    certain: told.certain,
    since: told.since,
    listedSince: known ? new Date(start).toISOString().slice(0, 10) : null,
    listedExact: exact,
    days: known ? Math.max(0, Math.floor((until - start) / DAY)) : null,
  };
}

/** PURE. The advert of a rental's copy that says the most: sold before reserved, the latest first. */
export function rentalTold(advertIds: readonly string[], told: ReadonlyMap<string, Told>): Told | null {
  const own = advertIds.flatMap(id => told.get(id) ?? []);
  return own.sort((a, b) => b.certain - a.certain || b.since.localeCompare(a.since))[0] ?? null;
}

/**
 * PURE. What becomes of a copy. An advert no longer told is on offer again (or its 60 days are over), and
 * whatever it closes at next time is another price: its copy goes, and so does the mark of one that could
 * not be built. Only a rental is copied before its portal answers, so only there a copy without a block
 * may still be waiting; the TTL ends that. `justMade`: a job copied it while this list was being written, so
 * the list not telling it yet proves nothing; the next run decides.
 */
export function copyFate(rubro: ClosedRubro, row: { closed?: unknown; unbuilt?: unknown }, own: Told | null, live: boolean, justMade = false): "stamp" | "unstamp" | "drop" | "leave" {
  if (live) return row.closed ? "unstamp" : "leave";
  if (!own && justMade) return "leave";
  if (!own) return row.closed || rubro !== "alquileres" ? "drop" : "leave";
  return row.unbuilt ? "leave" : "stamp";
}

/** `fb:1` and `alquiler:infocasas:2`, as the rentals directory names those adverts. */
const rentalAdvertId = (closedId: string): string => closedId.replace(/^fb:/, "facebook:").replace(/^alquiler:/, "");

const itemOf = (closedId: string): string | null => /^(?:fb:|alquiler:facebook:)(\d+)$/.exec(closedId)?.[1] ?? null;

/** The day the portal says each kind of row was published, when it says it. */
function publishedOf(rubro: ClosedRubro, row: Row): unknown {
  if (rubro === "alquileres") return (row.offers ?? []).map((offer: Row) => offer.publishedAt).filter(Boolean).sort()[0];
  // Computers fall back to our own first sight of the advert, which is no portal's date.
  if (rubro === "computadoras") return row.publishedAt === row.firstSeen ? null : row.publishedAt;
  return row.publishedAt;
}

const same = (a: Row | undefined, b: ClosedBlock): boolean =>
  !!a && (Object.keys(b) as Array<keyof ClosedBlock>).every(field => a[field] === b[field]);

const chunks = <T>(rows: readonly T[]): T[][] => Array.from({ length: Math.ceil(rows.length / BATCH) }, (_, index) => rows.slice(index * BATCH, (index + 1) * BATCH));

async function facebookDates(ids: readonly string[]): Promise<Map<string, string>> {
  const dates = new Map<string, string>();
  for (const batch of chunks(ids)) {
    const rows = await appConnection().db!.collection("fbitemdates").find({ id: { $in: batch } }, { projection: { _id: 0, id: 1, publishedAt: 1 }, maxTimeMS: 30_000 }).toArray();
    for (const row of rows) if (row.publishedAt) dates.set(String(row.id), String(row.publishedAt));
  }
  return dates;
}

/** The copied properties the directory still offers through another advert: nobody took those. */
async function stillOffered(keys: readonly string[], now: Date): Promise<Set<string>> {
  const from = new Date(now.getTime() - RENTAL_LIVE_DAYS * DAY).toISOString().slice(0, 10);
  const live = new Set<string>();
  for (const batch of chunks(keys)) {
    const rows = await appConnection().db!.collection("rentallistings").find({ key: { $in: batch }, lastSeen: { $gte: from } }, { projection: { _id: 0, key: 1 }, maxTimeMS: 30_000 }).toArray();
    for (const row of rows) live.add(String(row.key));
  }
  return live;
}

export interface StampResult {
  shown: number;
  written: number;
  dropped: number;
  /** Half of what sold in this directory, with a date from its portal, took this many days or fewer. */
  medianDays: number | null;
  medianOf: number;
}

const median = (values: number[]): number | null => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length ? (sorted.length % 2 ? sorted[middle]! : Math.round((sorted[middle - 1]! + sorted[middle]!) / 2)) : null;
};
/** Fewer sales than this say nothing about how long one takes. */
const MEDIAN_MIN = 10;

/** `only`: these copies and no others, with verdicts the hourly list may not have yet. */
async function stampRubro(rubro: ClosedRubro, now: Date, only?: { ids: readonly string[]; told: readonly Told[] }): Promise<StampResult> {
  const db = appConnection().db!;
  const { collection: name, field } = CLOSED_SNAPSHOTS[rubro];
  const collection = db.collection(name);
  await Promise.all([
    collection.createIndex({ "closed.certain": -1, "closed.since": -1 }),
    collection.createIndex({ "closed.since": -1 }),
    collection.createIndex({ "closed.days": 1 }),
  ]);
  const [listed, copies] = await Promise.all([
    db.collection(CLOSED_COLLECTION).find({ rubro }, { projection: { _id: 0, id: 1, state: 1, certain: 1, since: 1, firstSeen: 1 }, maxTimeMS: 30_000 }).toArray() as unknown as Promise<Told[]>,
    collection.find(only ? { [field]: { $in: [...only.ids] } } : {}, { projection: { _id: 0, [field]: 1, closed: 1, unbuilt: 1, leftAt: 1, firstSeen: 1, publishedAt: 1, advertIds: 1, "offers.publishedAt": 1 }, maxTimeMS: 60_000 }).toArray() as Promise<Row[]>,
  ]);
  const toldRows = [...listed, ...(only?.told ?? [])];
  const told = new Map(toldRows.map(row => [rubro === "alquileres" ? rentalAdvertId(row.id) : copyIdOf(rubro, row.id)!, row]));
  const [dates, live] = await Promise.all([
    facebookDates(toldRows.flatMap(row => itemOf(row.id) ?? [])),
    rubro === "alquileres" ? stillOffered(copies.map(row => String(row.key)), now) : new Set<string>(),
  ]);

  const operations: Row[] = [];
  const result: StampResult = { shown: 0, written: 0, dropped: 0, medianDays: null, medianOf: 0 };
  const soldIn: number[] = [];
  for (const row of copies) {
    const filter = { [field]: row[field] };
    const own = rubro === "alquileres" ? rentalTold(row.advertIds ?? [], told) : told.get(String(row[field])) ?? null;
    const fate = copyFate(rubro, row, own, live.has(String(row[field])), now.getTime() - Date.parse(String(row.leftAt?.toISOString?.() ?? row.leftAt)) < JUST_MADE_MS);
    if (fate === "unstamp") operations.push({ updateOne: { filter, update: { $unset: { closed: "" } } } });
    if (fate === "drop") operations.push({ deleteOne: { filter } });
    if (fate !== "stamp" || !own) continue;
    const block = closedBlock(own, dates.get(itemOf(own.id) ?? "") ?? publishedOf(rubro, row), row.firstSeen);
    result.shown++;
    if (block.state === "sold" && block.listedExact && block.days !== null) soldIn.push(block.days);
    if (!same(row.closed, block)) operations.push({ updateOne: { filter, update: { $set: { closed: block } } } });
  }
  for (const batch of chunks(operations)) await collection.bulkWrite(batch as any[], { ordered: false });
  result.dropped = operations.filter(operation => "deleteOne" in operation).length;
  result.written = operations.length - result.dropped;
  result.medianOf = soldIn.length;
  result.medianDays = soldIn.length >= MEDIAN_MIN ? median(soldIn) : null;
  return result;
}

/**
 * Stamps the copies a job has just made, so the page of an advert goes from on offer to closed in the same
 * run: waiting for the hourly stamp, it answered 404 for up to two hours after the sale.
 */
export const stampCopies = async (rubro: ClosedRubro, ids: readonly string[], told: readonly Told[], now: Date): Promise<number> =>
  ids.length ? (await stampRubro(rubro, now, { ids, told })).shown : 0;

/** One directory that fails does not leave the others with yesterday's verdicts; `failed` names it. */
export async function stampClosed(now: Date): Promise<{ pages: Partial<Record<ClosedRubro, StampResult>>; failed: ClosedRubro[] }> {
  const pages: Partial<Record<ClosedRubro, StampResult>> = {};
  const failed: ClosedRubro[] = [];
  for (const rubro of CLOSED_RUBROS) {
    try {
      pages[rubro] = await stampRubro(rubro, now);
    } catch (error) {
      // Only the class: a driver error can carry the connection string.
      console.error(`[closed-listings] ${rubro} sin sellar:`, String((error as Error)?.name || "Error"));
      failed.push(rubro);
    }
  }
  return { pages, failed };
}
