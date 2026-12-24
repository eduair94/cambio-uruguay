// Reading and writing the monopatines/bicicletas catalogue in the APP database.
//
// Same two properties classes/equipar/store.ts protects, for the same reasons:
//   * An item that vanished from the market is NOT deleted. Its price history is the only record of
//     what a scooter used to cost here, and a category can go quiet for a day for reasons that have
//     nothing to do with whether it still exists.
//   * A thin run never overwrites a good one (enforced by the caller, sync_movilidad.ts — this module
//     just does the read/write).
//
// The store-SNAPSHOT mechanics (merge, row-trimming, size check) are reused as-is from
// classes/equipar/storeSnapshot.ts rather than copied: those functions are already generic over
// `RetailListing[]` and carry no equipar-specific identifier beyond a Mongo key, which this file
// supplies its own value for. Duplicating that module would only risk the two domains drifting on
// the SAME merge rule; importing it means a fix there is a fix here too.
import { MovilidadItemModel } from "../models/MovilidadItem";
import { MovilidadListingModel } from "../models/MovilidadListing";
import { repairStoredFacebookCurrency } from "../retail/fbCurrencyStore";
import { repairStoredFacebookTitles } from "../retail/fbTitleStore";
import { MovilidadMetaModel } from "../models/MovilidadMeta";
import { MovilidadStoreSnapshotModel } from "../models/MovilidadStoreSnapshot";
import type { RetailListing } from "../retail/types";
import { equiparListingPruneCutoff, equiparListingUpsert } from "../equipar/store";
import type { EquiparListingRow } from "../equipar/listings";
import { settleStoredPriceFlags } from "../equipar/priceFlags";
import { loadStoredUsed, type StoredUsedRow } from "../equipar/usedMarket";
import { storeSnapshotBytes, storeSnapshotRows, STORE_SNAPSHOT_MAX_BYTES } from "../equipar/storeSnapshot";
import type { EquiparItem } from "../equipar/types";
import type { MovilidadMeta } from "./types";
import { appConnection } from "../appdb";
import type { StoredFicha } from "./specs/enrich";

/** Colección privada de fichas leídas (`sync_movilidad_specs.ts`). Nunca sale a una API. */
export const MOVILIDAD_SPECS_COLLECTION = "movilidadspecs";

/**
 * Las fichas guardadas con dato para esos avisos. Una lectura que falló después de una buena no
 * borra la buena (el job guarda la falla aparte), así que alcanza con pedir `specs` no nulo.
 */
export type StoredFichaMap = Map<string, StoredFicha>;

export async function loadFichaByListingId(ids: readonly string[]): Promise<Map<string, StoredFicha>> {
  if (!ids.length) return new Map();
  const rows = (await appConnection()
    .collection(MOVILIDAD_SPECS_COLLECTION)
    .find(
      { listingId: { $in: [...ids] }, specs: { $ne: null } },
      { projection: { _id: 0, listingId: 1, specs: 1, brand: 1, model: 1 } }
    )
    .toArray()) as unknown as StoredFicha[];
  return new Map(rows.map((row) => [row.listingId, row]));
}

export const MOVILIDAD_META_KEY = "movilidad-electrica-uruguay";
export const MOVILIDAD_STORE_SNAPSHOT_KEY = "movilidad-store-listings";

export interface StoredHistoryPoint {
  date: string;
  newMedian: number | null;
  usedMedian: number | null;
}

export interface PreviousItem {
  firstSeen: string;
  history: StoredHistoryPoint[];
}

export async function loadPreviousItems(): Promise<Map<string, PreviousItem>> {
  const rows = (await MovilidadItemModel.find({})
    .select({ key: 1, firstSeen: 1, history: 1 })
    .lean()) as unknown as Array<{ key: string; firstSeen: string; history?: StoredHistoryPoint[] }>;
  return new Map(rows.map((row) => [row.key, { firstSeen: row.firstSeen, history: row.history ?? [] }]));
}

export async function countStoredItems(): Promise<number> {
  return MovilidadItemModel.countDocuments({});
}

/** When the catalogue the pages show was last written. */
export async function loadPublishedAt(): Promise<string | null> {
  const meta = await MovilidadMetaModel.findOne({ key: MOVILIDAD_META_KEY }).select({ generatedAt: 1 }).lean();
  return (meta as { generatedAt?: string } | null)?.generatedAt ?? null;
}

/** Keeps at most a year of daily points; older ones stop telling us anything new. */
const trimHistory = (history: StoredHistoryPoint[]): StoredHistoryPoint[] => history.slice(-365);

export function withHistory(
  items: readonly EquiparItem[],
  previous: ReadonlyMap<string, PreviousItem>,
  today: string
): Array<EquiparItem & { firstSeen: string; lastSeen: string; history: StoredHistoryPoint[] }> {
  return items.map((item) => {
    const before = previous.get(item.key);
    const history = trimHistory([
      ...(before?.history ?? []).filter((point) => point.date !== today),
      {
        date: today,
        newMedian: item.newBand?.median ?? null,
        usedMedian: item.usedBand?.median ?? null,
      },
    ]);
    return { ...item, firstSeen: before?.firstSeen ?? today, lastSeen: today, history };
  });
}

