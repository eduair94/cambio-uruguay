// Reading the directories and writing `fbitemphotos` (APP DB).
import { appConnection } from "../appdb";
import type { FacebookItem, FacebookItemState } from "../facebook/item";
import { facebookItemGone, facebookItemState } from "../facebook/item";
import { FbItemPhotoModel } from "../models/FbItemPhoto";
import { rentalDescription } from "../rentals/details";
import { retryDelayDays, type QueueDoc } from "./queue";
import { FB_DIRECTORY_SOURCES, FB_ROW_PROJECTION, freshCutoff, mergeListed } from "./sources";
import type { FbItemPhotoDocument, ListedItem, StoredPhoto } from "./types";

const META = "fbitemphotometas";

/** Every Facebook item the directories publish now, and how many sources answered. */
export async function loadListedItems(now: Date): Promise<{ listed: Map<string, ListedItem>; failedSources: string[] }> {
  const db = appConnection().db!;
  const rows: Array<{ tier: number; row: Record<string, unknown> }> = [];
  const failedSources: string[] = [];
  for (const source of FB_DIRECTORY_SOURCES) {
    const filter: Record<string, unknown> = { source: "facebook" };
    if (source.freshDays !== null) filter.lastSeen = { $gte: freshCutoff(now, source.freshDays) };
    try {
      const found = await db.collection(source.collection).find(filter, { projection: FB_ROW_PROJECTION, maxTimeMS: 60_000 }).toArray();
      for (const row of found) rows.push({ tier: source.tier, row });
    } catch {
      failedSources.push(source.collection);
    }
  }
  return { listed: mergeListed(rows), failedSources };
}

export async function loadQueueDocs(): Promise<Map<string, QueueDoc & { photos: StoredPhoto[]; failures: number }>> {
  const docs = (await FbItemPhotoModel.find({}, { _id: 0, id: 1, readAt: 1, found: 1, gone: 1, state: 1, stateSince: 1, nextTryAt: 1, requestedAt: 1, photos: 1, failures: 1 })
    .maxTimeMS(60_000)
    .lean()) as unknown as Array<QueueDoc & { photos: StoredPhoto[]; failures: number }>;
  return new Map(docs.map(doc => [doc.id, doc]));
}

/** What the document says before this read: the failed reads in a row and the state it has been in. */
export interface PreviousRead {
  failures: number;
  state: FacebookItemState | null;
  stateSince: string | null;
}

/** What one read leaves in the document, given what the document said before it. */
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
    const failures = previous.failures + 1;
    return { readAt: item.readAt, found: false, failures, nextTryAt: new Date(now.getTime() + retryDelayDays(failures) * 86_400_000).toISOString() };
  }
  const brand = item.attributes.find(attribute => /^(?:marca|brand)$/i.test(attribute.name))?.label ?? null;
  return {
    readAt: item.readAt,
    found: true,
    gone,
    state,
    // The same state read again keeps the date it began; only a change moves it.
    stateSince: state === previous.state && previous.stateSince ? previous.stateSince : now.toISOString(),
    // By code point: a UTF-16 slice can keep half of an emoji, which the notice would print as garbage.
    title: item.title ? Array.from(item.title).slice(0, 120).join("") : null,
    ...(photos ? { photos } : {}),
    description: rentalDescription(item.description ?? "", 2_000) || null,
    condition: item.condition,
    conditionLabel: item.conditionLabel,
    brand,
    failures: 0,
    nextTryAt: null,
  };
}

export async function saveRead(id: string, update: Partial<FbItemPhotoDocument>): Promise<void> {
  await FbItemPhotoModel.updateOne({ id }, { $set: update, $setOnInsert: { id } }, { upsert: true });
}

export async function deleteDocs(ids: readonly string[]): Promise<void> {
  if (ids.length) await FbItemPhotoModel.deleteMany({ id: { $in: [...ids] } });
}

export async function readRunState(): Promise<Record<string, unknown> | null> {
  return appConnection().db!.collection(META).findOne({ key: "state" });
}

export async function saveRunState(state: Record<string, unknown>): Promise<void> {
  await appConnection().db!.collection(META).updateOne({ key: "state" }, { $set: { ...state, key: "state" } }, { upsert: true });
}
