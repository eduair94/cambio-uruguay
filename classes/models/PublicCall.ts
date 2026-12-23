// Mirror of app/server/models/PublicCall.ts, bound to the APP's Mongo (classes/appdb.ts).
// `sync_llamados.ts` upserts one document per call of Uruguay Concursa; /api/llamados serves them.
import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { PublicCall } from "../llamados/types";

const PublicCallSchema = new Schema(
  {
    callId: { type: String, required: true, unique: true },
    number: { type: String, default: "" },
    title: { type: String, required: true },
    organism: { type: String, default: "" },
    unit: { type: String, default: "" },
    taskType: { type: String, default: "" },
    opensOn: { type: String, default: "" },
    closesOn: { type: String, required: true },
    positions: { type: Number, default: null },
    quotas: { type: [String], default: [] },
    applyInPortal: { type: Boolean, required: true },
    applyUrl: { type: String, default: null },
    applyText: { type: String, default: "" },
    place: { type: String, default: "" },
    hours: { type: String, default: "" },
    contract: { type: String, default: "" },
    tasks: { type: String, default: "" },
    requirements: { type: String, default: "" },
    payText: { type: String, default: "" },
    stages: { type: String, default: "" },
    listed: { type: Boolean, required: true },
    reading: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

PublicCallSchema.index({ listed: 1, closesOn: 1 });

export const PublicCallModel = appModel<PublicCall>("PublicCall", PublicCallSchema, "publiccalls");
