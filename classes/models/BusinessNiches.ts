// Dónde falta cada rubro (`businessniches`, un documento): lo escribe `currency-negocios-nichos` y lo lee
// /donde-abrir-un-negocio-uruguay (espejo: app/server/models/BusinessNiches.ts).
import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { NichesSnapshot } from "../negocios/nichos/types";

const BusinessNichesSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    generatedAt: { type: String, required: true },
    usdUyu: { type: Number, required: true },
    prices: { type: Schema.Types.Mixed, required: true },
    offers: { type: [Schema.Types.Mixed], default: [] },
    rubros: { type: [Schema.Types.Mixed], default: [] },
    zones: { type: [Schema.Types.Mixed], default: [] },
    cells: { type: [Schema.Types.Mixed], default: [] },
    spots: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

export const BusinessNichesModel = appModel<NichesSnapshot>("BusinessNiches", BusinessNichesSchema, "businessniches");
