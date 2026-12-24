// `agencydirectorysnapshots`: the last agency directory this app built, one document per shape
// version. Written and read only by server/utils/agencies.ts, so a restarted process answers from
// it instead of scanning every rental and sale while the first visitor waits.
import mongoose, { Schema, type Model } from 'mongoose'
import type { AgencySummary } from '../../utils/agencies'

export interface AgencyDirectorySnapshotDoc {
  key: string
  builtAt: Date
  rows: AgencySummary[]
}

const AgencyDirectorySnapshotSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    builtAt: { type: Date, required: true },
    rows: { type: [Schema.Types.Mixed], default: [] },
  },
  { versionKey: false }
)

export const AgencyDirectorySnapshotModel: Model<AgencyDirectorySnapshotDoc> =
  (mongoose.models.AgencyDirectorySnapshot as Model<AgencyDirectorySnapshotDoc>) ||
  mongoose.model<AgencyDirectorySnapshotDoc>(
    'AgencyDirectorySnapshot',
    AgencyDirectorySnapshotSchema,
    'agencydirectorysnapshots'
  )
