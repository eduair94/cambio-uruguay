// Lee `officialservicechecks`: la revisión semanal de los services oficiales de server/data/servicesOficiales.json, que
// escribe `currency-negocios` (classes/negocios/officialCheck.ts, en la MISMA base). El app nunca escribe acá.
import mongoose, { Schema, type Model } from 'mongoose'
import type { OfficialCheck } from '../../utils/officialServices'

const schema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    points: { type: [Schema.Types.Mixed], default: [] },
  },
  { collection: 'officialservicechecks', timestamps: true }
)

export interface OfficialServiceCheckDoc {
  key: string
  points: OfficialCheck[]
}
export const OfficialServiceCheckModel =
  (mongoose.models.OfficialServiceCheck as Model<OfficialServiceCheckDoc>) ||
  mongoose.model<OfficialServiceCheckDoc>('OfficialServiceCheck', schema)
