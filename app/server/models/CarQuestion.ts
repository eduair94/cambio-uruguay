import mongoose, { Schema } from 'mongoose'
import type { CarQuestionCriteria, CarQuestionSummary } from '../../utils/carQuestions'

// Espejo de classes/models/CarQuestion.ts (tests/appdb/schema_parity.test.ts). La escribe
// `currency-car-questions`; el app sólo la lee.
export interface CarQuestionDoc {
  slug: string
  kind: 'search' | 'compare'
  criteria: CarQuestionCriteria | null
  models: string[]
  asks: number
  lastAskedAt: Date | null
  summary: CarQuestionSummary | null
  indexable: boolean
  createdAt: Date
  analyzedAt: Date
}

const CarQuestionSchema = new Schema<CarQuestionDoc>(
  {
    slug: { type: String, required: true },
    kind: { type: String, required: true },
    criteria: { type: Schema.Types.Mixed, default: null },
    models: { type: [String], default: [] },
    asks: { type: Number, default: 0 },
    lastAskedAt: { type: Date, default: null },
    summary: { type: Schema.Types.Mixed, default: null },
    indexable: { type: Boolean, default: false },
    createdAt: { type: Date, required: true },
    analyzedAt: { type: Date, required: true },
  },
  { autoCreate: false, autoIndex: false }
)

export const CarQuestionModel =
  (mongoose.models.CarQuestion as mongoose.Model<CarQuestionDoc>) ||
  mongoose.model<CarQuestionDoc>('CarQuestion', CarQuestionSchema, 'carquestions')
