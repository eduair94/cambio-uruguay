// Per-user Bankos card selection for /descuentos-con-tarjeta-uruguay. Written only when the user is
// logged in; anonymous selections live in localStorage on the client. One doc per uid.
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
  },
  { timestamps: true }
)

export const BankosUserCardsModel: Model<BankosUserCardsDoc> =
  (mongoose.models.BankosUserCards as Model<BankosUserCardsDoc>) ||
  mongoose.model<BankosUserCardsDoc>('BankosUserCards', BankosUserCardsSchema, 'bankosusercards')
