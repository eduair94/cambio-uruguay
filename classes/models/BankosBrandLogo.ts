// Mirror of app/server/models/BankosBrandLogo.ts, bound to the APP's Mongo (classes/appdb.ts).
// One document per brand of /descuentos-con-tarjeta-uruguay: its logo, copied to the site's photo
// bucket. Written by `currency-bankos-logos` (sync_bankos_logos.ts); the app reads only status "ok".
import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { BrandLogoRecord } from "../bankoslogos/types";

const BankosBrandLogoSchema = new Schema(
  {
    brandId: { type: String, required: true },
    name: { type: String, required: true },
    status: { type: String, required: true },
    url: { type: String, default: null },
    source: { type: String, default: null },
    sourceUrl: { type: String, default: null },
    inputs: { type: String, default: "" },
    instagramSkipped: { type: Boolean, default: false },
    method: { type: Number, default: 1 },
    pendingSearch: { type: Boolean, default: false },
    framed: { type: Boolean, default: false },
    failures: { type: Number, default: 0 },
    checkedAt: { type: Date, required: true },
  },
  { timestamps: true }
);

BankosBrandLogoSchema.index({ brandId: 1 }, { unique: true });
BankosBrandLogoSchema.index({ status: 1 });

export const BankosBrandLogoModel = appModel<BrandLogoRecord>("BankosBrandLogo", BankosBrandLogoSchema, "bankosbrandlogos");
