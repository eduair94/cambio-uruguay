import mongoose, { Schema, type Model } from 'mongoose'
import type { AdFreeCurrency, AdFreePlan, AdFreeProvider } from '../../utils/adFree'

export type SubscriptionStatus = 'pending' | 'active' | 'paused' | 'cancelled'

/**
 * One monthly subscription, as the provider reported it the last time we asked
 * (server/utils/adFreeSubscriptions.ts). Keyed by the provider's id (`mp:<preapprovalId>` /
 * `pp:<subscriptionId>`). It grants nothing by itself: each charge is an `AdFreeDonation` of one
 * month. It says whether the account is still paying (no expiry notice, the cancel button) and
 * which subscriptions the daily check asks about.
 */
export interface AdFreeSubscriptionDoc {
  _id: string
  orderId: string
  uid: string
  provider: AdFreeProvider
  plan: AdFreePlan
  /** A «socio fundador» subscription (utils/adFree.ts AD_FREE_FOUNDER). */
  founder: boolean
  amount: number
  currency: AdFreeCurrency
  status: SubscriptionStatus
  /** The next charge the provider announced, if it did. */
  nextChargeAt: Date | null
  /** When the person (or the provider) cancelled it. */
  cancelledAt: Date | null
  checkedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

const AdFreeSubscriptionSchema = new Schema<AdFreeSubscriptionDoc>(
  {
    _id: { type: String },
    orderId: { type: String, required: true, index: true },
    uid: { type: String, required: true, index: true },
    provider: { type: String, required: true, enum: ['mercadopago', 'paypal'] },
    plan: { type: String, required: true, enum: ['lector', 'completo', 'empresa'] },
    founder: { type: Boolean, default: false },
    amount: { type: Number, required: true },
    currency: { type: String, required: true, enum: ['UYU', 'USD'] },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'active', 'paused', 'cancelled'],
      index: true,
    },
    nextChargeAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    checkedAt: { type: Date, default: null },
  },
  { timestamps: true, _id: false, collection: 'adfreesubscriptions' }
)

export const AdFreeSubscriptionModel: Model<AdFreeSubscriptionDoc> =
  (mongoose.models.AdFreeSubscription as Model<AdFreeSubscriptionDoc>) ||
  mongoose.model<AdFreeSubscriptionDoc>('AdFreeSubscription', AdFreeSubscriptionSchema)
