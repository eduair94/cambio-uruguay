// APP DB, cómo le fue a cada proyección a 5, 21 y 63 días hábiles, con la corrección explicada
// cuando el precio se salió de la banda (classes/scenarios/corrections.ts). Una fila por
// proyección y plazo. Espejo de app/server/models/ScenarioEvaluation.ts.
import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { Correction, Evaluation } from "../scenarios/corrections";

export interface ScenarioEvaluationDoc extends Evaluation {
  currency: string;
  correction: Correction | null;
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
  { timestamps: true },
);

ScenarioEvaluationSchema.index({ currency: 1, forecastDate: 1, lag: 1 }, { unique: true });
ScenarioEvaluationSchema.index({ currency: 1, date: -1 });

export const ScenarioEvaluationModel = appModel<ScenarioEvaluationDoc>(
  "ScenarioEvaluation",
  ScenarioEvaluationSchema,
  "scenarioevaluations",
);
