// One living document, upserted. No history: YouTube's feeds ARE the archive, and every row here
// can be re-fetched, so unlike the prediction ledger nothing is lost by keeping only the latest.
import { VideosSnapshotModel } from "../models/VideosSnapshot";
import { VIDEOS_KEY } from "./types";
import type { VideoItem, VideoRelatedPage, VideosSnapshot } from "./types";

export async function saveVideos(snapshot: VideosSnapshot): Promise<void> {
  await VideosSnapshotModel.updateOne(
    { key: VIDEOS_KEY },
    { $set: { ...snapshot, key: VIDEOS_KEY } },
    { upsert: true }
  );
}

export async function loadVideos(): Promise<VideosSnapshot | null> {
  return VideosSnapshotModel.findOne({ key: VIDEOS_KEY }).lean<VideosSnapshot>().exec();
}

/**
 * How many videos the stored snapshot has, or 0 when there is none.
 *
 * Read before the write so {@link import("./refresh").snapshotIsThin} can compare a fresh run
 * against what is already serving — a projection, not the whole document, because the stored rows
 * themselves are never needed.
 */
export async function storedVideoCount(): Promise<number> {
  const doc = await VideosSnapshotModel.findOne({ key: VIDEOS_KEY })
    .select({ "counts.videos": 1 })
    .lean<{ counts?: { videos?: number } }>()
    .exec();
  return doc?.counts?.videos ?? 0;
}

/** When the stored snapshot was captured (ISO), or null when there is none. */
export async function storedCapturedAt(): Promise<string | null> {
  const doc = await VideosSnapshotModel.findOne({ key: VIDEOS_KEY })
    .select({ capturedAt: 1 })
    .lean<{ capturedAt?: Date }>()
    .exec();
  return doc?.capturedAt ? new Date(doc.capturedAt).toISOString() : null;
}

/**
 * What the stored snapshot carries for TikTok: the list (covers and related pages are reused from
 * it) and the related-page memory. Empty on a first run.
 */
export async function storedTiktok(): Promise<{ videos: VideoItem[]; related: Record<string, VideoRelatedPage | null> }> {
  const doc = await VideosSnapshotModel.findOne({ key: VIDEOS_KEY })
    .select({ tiktok: 1, tiktokRelated: 1 })
    .lean<{ tiktok?: VideoItem[]; tiktokRelated?: Record<string, VideoRelatedPage | null> }>()
    .exec();
  return { videos: Array.isArray(doc?.tiktok) ? doc!.tiktok! : [], related: doc?.tiktokRelated ?? {} };
}
