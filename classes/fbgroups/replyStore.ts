// What the reply job (reply.ts) reads and writes: the «busco» posts the groups reader stored, the
// replies (APP DB `fbgroupreplies`, private: one document per post answered or skipped), each
// group's rules on its `fbgroups` document, and the job's pause in `fbgroupmetas` (key `reply`).
import { appConnection } from "../appdb";
import { FbGroupModel } from "../models/FbGroup";
import { FbGroupPostModel } from "../models/FbGroupPost";
import type { GroupRules } from "./comment";
import type { CachedRules, ReplyCandidate, ReplyRecord, ReplyStore } from "./reply";

const REPLIES = "fbgroupreplies";
const META = "fbgroupmetas";

const replies = () => appConnection().db!.collection(REPLIES);

export const replyStore: ReplyStore = {
  async candidates(since: string): Promise<ReplyCandidate[]> {
    const docs = (await FbGroupPostModel.find(
      { kind: "busco", firstSeen: { $gte: since }, copyOf: null },
      { _id: 0, postId: 1, groupIds: 1, url: 1, text: 1, authorKey: 1, firstSeen: 1 },
    ).maxTimeMS(30_000).lean()) as unknown as ReplyCandidate[];
    return docs.map(doc => ({ ...doc, groupIds: doc.groupIds ?? [], url: doc.url ?? null, text: doc.text ?? null, authorKey: doc.authorKey ?? null }));
  },

  async replies(since: string): Promise<ReplyRecord[]> {
    return (await replies().find({ at: { $gte: since } }, { projection: { _id: 0 } }).toArray()) as unknown as ReplyRecord[];
  },

  async repliedPostIds(postIds: readonly string[]): Promise<Set<string>> {
    if (!postIds.length) return new Set();
    const docs = await replies().find({ postId: { $in: [...postIds] } }, { projection: { _id: 0, postId: 1 } }).toArray();
    return new Set(docs.map(doc => String(doc.postId)));
  },

  async saveReply(record: ReplyRecord): Promise<void> {
    await replies().updateOne({ postId: record.postId }, { $setOnInsert: record }, { upsert: true });
  },

  async groupRules(groupId: string): Promise<CachedRules | null> {
    const doc = (await FbGroupModel.findOne({ id: groupId }, { _id: 0, rulesText: 1, promoBanned: 1, rulesCheckedAt: 1 }).lean()) as {
      rulesText?: string | null; promoBanned?: boolean | null; rulesCheckedAt?: string | null;
    } | null;
    if (!doc || typeof doc.promoBanned !== "boolean") return null;
    return { rulesText: doc.rulesText ?? null, promoBanned: doc.promoBanned, rulesCheckedAt: doc.rulesCheckedAt ?? null };
  },

  async saveGroupRules(groupId: string, rules: GroupRules, now: Date): Promise<void> {
    await FbGroupModel.updateOne({ id: groupId }, { $set: { rulesText: rules.rulesText, promoBanned: rules.promoBanned, rulesCheckedAt: now.toISOString() } });
  },

  async readMeta() {
    return (await appConnection().db!.collection(META).findOne({ key: "reply" }, { projection: { _id: 0 } })) as { pausedUntil?: string | null; verifiedAt?: string | null; verifiedFinder?: number | null } | null;
  },

  async saveMeta(patch) {
    await appConnection().db!.collection(META).updateOne({ key: "reply" }, { $set: { ...patch, key: "reply" } }, { upsert: true });
  },
};
