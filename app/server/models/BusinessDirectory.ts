// Lee `businessdirectories`: un documento por rubro que escribe el job diario `currency-negocios`
// (classes/models/BusinessDirectory.ts, en la MISMA base del app). El app nunca escribe acá.
import mongoose, { Schema, type Model } from 'mongoose'
import type { NegociosSnapshot } from '../../utils/negocios'

const BusinessDirectorySchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    generatedAt: { type: String, required: true },
    sweptAt: { type: String, required: true },
    entries: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
)

export const BusinessDirectoryModel: Model<NegociosSnapshot> =
  (mongoose.models.BusinessDirectory as Model<NegociosSnapshot>) ||
  mongoose.model<NegociosSnapshot>(
    'BusinessDirectory',
    BusinessDirectorySchema,
    'businessdirectories'
  )
