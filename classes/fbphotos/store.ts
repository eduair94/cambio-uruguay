// Reading the directories and writing `fbitemphotos` (APP DB).
import { appConnection } from "../appdb";
import type { FacebookItem, FacebookItemState } from "../facebook/item";
import { facebookItemGone, facebookItemState } from "../facebook/item";
import { FbItemPhotoModel } from "../models/FbItemPhoto";
import { rentalDescription } from "../rentals/details";
import { retryDelayDays, type QueueDoc } from "./queue";
import type { SoldListState } from "./soldPlan";
import { effectiveState } from "./state";
import { FB_DIRECTORY_SOURCES, FB_OFFER_PROJECTION, FB_ROW_PROJECTION, facebookSourceFilter, facebookSourceRows, mergeListed } from "./sources";
import type { FbItemPhotoDocument, ListedItem, StoredPhoto } from "./types";

const META = "fbitemphotometas";

/** Every Facebook item the directories publish now, and how many sources answered. */
export async function loadListedItems(now: Date): Promise<{ listed: Map<string, ListedItem>; failedSources: string[] }> {
  const db = appConnection().db!;
  const rows: Array<{ tier: number; row: Record<string, unknown> }> = [];
  const failedSources: string[] = [];
  for (const source of FB_DIRECTORY_SOURCES) {
    const projection = source.offers ? FB_OFFER_PROJECTION : FB_ROW_PROJECTION;
    try {
      const found = await db.collection(source.collection).find(facebookSourceFilter(source, now), { projection, maxTimeMS: 60_000 }).toArray();
      for (const doc of found) for (const row of facebookSourceRows(source, doc, now)) rows.push({ tier: source.tier, row });
    } catch {
      failedSources.push(source.collection);
    }
  }
  return { listed: mergeListed(rows), failedSources };
}

export async function loadQueueDocs(): Promise<Map<string, QueueDoc & { photos: StoredPhoto[]; failures: number }>> {
  const docs = (await FbItemPhotoModel.find({}, { _id: 0, id: 1, readAt: 1, found: 1, gone: 1, state: 1, stateSince: 1, nextTryAt: 1, requestedAt: 1, photos: 1, failures: 1, soldReadAt: 1 })
    .maxTimeMS(60_000)
    .lean()) as unknown as Array<QueueDoc & { photos?: StoredPhoto[] | null; failures?: number | null }>;
  return new Map(docs.map(doc => [doc.id, withQueueDefaults(doc)]));
}

/**
 * A document the app created (a visitor opened an advert nobody had read) has no `photos`, and a lean
 * read does not fill it. From 2026-12-30 to 31 the first such advert found sold or reserved ended every
 * run with a TypeError, and it was at the head of the queue again 15 minutes later.
 */
export function withQueueDefaults<T extends { photos?: StoredPhoto[] | null; failures?: number | null }>(doc: T): T & { photos: StoredPhoto[]; failures: number } {
  return { ...doc, photos: doc.photos ?? [], failures: doc.failures ?? 0 };
}

/** The seller's sanitized text of an advert, as the photo job last read it. */
export interface ItemText {
  title: string | null;
  description: string;
  readAt: string;
}

/** The texts of these items that are on offer: for the directories that did not open the page themselves. */
export async function loadItemTexts(ids: readonly string[]): Promise<Map<string, ItemText>> {
  const out = new Map<string, ItemText>();
  for (let index = 0; index < ids.length; index += 5_000) {
    const docs = (await FbItemPhotoModel.find(
      { id: { $in: ids.slice(index, index + 5_000) }, found: true, state: "live", description: { $ne: null } },
      { _id: 0, id: 1, title: 1, description: 1, readAt: 1 },
    )
      .maxTimeMS(60_000)
      .lean()) as unknown as Array<Pick<FbItemPhotoDocument, "id" | "title" | "description" | "readAt">>;
    for (const { id, title, description, readAt } of docs) if (description && readAt) out.set(id, { title: title ?? null, description, readAt });
  }
  return out;
}

/**
 * The copied photos of these items, as bucket names in gallery order: what a job that LOOKS at the
 * photos reads (the computers directory reads specs off them). Only items on offer whose page was
 * read; an item without photos is absent.
 */
export async function loadItemPhotos(ids: readonly string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  for (let index = 0; index < ids.length; index += 2_000) {
    const docs = (await FbItemPhotoModel.find({ id: { $in: ids.slice(index, index + 2_000) }, found: true }, { _id: 0, id: 1, state: 1, gone: 1, "photos.name": 1 })
      .maxTimeMS(60_000)
      .lean()) as unknown as Array<Pick<FbItemPhotoDocument, "id" | "state" | "gone"> & { photos?: Array<{ name?: string }> }>;
    for (const doc of docs) {
      if (effectiveState(doc) !== "live") continue;
      const names = (doc.photos ?? []).map(photo => photo.name).filter((name): name is string => !!name);
      if (names.length) out.set(doc.id, names);
    }
  }
  return out;
}

