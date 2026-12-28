import mongoose, { Schema, type Model } from 'mongoose'

/** The filterable facts the alert index has already seen on one advert of one saved-search kind. */
export interface RentalAlertMarkDoc {
  _id: string
  marks: string[]
}
const schema = new Schema<RentalAlertMarkDoc>(
  {
    _id: { type: String, required: true },
    marks: { type: [String], required: true },
  },
  { versionKey: false }
)
// Intentionally no TTL, like the event ledger: a returning advert does not announce its facts again.
export const RentalAlertMarkModel: Model<RentalAlertMarkDoc> =
  (mongoose.models.RentalAlertMark as Model<RentalAlertMarkDoc>) ||
  mongoose.model<RentalAlertMarkDoc>('RentalAlertMark', schema, 'rentalalertmarks')
