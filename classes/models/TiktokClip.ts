import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { TiktokClip } from "../tiktokuy/types";

// APP DB, un documento por clip leído de una cuenta uruguaya de TikTok, aceptado o no: el veredicto se recuerda para
// no volver a preguntar. /videos-de-tiktok-uruguay muestra los `ok`. Espejo de app/server/models/TiktokClip.ts
// (tests/appdb/schema_parity.test.ts).
const TiktokClipSchema = new Schema(
  {
    videoId: { type: String, required: true },
    handle: { type: String, required: true },
    name: { type: String, default: "" },
    title: { type: String, default: "" },
    caption: { type: String, default: "" },
    about: { type: String, default: "" },
    ok: { type: Boolean, required: true },
    section: { type: String, default: null },
    reason: { type: String, default: null },
    method: { type: Number, required: true },
    thumbnail: { type: String, default: "" },
    publishedAt: { type: Date, required: true },
    views: { type: Number, default: null },
    relatedPage: { type: Schema.Types.Mixed, default: null },
    judgedAt: { type: Date, required: true },
    goneAt: { type: Date, default: null },
  },
  { timestamps: true }
);

TiktokClipSchema.index({ videoId: 1 }, { unique: true });
TiktokClipSchema.index({ ok: 1, publishedAt: -1 });
TiktokClipSchema.index({ handle: 1, publishedAt: -1 });

export const TiktokClipModel = appModel<TiktokClip>("TiktokClip", TiktokClipSchema, "tiktokclips");
