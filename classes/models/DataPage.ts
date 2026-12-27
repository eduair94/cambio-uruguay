// One document per «página de datos» of the site, and one per family with the day it was last built.
// Mirror of app/server/models/DataPage.ts, bound to the APP's Mongo (classes/appdb.ts).
import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { DataPageDoc } from "../datapages/types";

const DataPageSchema = new Schema(
  {
    path: { type: String, required: true },
    family: { type: String, required: true },
    keys: { type: Schema.Types.Mixed, required: true },
    live: { type: Boolean, required: true },
    weight: { type: Number, required: true },
    tile: { type: Schema.Types.Mixed, required: true },
    groups: { type: [Schema.Types.Mixed], default: [] },
    page: { type: Schema.Types.Mixed, required: true },
    contentHash: { type: String, required: true },
    changedOn: { type: String, required: true },
  },
  { timestamps: true, minimize: false }
);
DataPageSchema.index({ path: 1 }, { unique: true });
DataPageSchema.index({ family: 1, live: 1, weight: -1 });
// Any key of any family: a new family brings its own keys and needs no index of its own.
DataPageSchema.index({ "keys.$**": 1 });

export const DataPageModel = appModel<DataPageDoc>("DataPage", DataPageSchema, "datapages");

export interface DataPageFamilyDoc {
  family: string;
  builtOn: string;
  live: number;
  note: string | null;
}

const DataPageFamilySchema = new Schema(
  {
    family: { type: String, required: true, unique: true },
    builtOn: { type: String, required: true },
    live: { type: Number, required: true },
    note: { type: String, default: null },
  },
  { timestamps: true }
);

export const DataPageFamilyModel = appModel<DataPageFamilyDoc>("DataPageFamily", DataPageFamilySchema, "datapagefamilies");
