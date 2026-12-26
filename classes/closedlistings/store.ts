// `closedlistings` (public rows) and `closedlistingmetas` (counts), APP DB.
import { createHash } from "crypto";
import { appConnection } from "../appdb";
import { countClosed } from "./build";
import type { ClosedListing } from "./types";

export const CLOSED_COLLECTION = "closedlistings";
export const CLOSED_META_COLLECTION = "closedlistingmetas";
const META_KEY = "uy";

const hashOf = (row: ClosedListing): string => createHash("sha1").update(JSON.stringify(row)).digest("hex").slice(0, 16);

/** PURE. What to write and what to delete so that one part's rows are `rows`, plus the stored ones in `keep`. */
export function closedChanges(rows: readonly ClosedListing[], stored: ReadonlyMap<string, string>, keep: ReadonlySet<string> = new Set()): { upserts: Array<ClosedListing & { hash: string }>; deletes: string[] } {
  const next = new Map(rows.map(row => [row.id, { ...row, hash: hashOf(row) }]));
  return {
    upserts: [...next.values()].filter(row => stored.get(row.id) !== row.hash),
    deletes: [...stored.keys()].filter(id => !next.has(id) && !keep.has(id)),
  };
}

/**
 * A read that vouches for less than half of what is published is a source that failed, not a market
 * that came back on sale. Small numbers move freely.
 */
export const looksThin = (standing: number, stored: number): boolean => stored >= 200 && standing < stored * 0.5;

export interface PartResult {
  part: ClosedListing["part"];
  rows: number;
  written: number;
  deleted: number;
  thin: boolean;
}

export async function savePart(part: ClosedListing["part"], rows: readonly ClosedListing[], options: { dryRun: boolean; keep?: ReadonlySet<string> }): Promise<PartResult> {
  const collection = appConnection().db!.collection(CLOSED_COLLECTION);
  if (!options.dryRun) {
    await Promise.all([
      collection.createIndex({ id: 1 }, { unique: true }),
      collection.createIndex({ certain: -1, since: -1, id: 1 }),
      collection.createIndex({ since: -1, id: 1 }),
      collection.createIndex({ rubro: 1, certain: -1, since: -1, id: 1 }),
      collection.createIndex({ rubro: 1, since: -1, id: 1 }),
      collection.createIndex({ state: 1, since: -1, id: 1 }),
      collection.createIndex({ part: 1 }),
    ]);
  }
  const stored = new Map((await collection.find({ part }, { projection: { _id: 0, id: 1, hash: 1 } }).toArray()).map(row => [String(row.id), String(row.hash)]));
  const { upserts, deletes } = closedChanges(rows, stored, options.keep);
  // Kept rows are vouched for by their source, so they are not missing.
  const thin = looksThin(stored.size - deletes.length, stored.size);
  const result = { part, rows: rows.length, written: upserts.length, deleted: deletes.length, thin };
  if (options.dryRun || thin) return result;
  for (let index = 0; index < upserts.length; index += 1_000) {
    await collection.bulkWrite(upserts.slice(index, index + 1_000).map(row => ({ replaceOne: { filter: { id: row.id }, replacement: row, upsert: true } })), { ordered: false });
  }
  for (let index = 0; index < deletes.length; index += 1_000) await collection.deleteMany({ part, id: { $in: deletes.slice(index, index + 1_000) } });
  return result;
}

/** A rental the Facebook half now tells: the portals' row of the same advert goes at once, not at the next daily read. */
export async function dropToldElsewhere(ids: ReadonlySet<string>): Promise<void> {
  if (ids.size) await appConnection().db!.collection(CLOSED_COLLECTION).deleteMany({ part: "portales", id: { $in: [...ids] } });
}

/**
 * The counts the page and the directories' links show, taken from what is stored. `answered`: the portals
 * that answered as usual in this run; classes/freshness reports one that stops. `pages`: what each
 * directory's sold page holds (./stamp.ts); null keeps what was there.
 */
export async function saveClosedMeta(now: Date, answered: readonly string[], pages: Readonly<Record<string, unknown>> | null): Promise<Record<string, unknown>> {
  const db = appConnection().db!;
  const rows = (await db.collection(CLOSED_COLLECTION).find({}, { projection: { _id: 0, rubro: 1, state: 1 } }).toArray()) as unknown as ClosedListing[];
  const meta = { key: META_KEY, generatedAt: now.toISOString(), total: rows.length, counts: countClosed(rows), ...(pages ? { pages } : {}) };
  await db.collection(CLOSED_META_COLLECTION).updateOne({ key: META_KEY }, { $set: { ...meta, ...Object.fromEntries(answered.map(portal => [`answeredAt.${portal}`, meta.generatedAt])) } }, { upsert: true });
  return meta;
}
