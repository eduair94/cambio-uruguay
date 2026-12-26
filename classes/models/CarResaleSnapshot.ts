import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { PublicCarResaleSnapshot } from "../autos/publicTypes";

// Public: what each model keeps of its price and how fast it goes (/mejores-autos-para-revender-uruguay). One document,
// key "used", rewritten by every currency-autos run next to the market report.
export interface CarResaleSnapshotDocument {
  key: "used";
  generatedAt: string;
  snapshot: PublicCarResaleSnapshot;
}

const CarResaleSnapshotSchema = new Schema(
  {
    key: { type: String, required: true },
    generatedAt: { type: String, required: true },
    snapshot: { type: Schema.Types.Mixed, required: true },
  },
  { autoCreate: false, autoIndex: false }
);
CarResaleSnapshotSchema.index({ key: 1 }, { unique: true });

export const CarResaleSnapshotModel = appModel<CarResaleSnapshotDocument>(
  "CarResaleSnapshot", CarResaleSnapshotSchema, "carresalesnapshots"
);
