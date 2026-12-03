import mongoose, { Schema } from 'mongoose'

/** Campañas de retiro y service por modelo, que escribe currency-autos-care. Sólo se lee. */
export const CarCareModel =
  (mongoose.models.CarCare as mongoose.Model<{ marketSlug: string }>) ||
  mongoose.model<{ marketSlug: string }>(
    'CarCare',
    new Schema({ marketSlug: String }, { autoCreate: false, autoIndex: false, strict: false }),
    'carcares'
  )
