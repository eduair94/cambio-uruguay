// Lee `residencialprofiles`: lo averiguado de cada residencial, un documento por ficha que escribe el job
// semanal `currency-residenciales` (classes/models/ResidencialProfile.ts, en la MISMA base del app). El app
// nunca escribe acá.
import mongoose, { Schema, type Model } from 'mongoose'
import type { ResidencialServiceQuote } from '../../utils/residenciales'

export interface ResidencialProfileDoc {
  homeId: string
  site: { url: string; readAt: string; services: ResidencialServiceQuote[] } | null
}

const ResidencialProfileSchema = new Schema(
  {
    homeId: { type: String, required: true, unique: true },
    site: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
)

export const ResidencialProfileModel: Model<ResidencialProfileDoc> =
  (mongoose.models.ResidencialProfile as Model<ResidencialProfileDoc>) ||
  mongoose.model<ResidencialProfileDoc>(
    'ResidencialProfile',
    ResidencialProfileSchema,
    'residencialprofiles'
  )
