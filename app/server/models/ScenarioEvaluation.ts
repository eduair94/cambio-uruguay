import mongoose, { Schema, type Model } from 'mongoose'
import type { FanBand } from '../../utils/scenarioFan'

// Cómo le fue a cada proyección y la corrección explicada cuando el precio se salió de la banda.
// Espejo de classes/models/ScenarioEvaluation.ts.
export interface ScenarioCorrection {
  deviationPct: number
  drivers: { key: string; changePct: number }[]
  moves: { date: string; pctChange: number; narrative: string | null }[]
  events: {
    id: string
    title: string
    date: string
    probability: number
    outcome: 'happened' | 'did-not' | 'postponed' | 'unknown' | null
  }[]
  summary: string
}

export interface ScenarioEvaluationDoc {
  currency: string
  forecastDate: string
  lag: number
  date: string
  actual: number
  ratio: number
  band: FanBand
  expected: number
  p10: number
  p90: number
  correction: ScenarioCorrection | null
}

const ScenarioEvaluationSchema = new Schema(
  {
    currency: { type: String, required: true },
    forecastDate: { type: String, required: true },
    lag: { type: Number, required: true },
    date: { type: String, required: true },
    actual: { type: Number, required: true },
    ratio: { type: Number, required: true },
    band: { type: String, required: true },
    expected: { type: Number, required: true },
    p10: { type: Number, required: true },
    p90: { type: Number, required: true },
    correction: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
)

ScenarioEvaluationSchema.index({ currency: 1, forecastDate: 1, lag: 1 }, { unique: true })
ScenarioEvaluationSchema.index({ currency: 1, date: -1 })

export const ScenarioEvaluationModel: Model<ScenarioEvaluationDoc> =
  (mongoose.models.ScenarioEvaluation as Model<ScenarioEvaluationDoc>) ||
  mongoose.model<ScenarioEvaluationDoc>(
    'ScenarioEvaluation',
    ScenarioEvaluationSchema,
    'scenarioevaluations'
  )
