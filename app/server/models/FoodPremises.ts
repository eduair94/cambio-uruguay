// Lee `foodpremises`, un documento que escribe el job diario `currency-negocios-nichos` (classes/models/FoodPremises.ts, en la
// MISMA base del app). El app nunca escribe acá.
import mongoose, { Schema, type Model } from 'mongoose'
import type { FoodPremisesSnapshot } from '../../utils/negocioLocales'

const FoodPremisesSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    generatedAt: { type: String, required: true },
    rubros: { type: [String], default: [] },
    spread: { type: Number, required: true },
    check: { type: Schema.Types.Mixed, required: true },
    excluded: { type: Schema.Types.Mixed, required: true },
    premises: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
)

export const FoodPremisesModel: Model<FoodPremisesSnapshot> =
  (mongoose.models.FoodPremises as Model<FoodPremisesSnapshot>) ||
  mongoose.model<FoodPremisesSnapshot>('FoodPremises', FoodPremisesSchema, 'foodpremises')
