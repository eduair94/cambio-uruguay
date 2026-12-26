// Lee `residencialessnapshots`: el documento único `key:"uy"` que escribe el job semanal
// `currency-residenciales` (classes/models/ResidencialesSnapshot.ts, en la MISMA base del app). El app
// nunca escribe acá.
import mongoose, { Schema, type Model } from 'mongoose'
import type { ResidencialesDocument } from '../../utils/residenciales'

const ResidencialesSnapshotSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    generatedAt: { type: String, required: true },
    readAt: { type: String, required: true },
    editions: { type: Schema.Types.Mixed, required: true },
    entries: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
)

export const ResidencialesSnapshotModel: Model<ResidencialesDocument & { key: string }> =
  (mongoose.models.ResidencialesSnapshot as Model<ResidencialesDocument & { key: string }>) ||
  mongoose.model<ResidencialesDocument & { key: string }>(
    'ResidencialesSnapshot',
    ResidencialesSnapshotSchema,
    'residencialessnapshots'
  )
