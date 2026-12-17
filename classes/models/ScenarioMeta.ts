// APP DB, el estado de los escenarios por moneda: la calibración (la medida sobre la historia al
// lanzar y la de las proyecciones reales a medida que se puntúan) y qué pasó con cada evento ya
// vencido. Espejo de app/server/models/ScenarioMeta.ts.
import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { EventOutcome } from "../scenarios/corrections";

export interface CalibrationRow {
  lag: number;
  n: number;
  coverage80: number | null;
  coverage50: number | null;
}

export interface ScenarioMetaDoc {
  currency: string;
  lastRunAt: Date | null;
  /** Backtest del modelo base sobre la serie propia (arranques cada 10 días hábiles). */
  backtest: CalibrationRow[];
  /** Las proyecciones reales ya puntuadas. */
  live: CalibrationRow[];
  /** Resultado de cada evento vencido, por id; con la fuente que lo confirma. */
  eventOutcomes: Record<string, { outcome: EventOutcome; source: string | null; checkedAt: string }>;
}

const ScenarioMetaSchema = new Schema(
  {
    currency: { type: String, required: true },
    lastRunAt: { type: Date, default: null },
    backtest: { type: [Schema.Types.Mixed], default: [] },
    live: { type: [Schema.Types.Mixed], default: [] },
    eventOutcomes: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, minimize: false },
);

ScenarioMetaSchema.index({ currency: 1 }, { unique: true });

export const ScenarioMetaModel = appModel<ScenarioMetaDoc>(
  "ScenarioMeta",
  ScenarioMetaSchema,
  "scenariometas",
);
