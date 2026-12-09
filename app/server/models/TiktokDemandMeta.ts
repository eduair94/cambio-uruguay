import mongoose, { Schema, type Model } from 'mongoose'
import type { TiktokDemandMeta } from '../../utils/tiktokDemand'

// The collector's last run (`key: collector`), written by /api/tiktok-demand/ingest on every post
// from the OMEN 15. Mirror of `classes/models/TiktokDemandMeta.ts`.
const TiktokDemandMetaSchema = new Schema(
  {
    key: { type: String, required: true },
    lastRunAt: { type: Date, default: null },
    host: { type: String, default: '' },
    channels: { type: [Schema.Types.Mixed], default: [] },
    received: { type: Number, default: 0 },
  },
  { timestamps: true }
)

TiktokDemandMetaSchema.index({ key: 1 }, { unique: true })

export const TiktokDemandMetaModel: Model<TiktokDemandMeta> =
  (mongoose.models.TiktokDemandMeta as Model<TiktokDemandMeta>) ||
  mongoose.model<TiktokDemandMeta>('TiktokDemandMeta', TiktokDemandMetaSchema, 'tiktokdemandmetas')
