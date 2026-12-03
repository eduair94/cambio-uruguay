import mongoose, { Schema } from 'mongoose'
import type { CarInsuranceAnswer } from '../../utils/carOwnership'

/**
 * Lo que un lector dice que paga de seguro por su auto (utils/carOwnership.ts). Sin IP ni datos
 * personales: `clientId` es un id al azar por navegador, para que una persona cuente una vez.
 */
export interface CarInsuranceAnswerDoc extends CarInsuranceAnswer {
  createdAt: Date
  updatedAt: Date
}

const schema = new Schema<CarInsuranceAnswerDoc>(
  {
    marketSlug: { type: String, required: true },
    year: { type: Number, required: true },
    cover: { type: String, required: true },
    insurer: { type: String, required: true },
    department: { type: String, default: null },
    annualUyu: { type: Number, required: true },
    clientId: { type: String, required: true },
  },
  { timestamps: true, collection: 'carinsuranceanswers' }
)
schema.index({ marketSlug: 1, updatedAt: -1 })
schema.index({ clientId: 1, marketSlug: 1, cover: 1 }, { unique: true })

export const CarInsuranceAnswerModel =
  (mongoose.models.CarInsuranceAnswer as mongoose.Model<CarInsuranceAnswerDoc>) ||
  mongoose.model<CarInsuranceAnswerDoc>('CarInsuranceAnswer', schema)
