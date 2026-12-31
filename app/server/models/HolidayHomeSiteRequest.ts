import mongoose, { Schema } from 'mongoose'
import type { HolidayHomeSiteRequest } from '../../utils/holidayHomeSite'

/** Someone who wants a website for the home they rent. Private: it has a name and a contact. */
export interface HolidayHomeSiteRequestDoc extends HolidayHomeSiteRequest {
  _id: mongoose.Types.ObjectId
  notified: boolean
  createdAt: Date
}

const schema = new Schema<HolidayHomeSiteRequestDoc>(
  {
    name: { type: String, required: true },
    contact: { type: String, required: true },
    place: { type: String, required: true },
    link: { type: String, default: '' },
    notified: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'holidayhomesiterequests' }
)
schema.index({ contact: 1, createdAt: -1 })

export const HolidayHomeSiteRequestModel =
  (mongoose.models.HolidayHomeSiteRequest as mongoose.Model<HolidayHomeSiteRequestDoc>) ||
  mongoose.model<HolidayHomeSiteRequestDoc>('HolidayHomeSiteRequest', schema)
