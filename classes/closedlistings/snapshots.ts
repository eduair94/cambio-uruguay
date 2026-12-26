// The whole row of an advert on its way out, one collection per directory: what a sold page draws with
// the same cards, filters and quick view as the directory it left. A row here is only a copy; it is
// told once it carries `closed` (docs/app/AVISOS_VENDIDOS.md).
import { appConnection } from "../appdb";

type Row = Record<string, any>;

/** Which collection holds each directory's copies, and the field its pages know a row by. */
export const CLOSED_SNAPSHOTS = {
  alquileres: { collection: "rentalclosed", field: "key" },
} as const satisfies Record<string, { collection: string; field: string }>;
export type SnapshotRubro = keyof typeof CLOSED_SNAPSHOTS;

/** Longer than the window a sold page shows: a copy can wait weeks for its portal's answer. */
export const CLOSED_SNAPSHOT_DAYS = 90;
const BATCH = 500;

/** Keeps the rows whole. The same advert leaving again replaces its earlier copy, `closed` included. */
export async function keepClosedRows(rubro: SnapshotRubro, rows: readonly Row[], now: Date): Promise<number> {
  if (!rows.length) return 0;
  const { collection: name, field } = CLOSED_SNAPSHOTS[rubro];
  const collection = appConnection().db!.collection(name);
  await Promise.all([
    collection.createIndex({ [field]: 1 }, { unique: true }),
    collection.createIndex({ leftAt: 1 }, { expireAfterSeconds: CLOSED_SNAPSHOT_DAYS * 86_400 }),
  ]);
  for (let index = 0; index < rows.length; index += BATCH) {
    await collection.bulkWrite(
      rows.slice(index, index + BATCH).map(row => ({ replaceOne: { filter: { [field]: row[field] }, replacement: { ...row, leftAt: now }, upsert: true } })),
      { ordered: false },
    );
  }
  return rows.length;
}

/** The ones already kept, of these. */
export async function keptAlready(rubro: SnapshotRubro, ids: readonly string[]): Promise<Set<string>> {
  const { collection, field } = CLOSED_SNAPSHOTS[rubro];
  const kept = new Set<string>();
  for (let index = 0; index < ids.length; index += BATCH) {
    const rows = await appConnection().db!.collection(collection)
      .find({ [field]: { $in: ids.slice(index, index + BATCH) } }, { projection: { _id: 0, [field]: 1 }, maxTimeMS: 30_000 })
      .toArray();
    for (const row of rows) kept.add(String(row[field]));
  }
  return kept;
}
