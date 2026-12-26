import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { FbItemPhotoDocument } from "../fbphotos/types";

// APP DB `fbitemphotos`: one document per Facebook Marketplace item that a directory publishes,
// with its photos copied to the B2 bucket (classes/media/b2.ts) and the little the quick view shows
// besides (condition, brand, the seller's sanitized text). sync_fb_photos.ts writes it; the app
// reads it at `/api/facebook/aviso/<id>` and writes only `requestedAt` (a visitor opened that
// listing's quick view, so the job reads it first). Never the seller's name or a contact.
const PhotoSchema = new Schema(
  {
    name: { type: String, required: true },
    fileId: { type: String, required: true },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    bytes: { type: Number, default: 0 },
  },
  { _id: false }
);

const FbItemPhotoSchema = new Schema(
  {
    id: { type: String, required: true },
    readAt: { type: String, default: null },
    found: { type: Boolean, default: false },
    gone: { type: Boolean, default: false },
    state: { type: String, default: null },
    stateSince: { type: String, default: null },
    title: { type: String, default: null },
    photos: { type: [PhotoSchema], default: [] },
    description: { type: String, default: null },
    condition: { type: String, default: null },
    conditionLabel: { type: String, default: null },
    brand: { type: String, default: null },
    failures: { type: Number, default: 0 },
    nextTryAt: { type: String, default: null },
    requestedAt: { type: String, default: null },
    soldReadAt: { type: String, default: null },
  },
  { timestamps: false }
);
FbItemPhotoSchema.index({ id: 1 }, { unique: true });
// The directories ask which ids are sold or reserved; the app reads by `id` otherwise.
FbItemPhotoSchema.index({ state: 1 });

export const FbItemPhotoModel = appModel<FbItemPhotoDocument>("FbItemPhoto", FbItemPhotoSchema, "fbitemphotos");
