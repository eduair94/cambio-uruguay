import mongoose, { Schema } from 'mongoose'
import type { PublicCarResaleSnapshot } from '../../utils/carsPublic'

interface CarResaleSnapshotDocument {
  key: 'used'
  generatedAt: string
  snapshot: PublicCarResaleSnapshot
}

const CarResaleSnapshotSchema = new Schema<CarResaleSnapshotDocument>(
  {
    key: { type: String, required: true },
    generatedAt: { type: String, required: true },
    snapshot: { type: Schema.Types.Mixed, required: true },
  },
  { autoCreate: false, autoIndex: false }
)

export const CarResaleSnapshotModel =
  (mongoose.models.CarResaleSnapshot as mongoose.Model<CarResaleSnapshotDocument>) ||
  mongoose.model<CarResaleSnapshotDocument>(
    'CarResaleSnapshot',
    CarResaleSnapshotSchema,
    'carresalesnapshots'
  )
