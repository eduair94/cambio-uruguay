import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { VideoWeekly } from "../videopages/types";

// APP DB, un documento por semana (/videos/semana/<slug>). Se escribe una vez y no cambia. Espejo de
// app/server/models/VideoWeekly.ts (tests/appdb/schema_parity.test.ts).
const VideoWeeklySchema = new Schema(
  {
    week: { type: String, required: true },
    slug: { type: String, required: true },
    title: { type: String, required: true },
    lead: { type: String, required: true },
    themes: { type: [Schema.Types.Mixed], default: [] },
    videos: { type: [String], default: [] },
    createdAt: { type: Date, required: true },
  },
  { versionKey: false },
);

VideoWeeklySchema.index({ week: -1 }, { unique: true });
VideoWeeklySchema.index({ slug: 1 }, { unique: true });

export const VideoWeeklyModel = appModel<VideoWeekly>("VideoWeekly", VideoWeeklySchema, "videoweeklies");
