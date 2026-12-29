import mongoose, { Schema, type Model } from 'mongoose'
import type { ApoyoArm, ApoyoOrigin } from '../../utils/apoyo'
import type { AdFreeCurrency, AdFreePeriod, AdFreePlan, AdFreeProvider } from '../../utils/adFree'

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
  /** `month`: a subscription (only with an account); `once` (or missing): a one-off payment. */
  period: AdFreePeriod
  /** The plan a subscription pays for, from AD_FREE_MONTHLY_PRICE; null for a one-off payment. */
  plan: AdFreePlan | null
  /** Analytics only. The choice on the one-off form never grants access. */
  oneTimeChoice?: AdFreePlan | 'otro' | null
  /** Mercado Pago preference id / PayPal order id, once the provider created it. For a
   * subscription: the Mercado Pago plan made for this order / the PayPal subscription id. */
  providerRef: string | null
  /** Last time this order was reconciled against the provider (throttles the fallback check). */
  checkedAt: Date | null
  /** The buyer ticked «avisame si el pago no se completa» (only with an account: a guest order has
   * no address until the provider reports one). */
  remindIfUnpaid: boolean
  /** «Socio fundador» (utils/adFree.ts AD_FREE_FOUNDER, or AD_FREE_FOUNDER_ONCE when paid once): its
   * first approved payment takes one of the spots. */
  founder: boolean
  /** `card`: paid with the form on the page; `hosted` (or missing): on the provider's page. */
  method: 'hosted' | 'card'
  /** Charges tried with the form, and until when one of them holds the order (adFreeCard.ts). */
  cardAttempts: number
  cardLockedUntil: Date | null
  /** Measurement only (utils/apoyo.ts): the arm the reader saw and where they came from. */
  arm: ApoyoArm | null
  origin: ApoyoOrigin | null
  /** When the one «your payment did not finish» email was claimed (server/tasks/adfree/reminders.ts). */
  unpaidRemindedAt: Date | null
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
    period: { type: String, default: 'once', enum: ['once', 'month'] },
    plan: { type: String, default: null, enum: ['lector', 'completo', 'empresa', null] },
    oneTimeChoice: { type: String, enum: ['lector', 'completo', 'empresa', 'otro', null] },
    providerRef: { type: String, default: null, index: true, sparse: true },
    checkedAt: { type: Date, default: null },
    remindIfUnpaid: { type: Boolean, default: false },
    founder: {
      type: Boolean,
      default: false,
      index: { partialFilterExpression: { founder: true } },
    },
    method: { type: String, default: 'hosted', enum: ['hosted', 'card'] },
    cardAttempts: { type: Number, default: 0 },
    cardLockedUntil: { type: Date, default: null },
    arm: { type: String, default: null, enum: ['a', 'b', null] },
    origin: { type: String, default: null, enum: ['bloqueador', null] },
    unpaidRemindedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, _id: false, collection: 'adfreeorders' }
)

export const AdFreeOrderModel: Model<AdFreeOrderDoc> =
  (mongoose.models.AdFreeOrder as Model<AdFreeOrderDoc>) ||
  mongoose.model<AdFreeOrderDoc>('AdFreeOrder', AdFreeOrderSchema)