export async function saveMovilidadCatalog(
  items: ReadonlyArray<EquiparItem & { firstSeen: string; lastSeen: string; history: StoredHistoryPoint[] }>,
  meta: MovilidadMeta
): Promise<void> {
  if (items.length) {
    await MovilidadItemModel.bulkWrite(
      items.map((item) => ({
        updateOne: {
          filter: { key: item.key },
          // Cast: mongoose types `$set` as a dotted-path map, which a whole typed document does not
          // structurally satisfy even though replacing every field is exactly the intent.
          update: { $set: item as unknown as Record<string, unknown> },
          upsert: true,
        },
      })) as any,
      { ordered: false }
    );
  }
  await MovilidadMetaModel.updateOne(
    { key: MOVILIDAD_META_KEY },
    { $set: { ...meta, key: MOVILIDAD_META_KEY } },
    { upsert: true }
  );
}

/**
 * Writes the daily run's store listings for the hourly run. Returns the measured size in bytes, or
 * null-ish `saved: false` above {@link STORE_SNAPSHOT_MAX_BYTES} — the previous snapshot is kept
 * rather than risking a failed 16 MB write.
 */
export async function saveStoreSnapshot(
  listings: readonly RetailListing[],
  generatedAt: string
): Promise<{ bytes: number; saved: boolean }> {
  const rows = storeSnapshotRows(listings);
  const bytes = storeSnapshotBytes(rows);
  if (bytes > STORE_SNAPSHOT_MAX_BYTES) return { bytes, saved: false };
  await MovilidadStoreSnapshotModel.updateOne(
    { key: MOVILIDAD_STORE_SNAPSHOT_KEY },
    { $set: { key: MOVILIDAD_STORE_SNAPSHOT_KEY, generatedAt, listings: rows } },
    { upsert: true }
  );
  return { bytes, saved: true };
}

/** The daily run's store listings, or null when there is none yet. */
export async function loadStoreSnapshot(): Promise<{ generatedAt: string; listings: RetailListing[] } | null> {
  const row = (await MovilidadStoreSnapshotModel.findOne({ key: MOVILIDAD_STORE_SNAPSHOT_KEY })
    .select({ generatedAt: 1, listings: 1 })
    .lean()) as unknown as { generatedAt: string; listings?: RetailListing[] } | null;
  return row ? { generatedAt: row.generatedAt, listings: row.listings ?? [] } : null;
}

/** La marca final de precio bajo, sobre el directorio entero (classes/equipar/priceFlags.ts). */
export const settleMovilidadPriceFlags = <T extends EquiparListingRow>(
  rows: readonly T[],
  today: string
): Promise<{ rows: T[]; changed: number }> => settleStoredPriceFlags(MovilidadListingModel, rows, today);

/** Los usados de las últimas corridas, para completar ese lado de cada ítem (classes/equipar/usedMarket.ts). */
export const loadMovilidadUsed = (nowMs: number): Promise<StoredUsedRow[]> => loadStoredUsed(MovilidadListingModel, nowMs);

/** Upserts in batches, like equipar's — one bulkWrite with thousands of ops is a needless risk. */
const LISTING_BATCH = 500;

/**
 * Escribe una fila por aviso para el directorio con filtros de las dos páginas y poda lo que no se
 * ve hace {@link EQUIPAR_LISTING_KEEP_DAYS} días.
 *
 * El upsert y el corte de poda se IMPORTAN de equipar en vez de copiarse: son la misma regla
 * ("todo se reescribe salvo `firstSeen`, que sólo escribe el insert") y un arreglo allá tiene que
 * ser un arreglo acá. Lo único propio es la colección.
 */
export async function saveMovilidadListings(
  rows: readonly EquiparListingRow[],
  today: string
): Promise<{ written: number; pruned: number }> {
  let written = 0;
  for (let at = 0; at < rows.length; at += LISTING_BATCH) {
    const batch = rows.slice(at, at + LISTING_BATCH).map(equiparListingUpsert);
    await MovilidadListingModel.bulkWrite(batch as any, { ordered: false });
    written += batch.length;
  }
  const pruned = await MovilidadListingModel.deleteMany({ lastSeen: { $lt: equiparListingPruneCutoff(today) } });
  return { written, pruned: pruned.deletedCount ?? 0 };
}

/**
 * Stored Marketplace rows that the run did not read again but that are dollars by the same rule
 * (classes/retail/fbCurrency.ts): rewritten in place, so a misread row does not wait for its window.
 */
export const repairMovilidadListingsCurrency = (
  reference: ReadonlyMap<string, number>,
  usdUyu: number,
  today: string
): Promise<number> => repairStoredFacebookCurrency(MovilidadListingModel, reference, usdUyu, equiparListingPruneCutoff(today));

/** Stored Marketplace titles that still carry a contact (classes/retail/fbTitleStore.ts), cleaned in place. */
export const repairMovilidadListingsTitles = (today: string): Promise<number> =>
  repairStoredFacebookTitles(MovilidadListingModel, equiparListingPruneCutoff(today));
