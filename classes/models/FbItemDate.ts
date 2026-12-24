import { Schema } from "mongoose";
import { appModel } from "../appdb";

// APP DB `fbitemdates`: when each Facebook Marketplace item was published, by item id. Every search
// card and every item page states it (`creation_time`); classes/fbphotos/dates.ts writes it and the
// app shows it as «Publicado hace 3 semanas» (docs/app/FB_FOTOS.md). Kept apart from
// `fbitemphotos` because that collection is also a reading queue: a document there means "this item
// was asked for or read", and one per card seen would fill it with items nobody publishes.
export interface FbItemDateDocument {
  id: string;
  /** ISO instant, as Facebook states it. */
  publishedAt: string;
  /** Last time a reader confirmed it (renewed every couple of weeks at most): the TTL counts from here. */
  seenAt: Date;
}

export const FB_DATES_KEPT_DAYS = 90;

const FbItemDateSchema = new Schema(
  {
    id: { type: String, required: true },
    publishedAt: { type: String, required: true },
    seenAt: { type: Date, required: true },
  },
  { timestamps: false, id: false },
);
FbItemDateSchema.index({ id: 1 }, { unique: true });
FbItemDateSchema.index({ seenAt: 1 }, { expireAfterSeconds: FB_DATES_KEPT_DAYS * 86_400 });

export const FbItemDateModel = appModel<FbItemDateDocument>("FbItemDate", FbItemDateSchema, "fbitemdates");
