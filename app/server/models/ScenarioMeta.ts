import mongoose, { Schema, type Model } from 'mongoose'

// Calibración y resultado de los eventos vencidos, por moneda. Espejo de
// classes/models/ScenarioMeta.ts.
export interface ScenarioCalibrationRow {
  lag: number
  n: number
  coverage80: number | null
  coverage50: number | null
}

export interface ScenarioMetaDoc {
  currency: string
  lastRunAt: Date | null
  backtest: ScenarioCalibrationRow[]
  live: ScenarioCalibrationRow[]
  eventOutcomes: Record<
    string,
    {
      outcome: 'happened' | 'did-not' | 'postponed' | 'unknown'
      source: string | null
      checkedAt: string
    }
  >
}

const ScenarioMetaSchema = new Schema(
  {
    currency: { type: String, required: true },
    lastRunAt: { type: Date, default: null },
    backtest: { type: [Schema.Types.Mixed], default: [] },
    live: { type: [Schema.Types.Mixed], default: [] },
    eventOutcomes: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, minimize: false }
)

ScenarioMetaSchema.index({ currency: 1 }, { unique: true })

export const ScenarioMetaModel: Model<ScenarioMetaDoc> =
  (mongoose.models.ScenarioMeta as Model<ScenarioMetaDoc>) ||
  mongoose.model<ScenarioMetaDoc>('ScenarioMeta', ScenarioMetaSchema, 'scenariometas')
