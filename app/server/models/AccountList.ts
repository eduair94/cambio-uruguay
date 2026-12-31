// The adverts a reader saved, one document for each list (docs/app/LISTAS_EN_LA_CUENTA.md).
import mongoose, { Schema, type Model } from 'mongoose'
import type { AccountListEntry } from '../../utils/accountLists'

export interface AccountListDoc {
  uid: string
  list: string
  /** Without `item`, the advert was taken out. */
  entries: AccountListEntry[]
  /** Grows with each change: two devices that write at once do not lose one of the two. */
  rev: number
}

const AccountListSchema = new Schema(
  {
    uid: { type: String, required: true },
    list: { type: String, required: true },
    entries: { type: [Schema.Types.Mixed], default: [] },
    rev: { type: Number, default: 0 },
  },
  { timestamps: true }
)
AccountListSchema.index({ uid: 1, list: 1 }, { unique: true })

export const AccountListModel: Model<AccountListDoc> =
  (mongoose.models.AccountList as Model<AccountListDoc>) ||
  mongoose.model<AccountListDoc>('AccountList', AccountListSchema, 'accountlists')
