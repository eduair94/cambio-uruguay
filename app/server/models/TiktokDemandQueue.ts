import mongoose, { Schema, type Model } from 'mongoose'
import type { TiktokDemandQueue } from '../../utils/tiktokDemand'

// Written by the backend job `currency-tiktok-demand`, read by /api/tiktok-demand. Mirror of
// `classes/models/TiktokDemandQueue.ts` (root tests/appdb/schema_parity.test.ts).
//
// NOT PUBLIC: like searchdemandqueues, it says where the site does NOT reach.
const TiktokDemandQueueSchema = new Schema(
  {
    key: { type: String, required: true },
    asOf: { type: String, required: true },
    windowDays: { type: Number, default: 0 },
    videos: { type: Number, default: 0 },
    analyzed: { type: Number, default: 0 },
    relevant: { type: Number, default: 0 },
    collectorLastRunAt: { type: Date, default: null },
    items: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
)

TiktokDemandQueueSchema.index({ key: 1 }, { unique: true })

export const TiktokDemandQueueModel: Model<TiktokDemandQueue> =
  (mongoose.models.TiktokDemandQueue as Model<TiktokDemandQueue>) ||
  mongoose.model<TiktokDemandQueue>(
    'TiktokDemandQueue',
    TiktokDemandQueueSchema,
    'tiktokdemandqueues'
  )
