import mongoose, { Schema, type Model } from 'mongoose'
import type { MarketingLang, MarketingSource, MarketingStatus } from '../../utils/marketingConsent'

/**
 * One address's permission to receive promotional email (utils/marketingConsent.ts). One document
 * per address: the latest decision wins, and the proof of the one in force travels with it (the
 * exact text agreed to, its version, where and when). `pending` waits for the newsletter's double
 * opt-in: the box was ticked on a form anyone can type an address into.
 *
 * Brevo (server/utils/brevo.ts) only ever receives `granted` addresses and loses them on
 * withdrawal; `brevoState` is what was last confirmed there.
 */
export interface MarketingConsentDoc {
  email: string
  uid: string | null
  status: MarketingStatus
  textVersion: string
  text: string
  lang: MarketingLang
  source: MarketingSource
  path: string | null
  requestedAt: Date
  grantedAt: Date | null
  withdrawnAt: Date | null
  /** `account`, `email-link`, `brevo`: how the permission ended. */
  withdrawnVia: string | null
  /** Stable: the one-click way out of every promotional email. */
  unsubToken: string
  brevoState: 'in' | 'out' | null
  brevoSyncedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

const MarketingConsentSchema = new Schema<MarketingConsentDoc>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    uid: { type: String, default: null, index: true, sparse: true },
    status: { type: String, required: true, enum: ['pending', 'granted', 'withdrawn'] },
    textVersion: { type: String, required: true },
    text: { type: String, required: true },
    lang: { type: String, default: 'es' },
    source: { type: String, required: true },
    path: { type: String, default: null },
    requestedAt: { type: Date, required: true },
    grantedAt: { type: Date, default: null },
    withdrawnAt: { type: Date, default: null },
    withdrawnVia: { type: String, default: null },
    unsubToken: { type: String, required: true, unique: true },
    brevoState: { type: String, default: null },
    brevoSyncedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'marketingconsents' }
)
// The sync's queue: what changed since Brevo last heard.
MarketingConsentSchema.index({ status: 1, brevoState: 1 })

export const MarketingConsentModel: Model<MarketingConsentDoc> =
  (mongoose.models.MarketingConsent as Model<MarketingConsentDoc>) ||
  mongoose.model<MarketingConsentDoc>('MarketingConsent', MarketingConsentSchema)
