import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { ContenedorMeta } from "../contenedores/types";

// El documento de la última corrida de contenedores: cuándo, a qué dólar, cómo le fue a cada fuente y
// el precio típico de cada tipo y tamaño. Lo lee /api/contenedores (`app/server/models/ContenedorMeta.ts`).
const ContenedorMetaSchema = new Schema(
  {
    key: { type: String, required: true },
    generatedAt: { type: String, required: true },
    usdUyu: { type: Number, required: true },
    listings: { type: Number, default: 0 },
    counts: { type: Schema.Types.Mixed, default: {} },
    runs: { type: [Schema.Types.Mixed], default: [] },
    summary: { type: [Schema.Types.Mixed], default: [] },
    freshDays: { type: Number, default: 3 },
  },
  { timestamps: true }
);

ContenedorMetaSchema.index({ key: 1 }, { unique: true });

export const ContenedorMetaModel = appModel<ContenedorMeta & { key: string }>("ContenedorMeta", ContenedorMetaSchema, "contenedormetas");
