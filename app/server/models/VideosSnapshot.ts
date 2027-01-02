// Reads `videossnapshots` — the single `key:"uy"` document the backend job `currency-videos`
// upserts (classes/models/VideosSnapshot.ts is the writer, on the SAME app database).
//
// The app never writes here: the YouTube feeds are read by the backend, which is the only process
// that is single-instance and the only one allowed to spend time on network I/O on a schedule.
import mongoose, { Schema, type Model } from 'mongoose'

export type MoneyVerdict = 'money' | 'maybe' | 'no'

/** The site page a TikTok is about (classes/videos/related.ts). */
export interface VideoRelatedPage {
  path: string
  title: string
  coverage: number
  checkedAt?: string
}

export interface VideoItem {
  /** Absent = YouTube (every document written before TikTok was read). */
  platform?: 'youtube' | 'tiktok'
  videoId: string
  title: string
  description: string
  url: string
  embedUrl: string
  thumbnail: string
  publishedAt: string
  channelId: string
  channelKey: string
  channelName: string
  channelHandle: string
  channelCountry: string
  views: number | null
  topics: string[]
  money: MoneyVerdict
  matchedOn: string[]
  score: number
  /** TikTok only, when the site's index found a page close enough. */
  relatedPage?: VideoRelatedPage | null
  /** Its own page, /videos/<slug>, once the video has a summary. Added when serving, never stored here. */
  page?: { slug: string; title: string; lead: string } | null
  /** The section of /videos-de-tiktok-uruguay, only in that list. */
  section?: string | null
}

export interface VideoChannelStatus {
  id: string
  name: string
  handle: string
  country: string
  kind: 'medio' | 'creador' | 'institucion' | 'broker' | 'podcast'
  blurb: string
  platform?: 'youtube' | 'tiktok'
  ok: boolean
  count: number
  error?: string
}

export interface VideosSnapshotDoc {
  key: string
  capturedAt: string
  videos: VideoItem[]
  channels: VideoChannelStatus[]
  topicCounts: Record<string, number>
  counts: {
    videos: number
    channelsOk: number
    channelsDown: number
    uruguayan: number
    tiktok?: number
  }
  /** The TikTok list, apart from `videos` (classes/videos/tiktok.ts). Absent before 2026-12. */
  tiktok?: VideoItem[]
  tiktokChannels?: VideoChannelStatus[]
}

const VideosSnapshotSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    capturedAt: { type: Date, required: true },
    videos: { type: [Schema.Types.Mixed], default: [] },
    channels: { type: [Schema.Types.Mixed], default: [] },
    topicCounts: { type: Schema.Types.Mixed, default: {} },
    counts: { type: Schema.Types.Mixed, default: {} },
    tiktok: { type: [Schema.Types.Mixed], default: [] },
    tiktokChannels: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
)

export const VideosSnapshotModel: Model<VideosSnapshotDoc> =
  (mongoose.models.VideosSnapshot as Model<VideosSnapshotDoc>) ||
  mongoose.model<VideosSnapshotDoc>('VideosSnapshot', VideosSnapshotSchema, 'videossnapshots')
