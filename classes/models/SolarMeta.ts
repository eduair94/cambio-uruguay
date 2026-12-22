import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { SolarMeta } from "../solar/types";

// El documento de la última corrida de equipos solares: cuándo, a qué dólar, cómo le fue a cada fuente
// y el precio típico de cada tipo. Lo lee /api/solar/equipos (`app/server/models/SolarMeta.ts`).
const SolarMetaSchema = new Schema(
  {
    key: { type: String, required: true },
    generatedAt: { type: String, required: true },
    usdUyu: { type: Number, required: true },
    listings: { type: Number, default: 0 },
    runs: { type: [Schema.Types.Mixed], default: [] },
    summary: { type: [Schema.Types.Mixed], default: [] },
    freshDays: { type: Number, default: 3 },
  },
  { timestamps: true }
);

SolarMetaSchema.index({ key: 1 }, { unique: true });

export const SolarMetaModel = appModel<SolarMeta & { key: string }>("SolarMeta", SolarMetaSchema, "solarmetas");
