// Reading and writing the groups reader's private collections (APP DB `fbgroups`, `fbgroupposts`,
// `fbgroupmetas`). The decisions live in the pure modules (plan.ts, identity.ts, classify.ts); this
// module only stores them.
import { appConnection } from "../appdb";
import { FbGroupModel, type FbGroupDocument } from "../models/FbGroup";
import { FbGroupPostModel } from "../models/FbGroupPost";
import type { StoredPhoto } from "../fbphotos/types";
import type { GroupState } from "./plan";
import { groupKind } from "./registry";
import type { FbGroupPostDocument, FbJoinedGroup } from "./types";

const META = "fbgroupmetas";
const DAY_MS = 86_400_000;

/** How long a group may be missing from the groups page and still be read: the page can come short. */
const LISTED_GRACE_DAYS = 3;

/**
 * The groups to read: the ones the groups page listed within `LISTED_GRACE_DAYS` of its latest
 * listing. A group the account left, was removed from, or that was deleted stops coming; read
 * anyway it returns an empty feed every time, spends pages and trips the empty-groups breaker.
 */
export async function loadGroups(): Promise<GroupState[]> {
  const all = (await FbGroupModel.find({}).maxTimeMS(30_000).lean()) as unknown as FbGroupDocument[];
  const latest = all.reduce((max, doc) => (doc.joinedSeenAt && doc.joinedSeenAt > max ? doc.joinedSeenAt : max), "");
  const since = latest ? new Date(Date.parse(latest) - LISTED_GRACE_DAYS * DAY_MS).toISOString() : "";
  const docs = all.filter(doc => !!doc.joinedSeenAt && doc.joinedSeenAt >= since);
  return docs.map(doc => ({
    id: doc.id, name: doc.name ?? "", kind: doc.kind ?? "mixto", lastReadAt: doc.lastReadAt ?? null,
    postsPerDay: doc.postsPerDay ?? null, newestPostId: doc.newestPostId ?? null,
  }));
}

/** Records the groups the session's groups page listed. A group that did not come is kept: the page can come short. */
export async function saveJoinedGroups(groups: readonly FbJoinedGroup[], now: Date): Promise<number> {
  for (const group of groups) {
    await FbGroupModel.updateOne(
      { id: group.id },
      { $set: { name: group.name, kind: groupKind(group.id, group.name), joinedSeenAt: now.toISOString() }, $setOnInsert: { id: group.id } },
      { upsert: true },
    );
  }
  return groups.length;
}

/** The posts already stored for a group in the last `days`: where a newest-first feed can stop. */
export async function knownPostIds(groupId: string, days = 7, now: Date = new Date()): Promise<Set<string>> {
  const since = new Date(now.getTime() - days * DAY_MS).toISOString();
  const docs = (await FbGroupPostModel.find({ groupIds: groupId, lastSeen: { $gte: since } }, { _id: 0, postId: 1 }).maxTimeMS(30_000).lean()) as unknown as Array<{ postId: string }>;
  return new Set(docs.map(doc => doc.postId));
}

/** The oldest original (not itself a copy) that shares one of these keys, other than `postId`. */
export async function findCopyOf(keys: readonly string[], postId: string): Promise<string | null> {
  if (!keys.length) return null;
  const docs = (await FbGroupPostModel.find({ copyKeys: { $in: [...keys] }, postId: { $ne: postId }, copyOf: null }, { _id: 0, postId: 1, firstSeen: 1 })
    .sort({ firstSeen: 1 })
    .limit(1)
    .lean()) as unknown as Array<{ postId: string }>;
  return docs[0]?.postId ?? null;
}

export async function photoNeighbours(hashes: readonly string[]): Promise<Array<{ postId: string; authorKey: string | null; photoHashes: string[] }>> {
  if (!hashes.length) return [];
  const docs = (await FbGroupPostModel.find({ photoHashes: { $in: [...hashes] } }, { _id: 0, postId: 1, authorKey: 1, photoHashes: 1 }).maxTimeMS(30_000).lean()) as unknown as Array<{
    postId: string; authorKey?: string | null; photoHashes?: string[];
  }>;
  return docs.map(doc => ({ postId: doc.postId, authorKey: doc.authorKey ?? null, photoHashes: doc.photoHashes ?? [] }));
}

