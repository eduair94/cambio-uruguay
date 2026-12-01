// Mirror of app/server/models/AppUyShot.ts: the webp bytes of each current screenshot, one row per
// project and kind, kept apart from the listing so the list never drags the images along.
import { Schema } from "mongoose";
import { appModel } from "../appdb";

export interface AppUyShotRow {
  slug: string;
  kind: "desktop" | "mobile";
  hash: string;
  webp: Buffer;
  w: number;
  h: number;
  capturedAt: string;
}

const AppUyShotSchema = new Schema(
  {
    slug: { type: String, required: true },
    kind: { type: String, required: true },
    hash: { type: String, required: true },
    webp: { type: Buffer, required: true },
    w: { type: Number, required: true },
    h: { type: Number, required: true },
    capturedAt: { type: String, required: true },
  },
  { collection: "hechasenuyshots", versionKey: false }
);

AppUyShotSchema.index({ slug: 1, kind: 1 }, { unique: true });

export const AppUyShotModel = appModel<AppUyShotRow>("AppUyShot", AppUyShotSchema, "hechasenuyshots");
