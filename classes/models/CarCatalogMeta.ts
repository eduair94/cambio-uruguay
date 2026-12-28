import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { EvCompareMeta } from "../autos/evCompare";
import type { PublicCarCatalogMeta, PublicCarNewCatalogMeta } from "../autos/publicTypes";

export interface CarCatalogMetaDocument {
  key: "uy-cars" | "uy-cars-new" | "uy-ev-compare";
  generatedAt: string;
  meta: PublicCarCatalogMeta | PublicCarNewCatalogMeta | EvCompareMeta;
}

const CarCatalogMetaSchema = new Schema(
  {
    key: { type: String, required: true },
    generatedAt: { type: String, required: true },
    meta: { type: Schema.Types.Mixed, required: true },
  },
  { autoCreate: false, autoIndex: false }
);
CarCatalogMetaSchema.index({ key: 1 }, { unique: true });

export const CarCatalogMetaModel = appModel<CarCatalogMetaDocument>("CarCatalogMeta", CarCatalogMetaSchema, "carcatalogmetas");
