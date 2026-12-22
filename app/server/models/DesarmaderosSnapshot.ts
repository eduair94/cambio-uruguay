// Lee `desarmaderossnapshots`: el documento único `key:"uy"` que escribe el job quincenal
// `currency-desarmaderos` (classes/models/DesarmaderosSnapshot.ts, en la MISMA base del app). El app
// nunca escribe acá.
import mongoose, { Schema, type Model } from 'mongoose'
import type { DesarmaderosPayload } from '../../utils/desarmaderos'

const DesarmaderosSnapshotSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    generatedAt: { type: String, required: true },
    readAt: { type: String, required: true },
    entries: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
)

export const DesarmaderosSnapshotModel: Model<DesarmaderosPayload & { key: string }> =
  (mongoose.models.DesarmaderosSnapshot as Model<DesarmaderosPayload & { key: string }>) ||
  mongoose.model<DesarmaderosPayload & { key: string }>(
    'DesarmaderosSnapshot',
    DesarmaderosSnapshotSchema,
    'desarmaderossnapshots'
  )
