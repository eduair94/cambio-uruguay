import mongoose, { Schema, type Model } from 'mongoose'
import type { VideoWeeklyDoc } from '../../utils/videoPages'

// El resumen de cada semana (/videos/semana/<slug>).
// Espejo de classes/models/VideoWeekly.ts (tests/appdb/schema_parity.test.ts en la raíz).
const VideoWeeklySchema = new Schema(
  {
    week: { type: String, required: true },
    slug: { type: String, required: true },
    title: { type: String, required: true },
    lead: { type: String, required: true },
    themes: { type: [Schema.Types.Mixed], default: [] },
    videos: { type: [String], default: [] },
    createdAt: { type: Date, required: true },
  },
  { versionKey: false }
)

VideoWeeklySchema.index({ week: -1 }, { unique: true })
VideoWeeklySchema.index({ slug: 1 }, { unique: true })

export const VideoWeeklyModel: Model<VideoWeeklyDoc> =
  (mongoose.models.VideoWeekly as Model<VideoWeeklyDoc>) ||
  mongoose.model<VideoWeeklyDoc>('VideoWeekly', VideoWeeklySchema, 'videoweeklies')
