// `directoryviewdays` (written by the app on each visit, and once here from Google Analytics) and
// `directoryviewsnapshots` (one document per directory, what the pages read). APP DB.
import { appConnection } from "../appdb";
import { visitDocId, type ViewDay, type ViewDirectory, type ViewSnapshot } from "./types";

export const DAYS_COLLECTION = "directoryviewdays";
export const SNAPSHOT_COLLECTION = "directoryviewsnapshots";
export const META_KEY = "run";

export async function ensureIndexes(): Promise<void> {
  const db = appConnection().db!;
  await Promise.all([
    db.collection(DAYS_COLLECTION).createIndex({ directory: 1, item: 1, day: 1 }),
    db.collection(DAYS_COLLECTION).createIndex({ day: 1 }),
    db.collection(SNAPSHOT_COLLECTION).createIndex({ key: 1 }, { unique: true }),
    db.collection("directoryviewseen").createIndex({ at: 1 }, { expireAfterSeconds: 2 * 86_400 }),
  ]);
}

export async function readDays(from: string): Promise<ViewDay[]> {
  return (await appConnection().db!.collection(DAYS_COLLECTION)
    .find({ day: { $gte: from } }, { projection: { _id: 0, directory: 1, item: 1, day: 1, visits: 1, exits: 1, src: 1 }, maxTimeMS: 30_000 })
    .toArray()) as unknown as ViewDay[];
}

/** The oldest ranking compares two windows of 90 days: nothing reads a day before that. */
export async function pruneDays(before: string): Promise<void> {
  await appConnection().db!.collection(DAYS_COLLECTION).deleteMany({ day: { $lt: before } });
}

/** Sets and never adds: reading the same report again cannot count anyone twice. */
export async function writeSeed(days: readonly ViewDay[]): Promise<void> {
  const collection = appConnection().db!.collection(DAYS_COLLECTION);
  for (let index = 0; index < days.length; index += 1_000) {
    await collection.bulkWrite(
      days.slice(index, index + 1_000).map(({ directory, item, day, visits }) => ({
        updateOne: { filter: { _id: visitDocId(directory, day, item) as never }, update: { $set: { directory, item, day, visits, src: "ga4" } }, upsert: true },
      })),
      { ordered: false },
    );
  }
}

export interface ViewMeta {
  /** First day the site counted by itself: the days before it are Google Analytics'. */
  ownSince?: string;
  seededAt?: string;
}

export async function readMeta(): Promise<ViewMeta> {
  return ((await appConnection().db!.collection(SNAPSHOT_COLLECTION).findOne({ key: META_KEY }, { projection: { _id: 0 } })) ?? {}) as ViewMeta;
}

export async function saveMeta(meta: ViewMeta & { generatedAt?: string }): Promise<void> {
  await appConnection().db!.collection(SNAPSHOT_COLLECTION).updateOne({ key: META_KEY }, { $set: meta }, { upsert: true });
}

export async function storedSnapshot(directory: ViewDirectory): Promise<{ listed: number; generatedAt: string } | null> {
  const stored = await appConnection().db!.collection(SNAPSHOT_COLLECTION).findOne({ key: directory }, { projection: { _id: 0, listed: 1, generatedAt: 1 } });
  return stored ? { listed: Number(stored.listed) || 0, generatedAt: String(stored.generatedAt) } : null;
}

export async function saveSnapshot(snapshot: ViewSnapshot): Promise<void> {
  await appConnection().db!.collection(SNAPSHOT_COLLECTION).replaceOne({ key: snapshot.directory }, { key: snapshot.directory, ...snapshot }, { upsert: true });
}
