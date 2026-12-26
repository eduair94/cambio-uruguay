// Mirror of app/server/models/ResidencialesSnapshot.ts, bound to the APP's Mongo (classes/appdb.ts).
// `sync_residenciales.ts` upserts the single `key:"uy"` document; /api/residenciales serves it.
import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { ResidencialesSnapshot } from "../residenciales/types";

const ResidencialesSnapshotSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    generatedAt: { type: String, required: true },
    readAt: { type: String, required: true },
    editions: { type: Schema.Types.Mixed, required: true },
    entries: { type: [Schema.Types.Mixed], default: [] },
    barrios: { type: [Schema.Types.Mixed], default: [] },
    retired: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

export const ResidencialesSnapshotModel = appModel<ResidencialesSnapshot>(
  "ResidencialesSnapshot", ResidencialesSnapshotSchema, "residencialessnapshots"
);
