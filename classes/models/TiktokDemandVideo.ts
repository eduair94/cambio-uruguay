import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { TiktokDemandVideo } from "../tiktokdemand/types";

// APP DB, one document per TikTok video. The app's ingest route writes the reading the OMEN 15
// posts (tiktok-mcp/src/collect.ts); `currency-tiktok-demand` writes `analysis`. PRIVATE: it feeds
// the queue of /estadisticas-de-busqueda and nothing public. Mirror of app/server/models/
// TiktokDemandVideo.ts (tests/appdb/schema_parity.test.ts).
const TiktokDemandVideoSchema = new Schema(
  {
    videoId: { type: String, required: true },
    url: { type: String, required: true },
    handle: { type: String, required: true },
    caption: { type: String, default: "" },
    createTime: { type: Number, required: true },
    durationSec: { type: Number, default: null },
    plays: { type: Number, default: null },
    likes: { type: Number, default: null },
    comments: { type: Number, default: null },
    shares: { type: Number, default: null },
    saves: { type: Number, default: null },
    country: { type: String, default: null },
    suggestedSearches: { type: [String], default: [] },
    hashtags: { type: [String], default: [] },
    transcript: { type: Schema.Types.Mixed, default: null },
    transcriptStatus: { type: String, default: "unread" },
    readAt: { type: Date, required: true },
    firstSeenAt: { type: Date, required: true },
    analysis: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

TiktokDemandVideoSchema.index({ videoId: 1 }, { unique: true });
TiktokDemandVideoSchema.index({ createTime: -1 });

export const TiktokDemandVideoModel = appModel<TiktokDemandVideo>(
  "TiktokDemandVideo",
  TiktokDemandVideoSchema,
  "tiktokdemandvideos"
);
