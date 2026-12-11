import mongoose, { Schema, type Model } from 'mongoose'

/**
 * Objects made once at a provider and reused: PayPal's catalog product (`pp:product`) and one
 * billing plan per monthly price (`pp:plan:USD:4.00`). Created on the first monthly checkout of
 * each price (server/utils/paypal.ts), so nothing has to be set up by hand.
 */
export interface AdFreeProviderPlanDoc {
  _id: string
  providerId: string
  createdAt: Date
}

const AdFreeProviderPlanSchema = new Schema<AdFreeProviderPlanDoc>(
  {
    _id: { type: String },
    providerId: { type: String, required: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    _id: false,
    collection: 'adfreeproviderplans',
  }
)

export const AdFreeProviderPlanModel: Model<AdFreeProviderPlanDoc> =
  (mongoose.models.AdFreeProviderPlan as Model<AdFreeProviderPlanDoc>) ||
  mongoose.model<AdFreeProviderPlanDoc>('AdFreeProviderPlan', AdFreeProviderPlanSchema)