/** What the document says before this read: the failed reads in a row. */
export interface PreviousRead {
  failures: number;
  /** It was already sold: an advert deleted since then was still sold. */
  sold?: boolean;
  /** The page showed photos and none could be copied (the network, the bucket). */
  photosLost?: boolean;
}

/**
 * What one read leaves in the document, given what the document said before it. The date the state
 * began is not decided here but by `saveRead`, against what is stored at the moment of the write.
 */
export function readUpdate(
  item: FacebookItem,
  photos: StoredPhoto[] | null,
  previous: PreviousRead,
  now: Date,
): Partial<FbItemPhotoDocument> {
  const state = facebookItemState(item);
  const gone = facebookItemGone(item);
  // A page without the listing, or a live listing whose photos could not be copied, is a failure:
  // it is read again later and what an earlier read stored stays, the state included.
  if (state === null || (!gone && photos === null)) {
    return { readAt: item.readAt, found: false, ...retry(previous.failures, now) };
  }
  // The page of an advert that is no longer available carries nothing about it: what earlier reads
  // stored (title, text, photos) stays, and only the state moves.
  if (state === "removed" && previous.sold) return { readAt: item.readAt, soldReadAt: item.readAt, failures: 0, nextTryAt: null };
  if (state === "removed") return { readAt: item.readAt, gone, state, failures: 0, nextTryAt: null };
  const brand = item.attributes.find(attribute => /^(?:marca|brand)$/i.test(attribute.name))?.label ?? null;
  return {
    readAt: item.readAt,
    found: true,
    gone,
    state,
    // By code point: a UTF-16 slice can keep half of an emoji, which the notice would print as garbage.
    title: item.title ? Array.from(item.title).slice(0, 120).join("") : null,
    ...(photos ? { photos } : {}),
    description: rentalDescription(item.description ?? "", 2_000) || null,
    condition: item.condition,
    conditionLabel: item.conditionLabel,
    brand,
    ...(state === "sold" && previous.photosLost ? retry(previous.failures, now) : { failures: 0, nextTryAt: null, ...(state === "sold" ? { soldReadAt: item.readAt } : {}) }),
  };
}

/** A sold advert is opened once for its photos: a copy that failed does not spend that turn. */
function retry(before: number, now: Date): Pick<FbItemPhotoDocument, "failures" | "nextTryAt"> {
  const failures = before + 1;
  return { failures, nextTryAt: new Date(now.getTime() + retryDelayDays(failures) * 86_400_000).toISOString() };
}

/** A state a read moved the document out of, and the date the new one began. */
export interface StateMove {
  before: FacebookItemState;
  since: string;
}

/**
 * Saves one read. The state goes in a second, conditional write that matches only a document in
 * another state (or one without a date), so `stateSince` moves only when the STORED state changes:
 * a card reader that recorded the same state while this run was reading keeps its date, and the
 * watcher gets one event, not two (`<id>~<state>~<stateSince>` is the event id). Returns the state
 * the document was in when it moved, read from the document itself and not from the run's
 * snapshot, or null when the read changed no state (a failed read, or the same state again).
 */
export async function saveRead(id: string, update: Partial<FbItemPhotoDocument>, now: Date): Promise<StateMove | null> {
  const { state, gone, stateSince: _decidedHere, ...rest } = update;
  await FbItemPhotoModel.updateOne({ id }, { $set: rest, $setOnInsert: { id } }, { upsert: true });
  if (!state) return null;
  const since = now.toISOString();
  const before = (await FbItemPhotoModel.findOneAndUpdate(
    { id, $or: [{ state: { $ne: state } }, { stateSince: null }] },
    { $set: { state, gone, stateSince: since } },
    { projection: { _id: 0, state: 1, gone: 1 }, returnDocument: "before" },
  ).lean()) as { state?: FacebookItemState | null; gone?: boolean } | null;
  return before ? { before: effectiveState(before), since } : null;
}

export async function deleteDocs(ids: readonly string[]): Promise<void> {
  if (ids.length) await FbItemPhotoModel.deleteMany({ id: { $in: [...ids] } });
}

/** Empties the photos of records the prune keeps (their B2 files are already gone). */
export async function dropPhotos(ids: readonly string[]): Promise<void> {
  if (ids.length) await FbItemPhotoModel.updateMany({ id: { $in: [...ids] } }, { $set: { photos: [] } });
}

