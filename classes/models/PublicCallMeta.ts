// Mirror of app/server/models/PublicCallMeta.ts: when Uruguay Concursa was last read whole and how many
// calls it had. One document, `key: "uy"`.
import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { PublicCallMeta } from "../llamados/types";

const PublicCallMetaSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    checkedAt: { type: String, required: true },
    calls: { type: Number, default: 0 },
    teaching: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const PublicCallMetaModel = appModel<PublicCallMeta>("PublicCallMeta", PublicCallMetaSchema, "publiccallmetas");
