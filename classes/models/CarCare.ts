import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { CarCareRecord } from "../autos/care/build";
import type { RecallNotice } from "../autos/care/recalls";

// Public: one row per model with its recall campaigns and what its service costs (classes/autos/care/).
const CarCareSchema = new Schema(
  {
    marketSlug: { type: String, required: true },
    brand: { type: String, required: true },
    model: { type: String, required: true },
    updatedAt: { type: String, required: true },
    service: { type: Schema.Types.Mixed, default: null },
    belt: { type: Schema.Types.Mixed, default: null },
    electric: { type: Schema.Types.Mixed, default: null },
    official: { type: Schema.Types.Mixed, default: null },
    recalls: { type: Schema.Types.Mixed, default: [] },
  },
  { autoCreate: false, autoIndex: false, minimize: false },
);
CarCareSchema.index({ marketSlug: 1 }, { unique: true });
export const CarCareModel = appModel<CarCareRecord>("CarCare", CarCareSchema, "carcares");

// The ministry's notices as they were read: matching them to models runs again on every run.
const CarRecallNoticeSchema = new Schema(
  {
    path: { type: String, required: true },
    title: { type: String, required: true },
    publishedAt: { type: String, default: null },
    product: { type: String, required: true },
    failure: { type: String, default: null },
    defect: { type: String, default: null },
    units: { type: Number, default: null },
    yearFrom: { type: Number, default: null },
    yearTo: { type: Number, default: null },
    readAt: { type: String, required: true },
  },
  { autoCreate: false, autoIndex: false, minimize: false },
);
CarRecallNoticeSchema.index({ path: 1 }, { unique: true });
export const CarRecallNoticeModel = appModel<RecallNotice>("CarRecallNotice", CarRecallNoticeSchema, "carrecallnotices");
