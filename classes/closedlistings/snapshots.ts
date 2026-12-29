// The whole row of an advert on its way out, one collection per directory: what a sold page draws with
// the same cards, filters and quick view as the directory it left. A row here is only a copy; it is
// told once it carries `closed` (docs/app/AVISOS_VENDIDOS.md).
import { appConnection } from "../appdb";
import { CLOSED_COLLECTION } from "./store";
import type { ClosedRubro } from "./types";

type Row = Record<string, any>;

/** Which collection holds each directory's copies, and the field its pages know a row by. */
export const CLOSED_SNAPSHOTS = {
  computadoras: { collection: "computerclosed", field: "slug" },
  alquileres: { collection: "rentalclosed", field: "key" },
  viviendas: { collection: "propertysaleclosed", field: "key" },
  autos: { collection: "carclosed", field: "key" },
  motos: { collection: "motoclosed", field: "key" },
  equipar: { collection: "equiparclosed", field: "listingId" },
  movilidad: { collection: "movilidadclosed", field: "listingId" },
  cortadoras: { collection: "cortacespedclosed", field: "listingId" },
  repuestos: { collection: "carpartclosed", field: "listingId" },
} as const satisfies Record<ClosedRubro, { collection: string; field: string }>;
/** The directories that write Marketplace's id as `fb-<item>`; the others write `fb:<item>`. */
const DASHED: readonly ClosedRubro[] = ["autos", "motos", "computadoras", "repuestos"];

/**
 * PURE. The id a directory gives the advert `closedlistings` calls `closedId`. Null for a rental: its
 * copy is a property, known by the adverts it was made from (`advertIds`).
 */
export function copyIdOf(rubro: ClosedRubro, closedId: string): string | null {
  if (rubro === "alquileres") return null;
  if (rubro === "viviendas") return closedId.replace(/^sale:([a-z]+):(\d+)$/, "$1-$2");
  return DASHED.includes(rubro) ? closedId.replace(/^fb:/, "fb-") : closedId;
}

/** Longer than the window a sold page shows: a copy can wait weeks for its portal's answer. */
export const CLOSED_SNAPSHOT_DAYS = 90;
const BATCH = 500;

/** Keeps the rows whole. The same advert leaving again replaces its earlier copy, `closed` included. */
export async function keepClosedRows(rubro: ClosedRubro, rows: readonly Row[], now: Date): Promise<number> {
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
export async function keptAlready(rubro: ClosedRubro, ids: readonly string[]): Promise<Set<string>> {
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

/**
 * The closed adverts of a directory that have no copy yet, the ones their publisher spoke about first.
 * Whoever knows how to build that directory's row makes the copy, `max` at a time. `justClosed`: the ones
 * the hourly list may not have yet (`readClosedNow`); they go first, their page has just lost its row.
 */
export async function wantedCopies(rubro: Exclude<ClosedRubro, "alquileres">, max: number, justClosed: ReadonlyArray<{ id: string }> = []): Promise<string[]> {
  const told = await appConnection().db!.collection(CLOSED_COLLECTION)
    .find({ rubro }, { projection: { _id: 0, id: 1 }, maxTimeMS: 30_000 })
    .sort({ certain: -1, since: -1 })
    .toArray();
  const ids = [...new Set([...justClosed, ...told].flatMap(row => copyIdOf(rubro, String(row.id)) ?? []))];
  const kept = await keptAlready(rubro, ids);
  return ids.filter(id => !kept.has(id)).slice(0, max);
}

/**
 * Keeps what could be built of `wanted`. The rest (a price that cannot be, a row already deleted) leaves
 * a mark no page reads, so the next run spends its turn on others.
 */
export async function keepWanted(rubro: Exclude<ClosedRubro, "alquileres">, wanted: readonly string[], rows: readonly Row[], now: Date): Promise<{ kept: number; unbuilt: number }> {
  const { field } = CLOSED_SNAPSHOTS[rubro];
  const asked = new Set(wanted);
  const built = rows.filter(row => asked.has(String(row[field])));
  const done = new Set(built.map(row => String(row[field])));
  const unbuilt = wanted.filter(id => !done.has(id));
  await keepClosedRows(rubro, [...built, ...unbuilt.map(id => ({ [field]: id, unbuilt: true }))], now);
  return { kept: built.length, unbuilt: unbuilt.length };
}
