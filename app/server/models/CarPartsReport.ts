import mongoose, { Schema } from 'mongoose'
import type { PublicCarPartsReport } from '../../utils/carsPublic'

// Lectura de `carpartsreports`, que escribe currency-autos (classes/autos/repuestosGrade.ts).
const CarPartsReportSchema = new Schema<PublicCarPartsReport>(
  {
    marketSlug: { type: String, required: true },
    brand: { type: String, required: true },
    model: { type: String, required: true },
    readAt: { type: String, required: true },
    years: { type: Schema.Types.Mixed, default: [] },
  },
  { autoCreate: false, autoIndex: false }
)

export const CarPartsReportModel =
  (mongoose.models.CarPartsReport as mongoose.Model<PublicCarPartsReport>) ||
  mongoose.model<PublicCarPartsReport>('CarPartsReport', CarPartsReportSchema, 'carpartsreports')
