import mongoose, { Schema, type Model } from 'mongoose'
import type { TiktokDemandVideo } from '../../utils/tiktokDemand'

// One TikTok video read by the OMEN 15 (tiktok-mcp/src/collect.ts), written by
// /api/tiktok-demand/ingest; the backend job `currency-tiktok-demand` adds `analysis`. Mirror of
// `classes/models/TiktokDemandVideo.ts` (root tests/appdb/schema_parity.test.ts).
//
// NOT PUBLIC: it feeds the private queue of /estadisticas-de-busqueda. A transcript never goes on
// a page of the site.
const TiktokDemandVideoSchema = new Schema(
  {
    videoId: { type: String, required: true },
    url: { type: String, required: true },
    handle: { type: String, required: true },
    caption: { type: String, default: '' },
    createTime: { type: Number, required: true },
    durationSec: { type: Number, default: null },
    plays: { type: Number, default: null },
    likes: { type: Number, default: null },
    comments: { type: Number, default: null },
    shares: { type: Number, default: null },
    saves: { type: Number, default: null },
    country: { type: String, default: null },
    suggestedSearches: { type: [String], default: [] },
    hashtags: { type: [String], default: [] },
    transcript: { type: Schema.Types.Mixed, default: null },
    transcriptStatus: { type: String, default: 'unread' },
    readAt: { type: Date, required: true },
    firstSeenAt: { type: Date, required: true },
    analysis: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
)

TiktokDemandVideoSchema.index({ videoId: 1 }, { unique: true })
TiktokDemandVideoSchema.index({ createTime: -1 })

export const TiktokDemandVideoModel: Model<TiktokDemandVideo> =
  (mongoose.models.TiktokDemandVideo as Model<TiktokDemandVideo>) ||
  mongoose.model<TiktokDemandVideo>(
    'TiktokDemandVideo',
    TiktokDemandVideoSchema,
    'tiktokdemandvideos'
  )
