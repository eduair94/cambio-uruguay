// Los locales mirados como lugar para uno de comida (`foodpremises`, un documento): lo escribe `currency-negocios-nichos` y lo
// lee /donde-abrir-un-restaurante-uruguay (espejo: app/server/models/FoodPremises.ts).
import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { FoodPremisesSnapshot } from "../negocios/nichos/comida";

const FoodPremisesSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    generatedAt: { type: String, required: true },
    rubros: { type: [String], default: [] },
    spread: { type: Number, required: true },
    check: { type: Schema.Types.Mixed, required: true },
    excluded: { type: Schema.Types.Mixed, required: true },
    premises: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

export const FoodPremisesModel = appModel<FoodPremisesSnapshot>("FoodPremises", FoodPremisesSchema, "foodpremises");
