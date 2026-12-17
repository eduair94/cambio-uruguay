// APP DB, el libro de proyecciones de escenarios (job currency-scenarios): una fila por moneda y
// día, nunca reescrita después de ese día. Es lo que se puntúa: borrarla o pisarla borraría la
// calibración que la página publica. Espejo de app/server/models/ScenarioForecast.ts, vigilado por
// tests/appdb/schema_parity.test.ts. Ver docs/superpowers/specs/2026-12-17-escenarios-dolar-design.md.
import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { ScenarioEvent } from "../scenarios/events";
import type { FanDay } from "../scenarios/fan";

export interface ScenarioForecastDoc {
  currency: string;
  /** Día de la corrida (Montevideo). */
  date: string;
  /** Fecha del último precio usado como anclaje. */
  asOf: string;
  anchor: number;
  horizonDates: string[];
  /** Los rendimientos (log, sin tendencia) del bootstrap: el navegador recalcula con ellos. */
  returns: number[];
  base: FanDay[];
  mixed: FanDay[];
  events: ScenarioEvent[];
  rejectedEvents: { title: string; reason: string }[];
  impactCapPct: number;
  params: { paths: number; block: number; seed: number; windowDays: number };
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
  { timestamps: true },
);

ScenarioForecastSchema.index({ currency: 1, date: 1 }, { unique: true });

export const ScenarioForecastModel = appModel<ScenarioForecastDoc>(
  "ScenarioForecast",
  ScenarioForecastSchema,
  "scenarioforecasts",
);
