// Mirror of app/server/models/IneRentSnapshot.ts, bound to the APP's Mongo (classes/appdb.ts) — NOT
// the backend's. `sync_ine_rents.ts` upserts the single document; /alquiler/montevideo/<barrio>
// reads it.
import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { IneRentSnapshot } from "../inerents/types";

const IneRentSnapshotSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    period: { type: String, required: true },
    previousPeriod: { type: String, required: true },
    readAt: { type: String, required: true },
    montevideo: { type: Schema.Types.Mixed, required: true },
    barrios: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

export const IneRentSnapshotModel = appModel<IneRentSnapshot>("IneRentSnapshot", IneRentSnapshotSchema, "inerentsnapshots");
