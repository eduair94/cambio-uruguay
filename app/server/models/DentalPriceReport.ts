import mongoose, { Schema } from 'mongoose'
import type { DentalReport } from '../../utils/dentalPrices'

/**
 * Lo que un lector dice que pagó al dentista (utils/dentalPrices.ts). Colección privada: el sitio sólo
 * publica agregados con cinco personas o más. Sin IP, sin nombre de clínica y sin texto libre: `person` es
 * un HMAC de la conexión, para que una persona cuente una vez.
 */
export type DentalPriceReportDoc = DentalReport & {
  person: string
  createdAt: Date
  updatedAt: Date
}

const schema = new Schema<DentalPriceReportDoc>(
  {
    person: { type: String, required: true },
    treatment: { type: String, required: true },
    amount: { type: Number, required: true },
    currency: { type: String, required: true },
    department: { type: String, required: true },
    place: { type: String, required: true },
    month: { type: String, required: true },
  },
  { timestamps: true, collection: 'dentalpricereports' }
)
schema.index({ person: 1, treatment: 1, month: 1 }, { unique: true })
schema.index({ month: 1 })

export const DentalPriceReportModel =
  (mongoose.models.DentalPriceReport as mongoose.Model<DentalPriceReportDoc>) ||
  mongoose.model<DentalPriceReportDoc>('DentalPriceReport', schema)
