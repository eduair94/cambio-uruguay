// Lee `businessniches`, un documento que escribe el job diario `currency-negocios-nichos`
// (classes/models/BusinessNiches.ts, en la MISMA base del app). El app nunca escribe acá.
import mongoose, { Schema, type Model } from 'mongoose'
import type { NichesSnapshot } from '../../utils/negocioNichos'

const list = { type: [Schema.Types.Mixed], default: [] }
const BusinessNichesSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    generatedAt: { type: String, required: true },
    usdUyu: { type: Number, required: true },
    prices: { type: Schema.Types.Mixed, required: true },
    offers: list,
    rubros: list,
    zones: list,
    cells: list,
    spots: list,
  },
  { timestamps: true }
)

export const BusinessNichesModel: Model<NichesSnapshot> =
  (mongoose.models.BusinessNiches as Model<NichesSnapshot>) ||
  mongoose.model<NichesSnapshot>('BusinessNiches', BusinessNichesSchema, 'businessniches')
