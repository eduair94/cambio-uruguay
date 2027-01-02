import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { VideoTranscript } from "../videopages/types";

// APP DB, PRIVADA: lo que se dice en cada video, leído en la OMEN 15 y guardado por /api/video-texts/ingest. Sirve
// para escribir el resumen y nunca va a una página. Mongo lo borra a los 130 días de leído. Espejo de
// app/server/models/VideoTranscript.ts (tests/appdb/schema_parity.test.ts).
const VideoTranscriptSchema = new Schema(
  {
    ref: { type: String, required: true },
    platform: { type: String, required: true },
    videoId: { type: String, required: true },
    status: { type: String, required: true },
    language: { type: String, default: "" },
    text: { type: String, default: "" },
    durationSec: { type: Number, default: null },
    tries: { type: Number, default: 0 },
    readAt: { type: Date, required: true },
    summaryTries: { type: Number, default: 0 },
    summaryWhy: { type: String, default: "" },
  },
  { versionKey: false },
);

VideoTranscriptSchema.index({ ref: 1 }, { unique: true });
VideoTranscriptSchema.index({ readAt: 1 }, { expireAfterSeconds: 130 * 86_400 });

export const VideoTranscriptModel = appModel<VideoTranscript>("VideoTranscript", VideoTranscriptSchema, "videotranscripts");
