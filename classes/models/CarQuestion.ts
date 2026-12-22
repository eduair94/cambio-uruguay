import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { QuestionSummary } from "../carquestions/analyze";
import type { CarQuestionCriteria } from "../carquestions/criteria";

// Una pregunta de compra con su respuesta del día: /autos-usados-uruguay/preguntas/<slug>.
// La escribe `sync_car_questions.ts` y la lee el app. Espejo de `app/server/models/CarQuestion.ts`
// (tests/appdb/schema_parity.test.ts).
//
// SIN HILOS NI AUTORES: acá sólo hay requisitos y cuántas veces se preguntó.
export interface CarQuestionDoc {
  slug: string;
  kind: "search" | "compare";
  criteria: CarQuestionCriteria | null;
  models: string[];
  asks: number;
  lastAskedAt: Date | null;
  summary: QuestionSummary | null;
  indexable: boolean;
  createdAt: Date;
  analyzedAt: Date;
}

const CarQuestionSchema = new Schema(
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
  { timestamps: false }
);
CarQuestionSchema.index({ slug: 1 }, { unique: true });

export const CarQuestionModel = appModel<CarQuestionDoc>("CarQuestion", CarQuestionSchema, "carquestions");
