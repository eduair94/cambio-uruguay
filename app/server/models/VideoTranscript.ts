import mongoose, { Schema, type Model } from 'mongoose'

// Lo que se dice en cada video. PRIVADA: la escribe /api/video-texts/ingest, la lee el job y nunca va a una página.
// Espejo de classes/models/VideoTranscript.ts (tests/appdb/schema_parity.test.ts en la raíz).
export interface VideoTranscriptRow {
  ref: string
  platform: 'youtube' | 'tiktok'
  videoId: string
  status: 'ok' | 'none' | 'failed'
  language: string
  text: string
  durationSec: number | null
  tries: number
  readAt: Date
  summaryTries: number
  summaryWhy: string
}

const VideoTranscriptSchema = new Schema(
  {
    ref: { type: String, required: true },
    platform: { type: String, required: true },
    videoId: { type: String, required: true },
    status: { type: String, required: true },
    language: { type: String, default: '' },
    text: { type: String, default: '' },
    durationSec: { type: Number, default: null },
    tries: { type: Number, default: 0 },
    readAt: { type: Date, required: true },
    summaryTries: { type: Number, default: 0 },
    summaryWhy: { type: String, default: '' },
  },
  { versionKey: false }
)

VideoTranscriptSchema.index({ ref: 1 }, { unique: true })
VideoTranscriptSchema.index({ readAt: 1 }, { expireAfterSeconds: 130 * 86_400 })

export const VideoTranscriptModel: Model<VideoTranscriptRow> =
  (mongoose.models.VideoTranscript as Model<VideoTranscriptRow>) ||
  mongoose.model<VideoTranscriptRow>('VideoTranscript', VideoTranscriptSchema, 'videotranscripts')
