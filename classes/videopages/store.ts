import { TiktokClipModel } from "../models/TiktokClip";
import { VideoPageModel } from "../models/VideoPage";
import { VideosSnapshotModel } from "../models/VideosSnapshot";
import { VideoTranscriptModel } from "../models/VideoTranscript";
import { VideoWeekTryModel } from "../models/VideoWeekTry";
import { VideoWeeklyModel } from "../models/VideoWeekly";
import { CLIP_MAX_AGE_DAYS } from "../tiktokuy/refresh";
import type { TiktokClip } from "../tiktokuy/types";
import { classifyTopics } from "../videos/topics";
import { VIDEOS_KEY, type VideoItem, type VideosSnapshot } from "../videos/types";
import type { VideoPagesStore } from "./refresh";
import { videoRef, type VideoSource } from "./types";

const fromYoutube = (video: VideoItem): VideoSource => ({
  ref: videoRef("youtube", video.videoId),
  platform: "youtube",
  videoId: video.videoId,
  title: video.title,
  description: video.description,
  url: video.url,
  embedUrl: video.embedUrl,
  thumbnail: video.thumbnail,
  publishedAt: video.publishedAt,
  views: video.views,
  channel: { key: video.channelKey, name: video.channelName, handle: video.channelHandle, country: video.channelCountry },
  topics: video.topics,
  section: null,
  relatedPage: video.relatedPage ?? null,
});

const fromTiktok = (clip: TiktokClip): VideoSource => ({
  ref: videoRef("tiktok", clip.videoId),
  platform: "tiktok",
  videoId: clip.videoId,
  title: clip.title,
  description: clip.caption,
  url: `https://www.tiktok.com/@${clip.handle}/video/${clip.videoId}`,
  embedUrl: `https://www.tiktok.com/player/v1/${clip.videoId}`,
  thumbnail: clip.thumbnail,
  publishedAt: clip.publishedAt.toISOString(),
  views: clip.views,
  channel: { key: `tt-${clip.handle}`, name: clip.name || clip.handle, handle: `@${clip.handle}`, country: "UY" },
  topics: classifyTopics(clip.title, clip.about),
  section: clip.section,
  relatedPage: clip.relatedPage,
});

export const videoPagesStore: VideoPagesStore = {
  async sources() {
    const snapshot = await VideosSnapshotModel.findOne({ key: VIDEOS_KEY }).select({ videos: 1 }).lean<Pick<VideosSnapshot, "videos">>().exec();
    const since = new Date(Date.now() - CLIP_MAX_AGE_DAYS * 86_400_000);
    const clips = await TiktokClipModel.find({ ok: true, goneAt: null, publishedAt: { $gte: since } }).lean<TiktokClip[]>().exec();
    return [...(snapshot?.videos ?? []).map(fromYoutube), ...clips.map(fromTiktok)];
  },

  pages: () => VideoPageModel.find().select({ _id: 0, __v: 0, createdAt: 0, updatedAt: 0 }).lean().exec() as never,

  async transcripts(refs) {
    const rows = await VideoTranscriptModel.find({ ref: { $in: refs }, status: "ok" }).select({ ref: 1, text: 1, durationSec: 1 }).lean().exec();
    return new Map(rows.map(row => [row.ref, { text: row.text, durationSec: row.durationSec }]));
  },

  async failedTries() {
    const rows = await VideoTranscriptModel.find({ summaryTries: { $gt: 0 } }).select({ ref: 1, summaryTries: 1 }).lean().exec();
    return new Map(rows.map(row => [row.ref, row.summaryTries]));
  },

  async countFailure(ref, why) {
    await VideoTranscriptModel.updateOne({ ref }, { $inc: { summaryTries: 1 }, $set: { summaryWhy: why.slice(0, 200) } });
  },

  async addPage(page) {
    await VideoPageModel.create(page);
  },

  async updatePage(ref, fields) {
    await VideoPageModel.updateOne({ ref }, { $set: fields });
    // Un clip borrado sale además de /videos-de-tiktok-uruguay.
    if (fields.goneAt && ref.startsWith("tt-")) await TiktokClipModel.updateOne({ videoId: ref.slice(3) }, { $set: { goneAt: fields.goneAt } });
  },

  async weeks() {
    const rows = await VideoWeeklyModel.find().select({ week: 1 }).lean().exec();
    return rows.map(row => row.week);
  },

  async addWeek(week) {
    await VideoWeeklyModel.create(week);
  },

  async weekTries() {
    const rows = await VideoWeekTryModel.find().lean().exec();
    return new Map(rows.map(({ week, tries, lastAt }) => [week, { tries, lastAt }]));
  },

  async countWeekFailure(week, at) {
    await VideoWeekTryModel.updateOne({ week }, { $inc: { tries: 1 }, $set: { lastAt: at } }, { upsert: true });
  },
};
