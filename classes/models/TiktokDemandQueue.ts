import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { TiktokDemandQueue } from "../tiktokdemand/types";

// APP DB, one live document (`key: tiktok_demand`), written by `currency-tiktok-demand` and read by
// the PRIVATE /estadisticas-de-busqueda. Like searchdemandqueues it says where the site does NOT
// reach, which is the content plan. Mirror of app/server/models/TiktokDemandQueue.ts.
const TiktokDemandQueueSchema = new Schema(
  {
    key: { type: String, required: true },
    asOf: { type: String, required: true },
    windowDays: { type: Number, default: 0 },
    videos: { type: Number, default: 0 },
    analyzed: { type: Number, default: 0 },
    relevant: { type: Number, default: 0 },
    collectorLastRunAt: { type: Date, default: null },
    items: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

TiktokDemandQueueSchema.index({ key: 1 }, { unique: true });

export const TiktokDemandQueueModel = appModel<TiktokDemandQueue>(
  "TiktokDemandQueue",
  TiktokDemandQueueSchema,
  "tiktokdemandqueues"
);
