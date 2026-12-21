// Per-user Bankos card selection for /descuentos-con-tarjeta-uruguay. Written when the user is
// logged in; anonymous selections live in localStorage on the client. One doc per uid.
//
// Since 2026-12-21 a visitor without an account can also get the email alerts: the doc then has
// `uid = email:<hash>` (server/utils/guestAlerts.ts `guestUid`, the scheme the guest rate alerts
// use), the address in `guestEmail`, and a double opt-in: the request stores `pending*` and a
// `confirmToken`, and only the link in the email copies them to `cards`/`alertDepartments` and
// turns `notifyEmail` on (server/api/bankos-alerts/subscribe.post.ts and confirm.ts).
import mongoose, { Schema, type Model } from 'mongoose'

export interface BankosUserCardsDoc {
  uid: string
  cards: string[]
  /** Producto elegido por tarjeta (`{ scotiabank_credit: 'platinum' }`); se sanea al leer. */
  products?: Record<string, string>
  /**
   * Legacy opt-in (push only), from before the two channels existed. Kept in step with
   * `notifyPush` so an old client reading it still sees the truth.
   */
  notify: boolean
  /** "New discount" alerts by email, to the account's verified Firebase address. */
  notifyEmail: boolean
  /** "New discount" alerts as a push to the account's registered devices. */
  notifyPush: boolean
  /** One-click email unsubscribe (64 hex). Created the first time email is turned on. */
  unsubscribeToken?: string
  /**
   * Departments the alerts are limited to (canonical names, utils/alertDepartments.ts). Missing or
   * empty = all of Uruguay, which is what every account had before the field existed.
   */
  alertDepartments?: string[]
  /** Guest subscriber only: the address the alerts go to (never sent to the client). */
  guestEmail?: string
  /** Guest double opt-in: the token of the last confirmation email (48 hex). */
  confirmToken?: string
  confirmSentAt?: Date
  /** When the guest first confirmed. */
  confirmedAt?: Date
  /** What the last request asked for; applied only by the confirmation link. */
  pendingCards?: string[]
  pendingDepartments?: string[]
  /** The confirmation link stops working after this. */
  pendingExpiresAt?: Date
  /** Only on a guest doc that was never confirmed: the TTL index deletes it (48 h). */
  expireAt?: Date
}

const BankosUserCardsSchema = new Schema(
  {
    uid: { type: String, required: true, unique: true, index: true },
    cards: { type: [String], default: [] },
    products: { type: Schema.Types.Mixed, default: undefined },
    notify: { type: Boolean, default: false },
    notifyEmail: { type: Boolean, default: false },
    notifyPush: { type: Boolean, default: false },
    // No default: a sparse unique index skips a MISSING field but indexes `null`, so a `null`
    // default would make the second document without a token a duplicate key. Never set to null.
    unsubscribeToken: { type: String, index: { unique: true, sparse: true } },
    alertDepartments: { type: [String], default: undefined },
    guestEmail: { type: String, select: false, lowercase: true, trim: true },
    confirmToken: { type: String, select: false },
    confirmSentAt: { type: Date, default: undefined },
    confirmedAt: { type: Date, default: undefined },
    pendingCards: { type: [String], default: undefined },
    pendingDepartments: { type: [String], default: undefined },
    pendingExpiresAt: { type: Date, default: undefined },
    expireAt: { type: Date, default: undefined },
  },
  { timestamps: true }
)
BankosUserCardsSchema.index(
  { confirmToken: 1 },
  { unique: true, partialFilterExpression: { confirmToken: { $type: 'string' } } }
)
// An unconfirmed guest request disappears on its own; a confirmed doc never carries `expireAt`.
BankosUserCardsSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 })

export const BankosUserCardsModel: Model<BankosUserCardsDoc> =
  (mongoose.models.BankosUserCards as Model<BankosUserCardsDoc>) ||
  mongoose.model<BankosUserCardsDoc>('BankosUserCards', BankosUserCardsSchema, 'bankosusercards')
