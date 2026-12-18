import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { ComputerPhotoRead } from "../computadoras/types";

// PRIVADA, sólo del backend: lo que un modelo de visión leyó en las fotos de cada aviso de Facebook
// del directorio de computadoras (sync_computadoras_photos.ts). `findings[].read` es el renglón tal
// cual está en una foto que sacó una persona: nunca se publica. El directorio publica las piezas
// que el lector propio reconoce en esas lecturas (classes/computadoras/photos/evidence.ts).
const FindingSchema = new Schema(
  {
    field: { type: String, required: true },
    photo: { type: Number, required: true },
    kind: { type: String, required: true },
    read: { type: String, required: true },
    value: { type: String, required: true },
  },
  { _id: false }
);

const ComputerPhotoSpecSchema = new Schema(
  {
    slug: { type: String, required: true },
    version: { type: Number, default: 0 },
    readAt: { type: String, default: null },
    found: { type: Boolean, default: false },
    photoSig: { type: String, default: "" },
    sent: { type: [String], default: [] },
    kinds: { type: [String], default: [] },
    findings: { type: [FindingSchema], default: [] },
    modelId: { type: String, default: null },
    failures: { type: Number, default: 0 },
    nextTryAt: { type: String, default: null },
    failedAt: { type: String, default: null },
    lastError: { type: String, default: null },
    // `spend.<AAAA-MM>`: lo que costó mirar este aviso cada mes. El tope mensual se suma de acá.
    spend: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: false, minimize: false }
);
ComputerPhotoSpecSchema.index({ slug: 1 }, { unique: true });

export const ComputerPhotoSpecModel = appModel<ComputerPhotoRead>("ComputerPhotoSpec", ComputerPhotoSpecSchema, "computerphotospecs");
