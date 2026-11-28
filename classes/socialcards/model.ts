// The engravings behind the social cards, on the NUXT APP's database (classes/appdb.ts), one document
// per background key. `currency-social-images` writes them; the API (index.ts, `GET /social-card`)
// reads them to draw each card. Only the backend touches this collection: the app never reads it.
//
// `hash` is the hash of the request the app published for that key (the post text, or the scene for
// the data posts): when the text of a post changes, the next run draws it again.
import { Schema } from "mongoose";
import { appModel } from "../appdb";

const SocialBackgroundSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    hash: { type: String, required: true },
    image: { type: Buffer, required: true },
    scene: { type: String, default: "" },
    model: { type: String, default: "" },
    costUsd: { type: Number, default: 0 },
    createdAt: { type: Date, required: true },
  },
  { collection: "socialbackgrounds", versionKey: false }
);

/** Spend per calendar month (UTC), so the monthly cap survives a background being drawn again. */
const SocialImageSpendSchema = new Schema(
  {
    month: { type: String, required: true, unique: true },
    usd: { type: Number, default: 0 },
    images: { type: Number, default: 0 },
  },
  { collection: "socialimagespends", versionKey: false }
);

export interface SocialBackgroundDoc {
  key: string;
  hash: string;
  image: Buffer;
  scene: string;
  model: string;
  costUsd: number;
  createdAt: Date;
}

export const SocialBackground = appModel<SocialBackgroundDoc>(
  "SocialBackground",
  SocialBackgroundSchema,
  "socialbackgrounds"
);
export const SocialImageSpend = appModel<{ month: string; usd: number; images: number }>(
  "SocialImageSpend",
  SocialImageSpendSchema,
  "socialimagespends"
);
