// Reads `inerentsnapshots` — the single document the backend job `currency-ine-rents` upserts
// (classes/models/IneRentSnapshot.ts is the writer, on the SAME app database). The app never writes
// here; the shape lives in `utils/ineBarrioRents.ts`.
import mongoose, { Schema, type Model } from 'mongoose'
import type { IneRentSnapshot } from '../../utils/ineBarrioRents'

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
)

export const IneRentSnapshotModel: Model<IneRentSnapshot> =
  (mongoose.models.IneRentSnapshot as Model<IneRentSnapshot>) ||
  mongoose.model<IneRentSnapshot>('IneRentSnapshot', IneRentSnapshotSchema, 'inerentsnapshots')
