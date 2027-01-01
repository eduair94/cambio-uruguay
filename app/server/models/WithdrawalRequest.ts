import mongoose, { Schema } from 'mongoose'
import type { WithdrawalRequest } from '../../utils/withdrawal'

/**
 * One use of the «Botón de arrepentimiento» (utils/withdrawal.ts). Private: it has the buyer's
 * address. It is written before any email goes out, and server/utils/withdrawalDelivery.ts keeps
 * trying the ones that did not leave.
 */
export interface WithdrawalRequestDoc extends WithdrawalRequest {
  _id: mongoose.Types.ObjectId
  /** `BA-20261231-7K3F9Q`: what the buyer quotes. Random, so it says nothing about other requests. */
  reference: string
  locale: string
  /** When the buyer's receipt went out. */
  copySentAt: Date | null
  /** When the owner's notice went out. */
  noticeSentAt: Date | null
  tries: number
  /** When to try again what did not go out. `null`: nothing left to send. */
  nextTryAt: Date | null
  createdAt: Date
  updatedAt: Date
}

const schema = new Schema<WithdrawalRequestDoc>(
  {
    reference: { type: String, required: true, unique: true },
    email: { type: String, required: true, select: false },
    payment: { type: String, default: '' },
    comment: { type: String, default: '' },
    locale: { type: String, default: 'es' },
    copySentAt: { type: Date, default: null },
    noticeSentAt: { type: Date, default: null },
    tries: { type: Number, default: 0 },
    nextTryAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'withdrawalrequests' }
)
schema.index({ nextTryAt: 1 })

export const WithdrawalRequestModel =
  (mongoose.models.WithdrawalRequest as mongoose.Model<WithdrawalRequestDoc>) ||
  mongoose.model<WithdrawalRequestDoc>('WithdrawalRequest', schema)

/** How many receipts went out in a day, to one address (as a hash) and to everybody. */
export interface WithdrawalCopyQuotaDoc {
  /** `2026-12-31:all`, or the day and the hash of the address. */
  _id: string
  attempts: number
  expiresAt: Date
}

const quotaSchema = new Schema<WithdrawalCopyQuotaDoc>(
  {
    _id: { type: String },
    attempts: { type: Number, required: true },
    expiresAt: { type: Date, required: true },
  },
  { _id: false, collection: 'withdrawalcopyquotas' }
)
quotaSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const WithdrawalCopyQuotaModel =
  (mongoose.models.WithdrawalCopyQuota as mongoose.Model<WithdrawalCopyQuotaDoc>) ||
  mongoose.model<WithdrawalCopyQuotaDoc>('WithdrawalCopyQuota', quotaSchema)
