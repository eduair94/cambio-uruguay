import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { CortacespedMeta } from "../cortacesped/types";

// El documento de la última corrida de tractores y cortadoras de césped: cuándo, a qué dólar, cómo
// le fue a cada fuente, el precio típico de cada tipo y qué categorías no trajeron nada. Lo lee
// /api/cortacesped para decir qué se leyó y cuándo (`app/server/models/CortacespedMeta.ts`).
const CortacespedMetaSchema = new Schema(
  {
    key: { type: String, required: true },
    generatedAt: { type: String, required: true },
    usdUyu: { type: Number, required: true },
    listings: { type: Number, default: 0 },
    counts: { type: Schema.Types.Mixed, default: {} },
    runs: { type: [Schema.Types.Mixed], default: [] },
    summary: { type: [Schema.Types.Mixed], default: [] },
    uncovered: { type: [String], default: [] },
    freshDays: { type: Number, default: 3 },
  },
  { timestamps: true }
);

CortacespedMetaSchema.index({ key: 1 }, { unique: true });

export const CortacespedMetaModel = appModel<CortacespedMeta & { key: string }>(
  "CortacespedMeta",
  CortacespedMetaSchema,
  "cortacespedmetas"
);
