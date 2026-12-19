import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { KinguiSnapshot } from "../kingui/types";

const KinguiSnapshotSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    generatedAt: { type: Date, required: true },
    sourceGeneratedAt: { type: String, default: null },
    stats: { type: Schema.Types.Mixed, required: true },
    data: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true },
);

export const KinguiSnapshotModel = appModel<KinguiSnapshot>(
  "KinguiSnapshot",
  KinguiSnapshotSchema,
  "kinguisnapshots",
);
