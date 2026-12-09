import mongoose, { Schema, type Model } from 'mongoose'

/**
 * An API key this app moved to the `business` plan because its owner reached the Empresa tier of
 * the ad-free donation (utils/adFree.ts AD_FREE_EMPRESA_MIN). Only keys listed here go back to
 * `free` when the tier ends, so a key the site owner set to `business` by hand is never touched.
 * Keyed by the backend's key id. See server/utils/apiKeyPlanSync.ts.
 */
export interface ApiKeyPlanGrantDoc {
  _id: string
  uid: string
  grantedAt: Date
}

const ApiKeyPlanGrantSchema = new Schema<ApiKeyPlanGrantDoc>(
  {
    _id: { type: String },
    uid: { type: String, required: true, index: true },
    grantedAt: { type: Date, required: true },
  },
  { _id: false, collection: 'apikeyplangrants', versionKey: false }
)

export const ApiKeyPlanGrantModel: Model<ApiKeyPlanGrantDoc> =
  (mongoose.models.ApiKeyPlanGrant as Model<ApiKeyPlanGrantDoc>) ||
  mongoose.model<ApiKeyPlanGrantDoc>('ApiKeyPlanGrant', ApiKeyPlanGrantSchema)
