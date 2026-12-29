import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { TecnologiaMeta } from "../tecnologia/types";

// El documento de la última corrida de los directorios de tecnología: cuándo, a qué dólar, cómo le fue a
// cada fuente, cuántos avisos tiene cada categoría y el precio típico de cada tipo, nuevo y usado aparte.
// `app/server/models/TecnologiaMeta.ts` es su espejo (tests/appdb/schema_parity.test.ts).
const TecnologiaMetaSchema = new Schema(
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

TecnologiaMetaSchema.index({ key: 1 }, { unique: true });

export const TecnologiaMetaModel = appModel<TecnologiaMeta & { key: string }>("TecnologiaMeta", TecnologiaMetaSchema, "tecnologiametas");