/**
 * Stores one post read now. The first reading's fields stay (`$setOnInsert`); a later one only adds
 * its group and moves `lastSeen`. A copy also adds its group to the original and keeps it seen.
 */
export async function upsertPost(doc: FbGroupPostDocument, now: Date): Promise<"new" | "seen"> {
  const seen = now.toISOString();
  const { groupIds, lastSeen: _lastSeen, firstSeen: _firstSeen, ...fields } = doc;
  const result = await FbGroupPostModel.updateOne(
    { postId: doc.postId },
    { $setOnInsert: { ...fields, firstSeen: seen }, $set: { lastSeen: seen }, $addToSet: { groupIds: { $each: groupIds } } },
    { upsert: true },
  );
  // A copy keeps its original seen. On a re-read the job does not look for the original again
  // (copyOf comes null), so the stored one is used.
  const original = doc.copyOf ?? (result.upsertedCount ? null : await storedCopyOf(doc.postId));
  if (original) {
    await FbGroupPostModel.updateOne({ postId: original }, { $set: { lastSeen: seen }, $addToSet: { groupIds: { $each: groupIds } } });
  }
  return result.upsertedCount ? "new" : "seen";
}

async function storedCopyOf(postId: string): Promise<string | null> {
  const stored = (await FbGroupPostModel.findOne({ postId }, { _id: 0, copyOf: 1 }).lean()) as { copyOf?: string | null } | null;
  return stored?.copyOf ?? null;
}

/** The ones of `postIds` already stored, from any group: a post is new only if it is not. */
export async function storedPostIds(postIds: readonly string[]): Promise<Set<string>> {
  if (!postIds.length) return new Set();
  const docs = (await FbGroupPostModel.find({ postId: { $in: [...postIds] } }, { _id: 0, postId: 1 }).maxTimeMS(30_000).lean()) as unknown as Array<{ postId: string }>;
  return new Set(docs.map(doc => doc.postId));
}

/** One read of a group, with how many posts it brought that were new for the group. */
export async function markGroupRead(id: string, update: Partial<FbGroupDocument>, newPosts = 0): Promise<void> {
  await FbGroupModel.updateOne({ id }, { $set: update, $inc: { reads: 1, posts: newPosts } });
}

export interface FbGroupsMeta {
  day?: string;
  pages?: number;
  pausedUntil?: string | null;
  joinsReadAt?: string | null;
}

export async function readMeta(): Promise<FbGroupsMeta | null> {
  return (await appConnection().db!.collection(META).findOne({ key: "state" }, { projection: { _id: 0 } })) as FbGroupsMeta | null;
}

export async function saveMeta(patch: FbGroupsMeta): Promise<void> {
  await appConnection().db!.collection(META).updateOne({ key: "state" }, { $set: { ...patch, key: "state" } }, { upsert: true });
}

/** Deletes the posts nobody saw in `days` and returns their photos, for the caller to remove from the bucket. */
export async function prunePosts(now: Date, days = 45): Promise<{ deleted: number; photos: StoredPhoto[] }> {
  const cutoff = new Date(now.getTime() - days * DAY_MS).toISOString();
  const stale = (await FbGroupPostModel.find({ lastSeen: { $lt: cutoff } }, { _id: 0, postId: 1, photos: 1 }).maxTimeMS(60_000).lean()) as unknown as Array<{
    postId: string; photos?: StoredPhoto[];
  }>;
  if (!stale.length) return { deleted: 0, photos: [] };
  const result = await FbGroupPostModel.deleteMany({ postId: { $in: stale.map(doc => doc.postId) } });
  return { deleted: result.deletedCount ?? 0, photos: stale.flatMap(doc => doc.photos ?? []) };
}
