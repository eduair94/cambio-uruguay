import { TiktokAccountModel } from "../models/TiktokAccount";
import { TiktokClipModel } from "../models/TiktokClip";
import type { TiktokUyStore } from "./refresh";

export const tiktokUyStore: TiktokUyStore = {
  dueAccounts: (now, limit) => TiktokAccountModel.find({ nextReadAt: { $lte: now } }).sort({ nextReadAt: 1 }).limit(limit).select({ _id: 0, __v: 0 }).lean().exec() as never,

  async addAccounts(accounts, now) {
    if (!accounts.length) return 0;
    const result = await TiktokAccountModel.bulkWrite(
      accounts.map(account => ({ updateOne: { filter: { handle: account.handle }, update: { $setOnInsert: { ...account, nextReadAt: now } }, upsert: true } })) as never,
      { ordered: false },
    );
    return result.upsertedCount ?? 0;
  },

  async saveAccount(handle, fields) {
    await TiktokAccountModel.updateOne({ handle }, { $set: fields });
  },

  async knownClips(videoIds) {
    const rows = await TiktokClipModel.find({ videoId: { $in: videoIds } }).select({ videoId: 1, ok: 1, thumbnail: 1 }).lean().exec();
    return new Map(rows.map(row => [row.videoId, { ok: row.ok, thumbnail: row.thumbnail ?? "" }]));
  },

  async saveClips(clips) {
    if (!clips.length) return;
    await TiktokClipModel.bulkWrite(clips.map(clip => ({ updateOne: { filter: { videoId: clip.videoId }, update: { $set: clip }, upsert: true } })) as never, { ordered: false });
  },

  async updateClips(rows) {
    await TiktokClipModel.bulkWrite(rows.map(({ videoId, ...fields }) => ({ updateOne: { filter: { videoId }, update: { $set: fields } } })) as never, { ordered: false });
  },
};
