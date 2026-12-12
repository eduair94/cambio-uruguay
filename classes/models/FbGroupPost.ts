import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { FbGroupPostDocument } from "../fbgroups/types";

// APP DB `fbgroupposts`: one document per post read in a Facebook group (sync_fb_groups.ts), classified
// and with its photos copied to B2 (`fbg/<postId>/…`). PRIVATE: the directories take these posts only
// behind their own switches, and the author is only an HMAC (`authorKey`), never a name, a profile or
// Facebook's id. Pruned 45 days after `lastSeen`. See docs/app/FB_GRUPOS.md.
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

const FbGroupPostSchema = new Schema(
  {
    postId: { type: String, required: true },
    groupIds: { type: [String], default: [] },
    groupKind: { type: String, default: "mixto" },
    url: { type: String, default: null },
    createdAt: { type: String, default: null },
    firstSeen: { type: String, required: true },
    lastSeen: { type: String, required: true },
    authorKey: { type: String, default: null },
    text: { type: String, default: null },
    attachmentTitle: { type: String, default: null },
    sale: { type: new Schema({ priceText: { type: String, default: null }, location: { type: String, default: null } }, { _id: false }), default: null },
    marketplaceItemId: { type: String, default: null },
    marketplaceItemFrom: { type: String, default: null },
    itemLinkInText: { type: String, default: null },
    photos: { type: [PhotoSchema], default: [] },
    photoHashes: { type: [String], default: [] },
    kind: { type: String, required: true },
    kindReason: { type: String, default: "" },
    category: { type: String, default: null },
    copyKeys: { type: [String], default: [] },
    copyOf: { type: String, default: null },
    suspectOf: { type: String, default: null },
  },
  { timestamps: false }
);
FbGroupPostSchema.index({ postId: 1 }, { unique: true });
FbGroupPostSchema.index({ kind: 1, lastSeen: -1 });
FbGroupPostSchema.index({ groupIds: 1, lastSeen: -1 });
FbGroupPostSchema.index({ authorKey: 1 });
FbGroupPostSchema.index({ marketplaceItemId: 1 });
FbGroupPostSchema.index({ copyKeys: 1 });
FbGroupPostSchema.index({ photoHashes: 1 });
FbGroupPostSchema.index({ lastSeen: 1 });

export const FbGroupPostModel = appModel<FbGroupPostDocument>("FbGroupPost", FbGroupPostSchema, "fbgroupposts");