/**
 * The directories whose rows outlive a harvest, so a mark set now is what the API filters on until
 * the next one. The catalogs that are rebuilt whole (autos, motos, computadoras) get the verdict
 * from their publisher instead.
 */
export const LISTING_ROW_COLLECTIONS = ["equiparlistings", "movilidadlistings", "cortacespedlistings", "contenedorlistings", "tecnologialistings", "carpartlistings"] as const;

export type ListingRowCollection = (typeof LISTING_ROW_COLLECTIONS)[number];

export interface ListingRowMark {
  state: Exclude<FacebookItemState, "live">;
  /** Null only for a record read before the state was dated (a legacy `gone` one). */
  since: string | null;
}

/** How the row collections write the id of a Facebook row: `fb:<id>`, and `fb-<id>` in the car parts. */
const rowsOf = (id: string) => ({ listingId: { $in: [`fb:${id}`, `fb-${id}`] } });

/** The update for the rows of one item: the mark while it is unavailable, none once it is live. */
export function markListingRowsUpdate(mark: ListingRowMark | null): Record<string, unknown> {
  return mark ? { $set: { unavailable: { state: mark.state, since: mark.since } } } : { $unset: { unavailable: "" } };
}

/**
 * Marks (or unmarks) the directory rows of one Facebook item, so a sold item leaves the directory
 * within minutes and not at the next harvest. An id can be in more than one directory. Every
 * collection is tried even if one fails, and then the failure is thrown: the caller counts it.
 */
export async function markListingRows(id: string, mark: ListingRowMark | null): Promise<number> {
  const db = appConnection().db!;
  const update = markListingRowsUpdate(mark);
  let modified = 0;
  let failure: unknown = null;
  for (const name of LISTING_ROW_COLLECTIONS) {
    try {
      const result = await db.collection(name).updateMany(rowsOf(id), update);
      modified += result.modifiedCount;
    } catch (error) {
      failure ??= error;
    }
  }
  if (failure) throw failure;
  return modified;
}

/**
 * Marks the rows of several items in one directory, one bulk write: what a publisher uses to
 * re-assert the verdict on the rows it dropped from its harvest. Throws on failure.
 */
export async function markListingRowsIn(collection: ListingRowCollection, marks: ReadonlyArray<{ id: string; mark: ListingRowMark }>): Promise<number> {
  if (!marks.length) return 0;
  const ops = marks.map(({ id, mark }) => ({ updateMany: { filter: rowsOf(id), update: markListingRowsUpdate(mark) } }));
  const result = await appConnection().db!.collection(collection).bulkWrite(ops, { ordered: false });
  return result.modifiedCount;
}

/**
 * The Facebook items someone follows (`listing-watch` subscriptions, APP DB `rentalalerts`): they
 * are re-read daily and their records are never deleted. An unreachable collection reads as "nobody
 * watches" for this run: the watched lane waits, the rest of the run does not.
 */
export async function loadWatchedItemIds(): Promise<Set<string>> {
  try {
    const rows = await appConnection()
      .db!.collection("rentalalerts")
      .find({ kind: "listing-watch", active: true }, { projection: { _id: 0, "filters.item": 1 }, maxTimeMS: 30_000 })
      .toArray();
    const ids = new Set<string>();
    for (const row of rows) {
      const item = (row as { filters?: { item?: unknown } }).filters?.item;
      if (typeof item === "string" && /^\d{6,20}$/.test(item)) ids.add(item);
    }
    return ids;
  } catch (error) {
    // Only the error class: a driver message can carry the connection string.
    console.log(`[fb-photos] sin seguimientos: ${String((error as Error)?.name || "Error")}`);
    return new Set();
  }
}

export async function readRunState(): Promise<Record<string, unknown> | null> {
  return appConnection().db!.collection(META).findOne({ key: "state" });
}

export async function saveRunState(state: Record<string, unknown>): Promise<void> {
  await appConnection().db!.collection(META).updateOne({ key: "state" }, { $set: { ...state, key: "state" } }, { upsert: true });
}

/** The sold sweep's memory (sync_fb_sold.ts): when each list was last read and what it found. */
export async function readSoldSweep(): Promise<SoldListState[]> {
  const doc = await appConnection().db!.collection(META).findOne({ key: "sold-sweep" });
  return Array.isArray(doc?.lists) ? (doc!.lists as SoldListState[]) : [];
}

export async function saveSoldSweep(lists: SoldListState[], lastRun: Record<string, unknown>): Promise<void> {
  await appConnection().db!.collection(META).updateOne({ key: "sold-sweep" }, { $set: { key: "sold-sweep", lists, lastRun } }, { upsert: true });
}
