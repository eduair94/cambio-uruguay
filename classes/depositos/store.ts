// The warehouse directory in the APP database: one public document per property and one for the run.
import { createHash } from "node:crypto";
import { appConnection } from "../appdb";
import type { DepositoMeta, DepositoRow } from "./types";

export const DEPOSITO_LISTINGS = "depositolistings";
export const DEPOSITO_METAS = "depositometas";
export const DEPOSITO_META_KEY = "uy";

/** Days a property stays after the last run that saw it: 3 survives one failed or late daily run. */
export const DEPOSITO_FRESH_DAYS = 3;
/** A run that brought fewer than this fraction of what is stored is an outage of the portals. */
const THIN_RUN_FLOOR = 0.4;
const KEEP_DAYS = 15;
const BATCH = 300;

export type StoredDeposito = DepositoRow & { hash: string };
type Known = Pick<StoredDeposito, "listingId" | "hash" | "firstSeen" | "lastSeen">;

export const daysBefore = (today: string, days: number): string => new Date(Date.parse(`${today}T12:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);

const hashOf = ({ firstSeen: _first, lastSeen: _last, ...content }: DepositoRow): string =>
  createHash("sha1").update(JSON.stringify(content)).digest("base64").slice(0, 16);

export interface DepositoChanges {
  /** New or different: the whole document is written. */
  changed: StoredDeposito[];
  /** Read again and equal: only the day moves. */
  same: string[];
  /** Read today and folded into another one or rejected, or not seen for `KEEP_DAYS`. */
  gone: string[];
}

/** What a run changes of what is stored. Pure: a dry run decides what a real one would. */
export function depositoChanges(stored: readonly Known[], rows: readonly DepositoRow[], unpublished: readonly string[], today: string): DepositoChanges {
  const before = new Map(stored.map((row) => [row.listingId, row]));
  const out: DepositoChanges = { changed: [], same: [], gone: [] };
  for (const row of rows) {
    const known = before.get(row.listingId), hash = hashOf(row);
    if (known?.hash === hash) out.same.push(row.listingId);
    else out.changed.push({ ...row, firstSeen: known?.firstSeen ?? row.firstSeen, hash });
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
  return collection(DEPOSITO_LISTINGS).find({}, { projection: { _id: 0, listingId: 1, hash: 1, firstSeen: 1, lastSeen: 1 }, maxTimeMS: 30_000 }).toArray() as unknown as Promise<Known[]>;
}

export async function saveDepositos({ changed, same, gone }: DepositoChanges, meta: DepositoMeta, today: string): Promise<void> {
  const listings = collection(DEPOSITO_LISTINGS), metas = collection(DEPOSITO_METAS);
  await listings.createIndex({ listingId: 1 }, { unique: true });
  await listings.createIndex({ lastSeen: 1 });
  await metas.createIndex({ key: 1 }, { unique: true });
  for (let at = 0; at < changed.length; at += BATCH) {
    await listings.bulkWrite(changed.slice(at, at + BATCH).map((row) => ({ replaceOne: { filter: { listingId: row.listingId }, replacement: row, upsert: true } })), { ordered: false });
  }
  if (same.length) await listings.updateMany({ listingId: { $in: same } }, { $set: { lastSeen: today } });
  if (gone.length) await listings.deleteMany({ listingId: { $in: gone } });
  await metas.replaceOne({ key: DEPOSITO_META_KEY }, { key: DEPOSITO_META_KEY, ...meta }, { upsert: true });
}
