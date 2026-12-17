import mongoose, { Schema, type Model } from 'mongoose'
import type { FanDay } from '../../utils/scenarioFan'

// El libro de proyecciones de escenarios, escrito por el job `currency-scenarios`. Espejo de
// classes/models/ScenarioForecast.ts (tests/appdb/schema_parity.test.ts).
export interface ScenarioEventDoc {
  id: string
  date: string
  day: number
  title: string
  probability: number
  impactPct: number
  requestedImpactPct: number | null
  rationale: string
  sources: { title: string; link: string }[]
}

export interface ScenarioForecastDoc {
  currency: string
  date: string
  asOf: string
  anchor: number
  horizonDates: string[]
  returns: number[]
  base: FanDay[]
  mixed: FanDay[]
  events: ScenarioEventDoc[]
  rejectedEvents: { title: string; reason: string }[]
  impactCapPct: number
  params: { paths: number; block: number; seed: number; windowDays: number } | null
}

const ScenarioForecastSchema = new Schema(
  {
    currency: { type: String, required: true },
    date: { type: String, required: true },
    asOf: { type: String, required: true },
    anchor: { type: Number, required: true },
    horizonDates: { type: [String], default: [] },
    returns: { type: [Number], default: [] },
    base: { type: [Schema.Types.Mixed], default: [] },
    mixed: { type: [Schema.Types.Mixed], default: [] },
    events: { type: [Schema.Types.Mixed], default: [] },
    rejectedEvents: { type: [Schema.Types.Mixed], default: [] },
    impactCapPct: { type: Number, default: 0 },
    params: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
)

ScenarioForecastSchema.index({ currency: 1, date: 1 }, { unique: true })

export const ScenarioForecastModel: Model<ScenarioForecastDoc> =
  (mongoose.models.ScenarioForecast as Model<ScenarioForecastDoc>) ||
  mongoose.model<ScenarioForecastDoc>(
    'ScenarioForecast',
    ScenarioForecastSchema,
    'scenarioforecasts'
  )
