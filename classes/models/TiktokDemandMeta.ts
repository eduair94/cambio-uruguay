import { Schema } from "mongoose";
import { appModel } from "../appdb";

export interface TiktokDemandMeta {
  key: string;
  lastRunAt: Date | null;
  host: string;
  channels: { handle: string; videos: number; failure: string | null }[];
  received: number;
}

// APP DB, the collector's last run (`key: collector`), written by the app's ingest route on every
// post from the OMEN 15. The job copies `lastRunAt` into the queue so the page says how fresh the
// reading is. Mirror of app/server/models/TiktokDemandMeta.ts.
const TiktokDemandMetaSchema = new Schema(
  {
    key: { type: String, required: true },
    lastRunAt: { type: Date, default: null },
    host: { type: String, default: "" },
    channels: { type: [Schema.Types.Mixed], default: [] },
    received: { type: Number, default: 0 },
  },
  { timestamps: true }
);

TiktokDemandMetaSchema.index({ key: 1 }, { unique: true });

export const TiktokDemandMetaModel = appModel<TiktokDemandMeta>(
  "TiktokDemandMeta",
  TiktokDemandMetaSchema,
  "tiktokdemandmetas"
);
