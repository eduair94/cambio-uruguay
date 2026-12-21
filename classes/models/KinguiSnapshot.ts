import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { KinguiSnapshot } from "../kingui/types";

const KinguiSnapshotSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    generatedAt: { type: Date, required: true },
    sourceGeneratedAt: { type: String, default: null },
    stats: { type: Schema.Types.Mixed, required: true },
    verification: { type: Schema.Types.Mixed, default: null },
    // Enlaces de Maps resueltos y geocodificaciones de las páginas oficiales, entre corridas.
    officialCache: { type: Schema.Types.Mixed, default: null },
    // Versión de los archivos de Tengui y última vez que se miró si cambiaron.
    etags: { type: Schema.Types.Mixed, default: null },
    checkedAt: { type: Date, default: null },
    data: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true },
);

export const KinguiSnapshotModel = appModel<KinguiSnapshot>(
  "KinguiSnapshot",
  KinguiSnapshotSchema,
  "kinguisnapshots",
);
