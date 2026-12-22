import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { CarQuestionCriteria } from "../carquestions/criteria";

// Los hilos que ya se clasificaron, para no pagarle dos veces al modelo por el mismo. PRIVADA: el app
// no la lee. Sin autor, sin título y sin texto: el id alcanza.
export interface CarQuestionThreadDoc {
  postId: string;
  kind: "search" | "compare" | "covered" | "other";
  slug: string | null;
  path: string | null;
  criteria: CarQuestionCriteria | null;
  models: string[];
  askedAt: Date;
  classifiedAt: Date;
}

const CarQuestionThreadSchema = new Schema(
  {
    postId: { type: String, required: true },
    kind: { type: String, required: true },
    slug: { type: String, default: null },
    path: { type: String, default: null },
    criteria: { type: Schema.Types.Mixed, default: null },
    models: { type: [String], default: [] },
    askedAt: { type: Date, required: true },
    classifiedAt: { type: Date, required: true },
  },
  { timestamps: false }
);
CarQuestionThreadSchema.index({ postId: 1 }, { unique: true });

export const CarQuestionThreadModel = appModel<CarQuestionThreadDoc>(
  "CarQuestionThread",
  CarQuestionThreadSchema,
  "carquestionthreads"
);
