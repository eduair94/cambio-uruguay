import mongoose, { Schema } from 'mongoose'
import type { PublicCarReviewReport } from '../../utils/carsPublic'

// Lectura de `carreviewreports`, que escribe currency-car-reviews (classes/carreviews/store.ts).
const CarReviewReportSchema = new Schema<PublicCarReviewReport>(
  { marketSlug: { type: String, required: true } },
  { strict: false, autoCreate: false, autoIndex: false }
)

export const CarReviewReportModel =
  (mongoose.models.CarReviewReport as mongoose.Model<PublicCarReviewReport>) ||
  mongoose.model<PublicCarReviewReport>(
    'CarReviewReport',
    CarReviewReportSchema,
    'carreviewreports'
  )
