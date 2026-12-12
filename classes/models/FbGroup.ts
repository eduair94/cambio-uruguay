import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { FbGroupKind } from "../fbgroups/types";

// APP DB `fbgroups`: one document per Facebook group the `backup-1` session is a member of, as its own
// groups page lists them (sync_fb_groups.ts, once a day), with the reader's memory of each: when it
// was last read, how busy it is, the newest post seen. Private; see docs/app/FB_GRUPOS.md.
export interface FbGroupDocument {
  id: string;
  name: string;
  kind: FbGroupKind;
  joinedSeenAt: string | null;
  lastReadAt: string | null;
  postsPerDay: number | null;
  newestPostId: string | null;
  newestAt: string | null;
  reads: number;
  posts: number;
  /** The group's rules as the reply job last read them (classes/fbgroups/comment.ts). */
  rulesText?: string | null;
  promoBanned?: boolean | null;
  rulesCheckedAt?: string | null;
}

const FbGroupSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, default: "" },
    kind: { type: String, default: "mixto" },
    joinedSeenAt: { type: String, default: null },
    lastReadAt: { type: String, default: null },
    postsPerDay: { type: Number, default: null },
    newestPostId: { type: String, default: null },
    newestAt: { type: String, default: null },
    reads: { type: Number, default: 0 },
    posts: { type: Number, default: 0 },
    rulesText: { type: String, default: null },
    promoBanned: { type: Boolean, default: null },
    rulesCheckedAt: { type: String, default: null },
  },
  { timestamps: false }
);
FbGroupSchema.index({ id: 1 }, { unique: true });

export const FbGroupModel = appModel<FbGroupDocument>("FbGroup", FbGroupSchema, "fbgroups");
