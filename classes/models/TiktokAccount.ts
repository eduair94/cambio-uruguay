import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { TiktokAccount } from "../tiktokuy/types";

// APP DB, una cuenta de TikTok que se lee para /videos-de-tiktok-uruguay, o que se probó y no sirvió. Las nuevas las
// escribe /api/video-texts/ingest (búsquedas de la OMEN 15); el resto, `currency-tiktok-uy`. Espejo de
// app/server/models/TiktokAccount.ts (tests/appdb/schema_parity.test.ts).
const TiktokAccountSchema = new Schema(
  {
    handle: { type: String, required: true },
    name: { type: String, default: "" },
    bio: { type: String, default: "" },
    origin: { type: String, required: true },
    found: { type: String, default: "" },
    judged: { type: Number, default: 0 },
    accepted: { type: Number, default: 0 },
    lastVideoAt: { type: Date, default: null },
    readAt: { type: Date, default: null },
    nextReadAt: { type: Date, required: true },
    failures: { type: Number, default: 0 },
  },
  { timestamps: true }
);

TiktokAccountSchema.index({ handle: 1 }, { unique: true });
TiktokAccountSchema.index({ nextReadAt: 1 });

export const TiktokAccountModel = appModel<TiktokAccount>("TiktokAccount", TiktokAccountSchema, "tiktokaccounts");
