import { Schema } from "mongoose";
import { appModel } from "../appdb";

// Dos documentos (`docId`): `public`, los conteos de lo publicado y cómo le fue a cada fuente, que lee
// /api/repuestos; y `state`, por dónde sigue la lectura de cada fuente, que sólo lee el job.
const CarPartMetaSchema = new Schema(
  {
    docId: { type: String, required: true },
    generatedAt: { type: String, required: true },
    data: { type: Schema.Types.Mixed, default: {} },
  },
  { autoCreate: false, autoIndex: false }
);

CarPartMetaSchema.index({ docId: 1 }, { unique: true });

export const CarPartMetaModel = appModel<{ docId: string; generatedAt: string; data: Record<string, unknown> }>(
  "CarPartMeta", CarPartMetaSchema, "carpartmetas"
);
