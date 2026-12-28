// Lee `dentalpricechecks`: la revisión semanal de los precios cargados a mano en utils/dentalPrices.ts, que
// escribe `currency-negocios` (classes/negocios/dentalCheck.ts, en la MISMA base). El app nunca escribe acá.
import mongoose, { Schema, type Model } from 'mongoose'
import type { DentalCheck } from '../../utils/dentalPrices'

const schema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    prices: { type: [Schema.Types.Mixed], default: [] },
  },
  { collection: 'dentalpricechecks', timestamps: true }
)

export interface DentalPriceCheckDoc {
  key: string
  prices: DentalCheck[]
}
export const DentalPriceCheckModel =
  (mongoose.models.DentalPriceCheck as Model<DentalPriceCheckDoc>) ||
  mongoose.model<DentalPriceCheckDoc>('DentalPriceCheck', schema)
