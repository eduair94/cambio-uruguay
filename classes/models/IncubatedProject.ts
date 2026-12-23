// Mirror of app/server/models/IncubatedProject.ts, bound to the APP's Mongo (classes/appdb.ts).
// `sync_incubadoras.ts` upserts one document per project; /api/incubadoras/ideas serves them.
import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { IncubatedProject } from "../incubadoras/types";

const IncubatedProjectSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    source: { type: String, required: true },
    slug: { type: String, required: true },
    pageSlug: { type: String, required: true, index: true },
    name: { type: String, required: true },
    url: { type: String, required: true },
    startYear: { type: Number, default: null },
    website: { type: String, default: null },
    accounts: { type: [String], default: [] },
    record: { type: [Schema.Types.Mixed], default: [] },
    site: { type: Schema.Types.Mixed, default: null },
    listed: { type: Boolean, required: true },
    evaluation: { type: Schema.Types.Mixed, default: null },
    dossier: { type: Schema.Types.Mixed, default: null },
    score: { type: Number, default: null },
    path: { type: String, default: null },
  },
  { timestamps: true }
);

export const IncubatedProjectModel = appModel<IncubatedProject>(
  "IncubatedProject",
  IncubatedProjectSchema,
  "incubatedprojects"
);
