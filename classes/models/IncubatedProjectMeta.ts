// Mirror of app/server/models/IncubatedProjectMeta.ts: the date and the counts of the last full read
// of the incubators' lists. One document, `key: "uy"`.
import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { IncubatedProjectMeta } from "../incubadoras/types";

const IncubatedProjectMetaSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    checkedAt: { type: String, required: true },
    counts: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const IncubatedProjectMetaModel = appModel<IncubatedProjectMeta>(
  "IncubatedProjectMeta",
  IncubatedProjectMetaSchema,
  "incubatedprojectmetas"
);
