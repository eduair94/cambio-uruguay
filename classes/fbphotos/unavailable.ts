// One verdict on "is this Facebook item still on offer" for every reader and publisher: the
// publishers drop what is sold, reserved or paused, and the card readers record what a search card
// states outright. The verdict itself lives in `fbitemphotos` (written by the photo job's page
// reads and, for the two states a card can prove, by `recordFacebookAvailability`).
import type { FacebookItemState } from "../facebook/item";
import { FbItemPhotoModel } from "../models/FbItemPhoto";
import { facebookItemIdOfRow } from "./sources";
import { UNAVAILABLE_FACEBOOK_STATES, effectiveState } from "./state";
import { type ListingRowCollection, markListingRows, markListingRowsIn } from "./store";

export type UnavailableState = Exclude<FacebookItemState, "live">;

export interface UnavailableItem {
  state: UnavailableState;
  /** ISO instant of the first read that saw this state; null on a document read before it was recorded. */
  since: string | null;
}

const errorName = (error: unknown): string => String((error as Error)?.name || "Error");

/**
 * Every Facebook item known not to be on offer, by id. A failed read is "no unavailable ids" for
 * the run, never a reason to publish an empty directory: the caller keeps what it had.
 */
export async function loadFacebookUnavailable(): Promise<Map<string, UnavailableItem>> {
  try {
    const docs = (await FbItemPhotoModel.find(
      // Legacy documents only carry `gone`, and read as paused (effectiveState).
      { $or: [{ state: { $in: [...UNAVAILABLE_FACEBOOK_STATES] } }, { gone: true, state: null }] },
      { _id: 0, id: 1, state: 1, stateSince: 1, gone: 1 },
    )
      .maxTimeMS(30_000)
      .lean()) as unknown as Array<{ id?: string; state?: FacebookItemState | null; stateSince?: string | null; gone?: boolean }>;
    const unavailable = new Map<string, UnavailableItem>();
    for (const doc of docs) {
      const state = effectiveState(doc);
      if (doc.id && state !== "live") unavailable.set(doc.id, { state, since: doc.stateSince ?? null });
    }
    return unavailable;
  } catch (error) {
    // Only the error class: a driver message can carry the connection string.
    console.log(`[fb-unavailable] sin estados: ${errorName(error)}`);
    return new Map();
  }
}

/**
 * Takes out the rows of unavailable Facebook items. `idOf` is how a row says which Facebook item
 * it is (null for anything else, which is always kept): the default reads the id the way every
 * directory stores it.
 */
export function dropUnavailableFacebook<T>(
  rows: readonly T[],
  unavailable: ReadonlyMap<string, unknown>,
  idOf: (row: T) => string | null = row => facebookItemIdOfRow(row as Record<string, unknown>),
): { kept: T[]; dropped: number; droppedIds: string[] } {
  if (!unavailable.size) return { kept: [...rows], dropped: 0, droppedIds: [] };
  const droppedIds = new Set<string>();
  const kept = rows.filter(row => {
    const id = idOf(row);
    if (!(id && unavailable.has(id))) return true;
    droppedIds.add(id);
    return false;
  });
  return { kept, dropped: rows.length - kept.length, droppedIds: [...droppedIds] };
}

/**
 * After a publisher of rows that outlive a harvest (equipar, movilidad, cortadoras) saved what it
 * kept — saving unmarks those rows, see `equiparListingUpsert` — this marks the rows it dropped with
 * the verdict that dropped them. Together the two re-assert the verdict on every row of the harvest
 * each run, so a mark the photo job failed to write, or wrote out of order with a card reader, is
 * repaired within one run in either direction. Never throws: the directory is already saved.
 */
export async function markDroppedFacebookRows(
  collection: ListingRowCollection,
  droppedIds: readonly string[],
  unavailable: ReadonlyMap<string, UnavailableItem>,
): Promise<number> {
  const marks = droppedIds.flatMap(id => {
    const item = unavailable.get(id);
    return item ? [{ id, mark: { state: item.state, since: item.since } }] : [];
  });
  try {
    return await markListingRowsIn(collection, marks);
  } catch (error) {
    console.log(`[fb-unavailable] no se pudieron marcar las filas sacadas de ${collection}: ${errorName(error)}`);
    return 0;
  }
}

/**
 * What a search card proves: only the flags it states outright. A card that is merely not live is
 * not recorded (search results drop for many reasons). Sold wins over reserved, as on the page.
 */
export function availabilityFromCard(card: { isSold?: boolean; isPending?: boolean }): "sold" | "reserved" | null {
  if (card.isSold) return "sold";
  if (card.isPending) return "reserved";
  return null;
}

/**
 * Records what a reader saw of an item in `fbitemphotos`, and marks (or unmarks) its rows in the
 * directories that keep them when the state changed. A card only proves sold and reserved. It
 * never throws: a reader must not break because the verdict could not be written, and the photo
 * job's own read of the page says the same thing later.
 */
export async function recordFacebookAvailability(id: string, state: FacebookItemState, source: "page" | "card", at: string): Promise<void> {
  if (source === "card" && state !== "sold" && state !== "reserved") return;
  try {
    const gone = state !== "live";
    // `stateSince` moves only with the state: the first update matches only a document in another state.
    const changed = await FbItemPhotoModel.updateOne({ id, state: { $ne: state } }, { $set: { state, stateSince: at, gone } });
    // An item no read has reached yet gets its document here, already carrying the state.
    const created = await FbItemPhotoModel.updateOne(
      { id },
      { $setOnInsert: { id, state, stateSince: at, gone, found: false, readAt: null, failures: 0, photos: [] } },
      { upsert: true },
    );
    const stateChanged = changed.modifiedCount > 0 || (created.upsertedCount > 0 && gone);
    if (stateChanged) await markListingRows(id, state === "live" ? null : { state, since: at });
  } catch (error) {
    console.log(`[fb-unavailable] no se pudo anotar ${id}: ${errorName(error)}`);
  }
}
