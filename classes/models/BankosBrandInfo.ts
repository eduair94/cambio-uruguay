// Mirror of app/server/models/BankosBrandInfo.ts, bound to the APP's Mongo (classes/appdb.ts).
// One document per Bankos brand: what the business IS, for /descuentos-con-tarjeta-uruguay.
// Written by `currency-bankos-brands` (sync_bankos_brands.ts); the app reads only status "ok".
import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { BankosBrandInfo } from "../bankosbrands/types";

const BankosBrandInfoSchema = new Schema(
  {
    brandId: { type: String, required: true },
    name: { type: String, required: true },
    status: { type: String, required: true },
    summary: { type: String, default: null },
    description: { type: String, default: null },
    tags: { type: [String], default: [] },
    website: { type: String, default: null },
    instagram: { type: String, default: null },
    images: { type: Schema.Types.Mixed, default: [] },
    address: { type: String, default: null },
    siteDescription: { type: String, default: null },
    sources: { type: Schema.Types.Mixed, default: [] },
    confidence: { type: String, default: null },
    model: { type: String, default: "" },
    textVersion: { type: Number, default: 1 },
    checkedAt: { type: Date, required: true },
  },
  { timestamps: true }
);

BankosBrandInfoSchema.index({ brandId: 1 }, { unique: true });
BankosBrandInfoSchema.index({ status: 1 });

export const BankosBrandInfoModel = appModel<BankosBrandInfo>(
  "BankosBrandInfo",
  BankosBrandInfoSchema,
  "bankosbrandinfos"
);
