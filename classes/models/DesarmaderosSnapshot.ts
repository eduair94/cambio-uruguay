// Mirror of app/server/models/DesarmaderosSnapshot.ts, bound to the APP's Mongo (classes/appdb.ts).
// `sync_desarmaderos.ts` upserts the single `key:"uy"` document; /api/desarmaderos serves it.
import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { DesarmaderosSnapshot } from "../desarmaderos/types";

const DesarmaderosSnapshotSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    generatedAt: { type: String, required: true },
    readAt: { type: String, required: true },
    entries: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

export const DesarmaderosSnapshotModel = appModel<DesarmaderosSnapshot>(
  "DesarmaderosSnapshot", DesarmaderosSnapshotSchema, "desarmaderossnapshots"
);
