import mongoose, { Schema, type Model } from 'mongoose'
import type { VideoPageDoc } from '../../utils/videoPages'

// Una página por video (/videos/<slug>).
// Espejo de classes/models/VideoPage.ts (tests/appdb/schema_parity.test.ts en la raíz).
const VideoPageSchema = new Schema(
  {
    ref: { type: String, required: true },
    slug: { type: String, required: true },
    platform: { type: String, required: true },
    videoId: { type: String, required: true },
    title: { type: String, required: true },
    videoTitle: { type: String, required: true },
    lead: { type: String, required: true },
    kind: { type: String, required: true },
    points: { type: [Schema.Types.Mixed], default: [] },
    figures: { type: [Schema.Types.Mixed], default: [] },
    url: { type: String, required: true },
    embedUrl: { type: String, required: true },
    thumbnail: { type: String, default: '' },
    publishedAt: { type: String, required: true },
    durationSec: { type: Number, default: null },
    views: { type: Number, default: null },
    channel: { type: Schema.Types.Mixed, required: true },
    topics: { type: [String], default: [] },
    section: { type: String, default: null },
    relatedPage: { type: Schema.Types.Mixed, default: null },
    indexable: { type: Boolean, required: true },
    summaryVersion: { type: Number, required: true },
    summarizedAt: { type: Date, required: true },
    checkedAt: { type: Date, default: null },
    missingSince: { type: Date, default: null },
    goneAt: { type: Date, default: null },
  },
  { timestamps: true }
)

VideoPageSchema.index({ slug: 1 }, { unique: true })
VideoPageSchema.index({ ref: 1 }, { unique: true })
VideoPageSchema.index({ publishedAt: -1 })

export const VideoPageModel: Model<VideoPageDoc> =
  (mongoose.models.VideoPage as Model<VideoPageDoc>) ||
  mongoose.model<VideoPageDoc>('VideoPage', VideoPageSchema, 'videopages')
