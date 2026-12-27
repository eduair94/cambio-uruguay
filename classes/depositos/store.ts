// The warehouse directory in the APP database: one public document per property and one for the run.
import { createHash } from "node:crypto";
import { appConnection } from "../appdb";
import type { DepositoMeta, DepositoRow, DepositoSource } from "./types";

export const DEPOSITO_LISTINGS = "depositolistings";
export const DEPOSITO_METAS = "depositometas";
export const DEPOSITO_META_KEY = "uy";
const SEEN_KEY = "uy-seen";

/** Days a property stays after the last run that saw it: 3 survives one failed or late daily run. */
export const DEPOSITO_FRESH_DAYS = 3;
/** A run that brought fewer than this fraction of what is stored is an outage of the portals. */
const THIN_RUN_FLOOR = 0.4;
const KEEP_DAYS = 15;
const BATCH = 300;

export type StoredDeposito = DepositoRow & { hash: string };
type Known = Pick<StoredDeposito, "listingId" | "hash" | "firstSeen" | "lastSeen" | "price" | "currency">;

export const daysBefore = (today: string, days: number): string => new Date(Date.parse(`${today}T12:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);

const hashOf = ({ firstSeen: _first, lastSeen: _last, since: _since, ...content }: DepositoRow): string =>
  createHash("sha1").update(JSON.stringify(content)).digest("base64").slice(0, 16);

export interface DepositoChanges {
  /** New or different: the whole document is written. */
  changed: StoredDeposito[];
  /** Read again and equal: only the day moves. */
  same: string[];
  /** Read today and folded into another one or rejected, or not seen for `KEEP_DAYS`. */
  gone: string[];
}

/**
 * The day each advert was first read, for the portals that do not date theirs. Kept apart from the rows:
 * a copy folded for months is not new the day its twin leaves. `null` = it was there before we read its
 * portal to the end for the first time, so nobody knows.
 */
export interface DepositoSeen { baseline: DepositoSource[]; ids: Array<[id: string, first: string | null, last: string]> }
const SEEN_DAYS = 180;

export function depositoSeen(before: DepositoSeen, read: ReadonlyArray<Pick<DepositoRow, "source"> & { id: string }>, complete: readonly DepositoSource[], today: string): DepositoSeen {
  const oldest = daysBefore(today, SEEN_DAYS);
  const ids = new Map(before.ids.filter(([, , last]) => last >= oldest).map((entry) => [entry[0], entry]));
  for (const { id, source } of read) ids.set(id, [id, ids.has(id) ? ids.get(id)![1] : before.baseline.includes(source) ? today : null, today]);
  return { baseline: [...new Set([...before.baseline, ...complete])], ids: [...ids.values()] };
}

/** What a run changes of what is stored. Pure: a dry run decides what a real one would. */
export function depositoChanges(stored: readonly Known[], rows: readonly DepositoRow[], unpublished: readonly string[], today: string, partial: readonly string[] = [], seen: DepositoSeen = { baseline: [], ids: [] }): DepositoChanges {
  const before = new Map(stored.map((row) => [row.listingId, row])), thin = new Set(partial);
  const first = new Map(seen.ids.map(([id, day]) => [id, day]));
  const out: DepositoChanges = { changed: [], same: [], gone: [] };
  for (const row of rows) {
    const known = before.get(row.listingId), hash = hashOf(row);
    // Only its card was read: with the price we have it is still there; with another, what is stored is
    // old and the card is not enough to replace it, so its day does not move.
    if (known && thin.has(row.listingId)) { if (known.price === row.price && known.currency === row.currency) out.same.push(row.listingId); }
    else if (known?.hash === hash) out.same.push(row.listingId);
    else out.changed.push({ ...row, since: row.publishedAt ?? first.get(row.listingId) ?? null, firstSeen: known?.firstSeen ?? row.firstSeen, hash });
    before.delete(row.listingId);
  }
  const folded = new Set(unpublished), oldest = daysBefore(today, KEEP_DAYS);
  out.gone = [...before.values()].filter((row) => folded.has(row.listingId) || row.lastSeen < oldest).map((row) => row.listingId);
  return out;
}

/** Why this run must not be published, or `null`. */
export function depositoRefusal(published: number, stored: readonly Known[], today: string): string | null {
  const since = daysBefore(today, DEPOSITO_FRESH_DAYS), fresh = stored.filter((row) => row.lastSeen >= since).length;
  if (!published) return "ningún aviso publicable";
  return published < fresh * THIN_RUN_FLOOR ? `sólo ${published} avisos contra ${fresh} vigentes` : null;
}

const collection = (name: string) => appConnection().collection(name);

export async function loadStoredDepositos(): Promise<Known[]> {
  return collection(DEPOSITO_LISTINGS).find({}, { projection: { _id: 0, listingId: 1, hash: 1, firstSeen: 1, lastSeen: 1, price: 1, currency: 1 }, maxTimeMS: 30_000 }).toArray() as unknown as Promise<Known[]>;
}

/** What the pages are showing. */
export async function loadShownDepositos(today: string): Promise<DepositoRow[]> {
  return collection(DEPOSITO_LISTINGS).find({ lastSeen: { $gte: daysBefore(today, DEPOSITO_FRESH_DAYS) } }, { projection: { _id: 0, hash: 0 }, maxTimeMS: 30_000 }).toArray() as unknown as Promise<DepositoRow[]>;
}

export async function loadDepositoSeen(): Promise<DepositoSeen> {
  const found = await collection(DEPOSITO_METAS).findOne({ key: SEEN_KEY }, { maxTimeMS: 30_000 });
  return found ? { baseline: found.baseline, ids: found.ids } : { baseline: [], ids: [] };
}

export async function saveDepositos({ changed, same, gone }: DepositoChanges, meta: DepositoMeta, seen: DepositoSeen, today: string): Promise<void> {
  const listings = collection(DEPOSITO_LISTINGS), metas = collection(DEPOSITO_METAS);
  await listings.createIndex({ listingId: 1 }, { unique: true });
  await listings.createIndex({ lastSeen: 1 });
  await metas.createIndex({ key: 1 }, { unique: true });
  for (let at = 0; at < changed.length; at += BATCH) {
    await listings.bulkWrite(changed.slice(at, at + BATCH).map((row) => ({ replaceOne: { filter: { listingId: row.listingId }, replacement: row, upsert: true } })), { ordered: false });
  }
  if (same.length) await listings.updateMany({ listingId: { $in: same } }, { $set: { lastSeen: today } });
  if (gone.length) await listings.deleteMany({ listingId: { $in: gone } });
  await metas.replaceOne({ key: SEEN_KEY }, { key: SEEN_KEY, ...seen }, { upsert: true });
  await metas.replaceOne({ key: DEPOSITO_META_KEY }, { key: DEPOSITO_META_KEY, ...meta }, { upsert: true });
}
