// Mirror of app/server/models/AppUy.ts, bound to the APP's Mongo (classes/appdb.ts). One document per
// project of /apps-hechas-en-uruguay; content from scripts/oneoff/apps_uy_upsert.ts (validated by
// classes/apps-uy/validate.ts), health and screenshots from sync_apps_uy.ts.
import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { AppUy } from "../apps-uy/types";

const AppUySchema = new Schema(
  {
    slug: { type: String, required: true },
    status: { type: String, required: true, default: "published" },
    name: { type: String, required: true },
    url: { type: String, default: undefined },
    urlLabel: { type: String, default: undefined },
    docs: { type: String, default: undefined },
    platforms: { type: [String], default: [] },
    android: { type: Schema.Types.Mixed, default: undefined },
    ios: { type: Schema.Types.Mixed, default: undefined },
    steam: { type: Schema.Types.Mixed, default: undefined },
    category: { type: String, required: true },
    genre: { type: String, default: undefined },
    summary: { type: String, required: true },
    tagline: { type: String, required: true },
    howItWorks: { type: [Schema.Types.Mixed], default: [] },
    features: { type: [String], default: [] },
    audience: { type: String, default: "" },
    price: { type: String, default: undefined },
    priceKind: { type: String, default: null },
    publisher: { type: String, default: undefined },
    uruguayBy: { type: String, required: true },
    origin: { type: String, required: true },
    originSource: { type: String, default: undefined },
    note: { type: String, default: undefined },
    faq: { type: [Schema.Types.Mixed], default: [] },
    sources: { type: [Schema.Types.Mixed], default: [] },
    verifiedAt: { type: String, required: true },
    listedAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
    shots: { type: [Schema.Types.Mixed], default: [] },
    health: { type: Schema.Types.Mixed, default: null },
    steamInfo: { type: Schema.Types.Mixed, default: null },
    history: { type: [Schema.Types.Mixed], default: [] },
  },
  { collection: "hechasenuyapps", versionKey: false }
);

AppUySchema.index({ slug: 1 }, { unique: true });
AppUySchema.index({ status: 1 });

export const AppUyModel = appModel<AppUy>("AppUy", AppUySchema, "hechasenuyapps");
