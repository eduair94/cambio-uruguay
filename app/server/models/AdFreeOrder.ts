import mongoose, { Schema, type Model } from 'mongoose'
import type { AdFreeCurrency, AdFreeProvider } from '../../utils/adFree'

/**
 * One click on «Aportar»: what the person asked to pay, before any provider said anything. Its
 * `_id` travels to the provider as `external_reference` (Mercado Pago) / `custom_id` (PayPal), and
 * every payment read back is checked against it (`checkAgainstOrder`). It never grants anything by
 * itself: that is `AdFreeDonation`'s job, one per real payment.
 */
export interface AdFreeOrderDoc {
  _id: string
  /** null while a guest order waits to be claimed (docs/app/SIN_PUBLICIDAD.md, «Pago sin cuenta»). */
  uid: string | null
  /** SHA-256 of a guest order's claim token; the token itself only ever lives in the buyer's tab. */
  claimHash: string | null
  /** When a guest order was moved to an account. */
  claimedAt: Date | null
  provider: AdFreeProvider
  amount: number
  currency: AdFreeCurrency
  /** Mercado Pago preference id / PayPal order id, once the provider created it. */
  providerRef: string | null
  /** Last time this order was reconciled against the provider (throttles the fallback check). */
  checkedAt: Date | null
  createdAt: Date
}

const AdFreeOrderSchema = new Schema<AdFreeOrderDoc>(
  {
    _id: { type: String },
    uid: { type: String, default: null, index: true },
    claimHash: { type: String, default: null },
    claimedAt: { type: Date, default: null },
    provider: { type: String, required: true, enum: ['mercadopago', 'paypal'] },
    amount: { type: Number, required: true },
    currency: { type: String, required: true, enum: ['UYU', 'USD'] },
    providerRef: { type: String, default: null, index: true, sparse: true },
    checkedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, _id: false, collection: 'adfreeorders' }
)

export const AdFreeOrderModel: Model<AdFreeOrderDoc> =
  (mongoose.models.AdFreeOrder as Model<AdFreeOrderDoc>) ||
  mongoose.model<AdFreeOrderDoc>('AdFreeOrder', AdFreeOrderSchema)
