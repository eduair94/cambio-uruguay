import mongoose, { Schema } from 'mongoose'
import type { SiteReviewRecord } from '../../utils/siteReview'

/**
 * One detailed review of the site (/opinion-detallada, utils/siteReview.ts). No IP is stored. The
 * e-mail is there only when the person left it, the user agent only when the review is about
 * something that broke, and the screenshots live apart (`sitereviewshots`, deleted after 180 days)
 * so listing reviews never drags their bytes.
 */
export interface SiteReviewDoc extends SiteReviewRecord {
  _id: mongoose.Types.ObjectId
  shotIds: mongoose.Types.ObjectId[]
  /** Screenshots the person sent that were not kept: the site's daily budget was spent. */
  shotsDropped: number
  userAgent: string | null
  emailed: boolean
  createdAt: Date
  updatedAt: Date
}

const schema = new Schema<SiteReviewDoc>(
  {
    source: { type: String, required: true },
    surveyVersion: { type: String, required: true },
    section: { type: String, default: null },
    page: { type: String, default: null },
    device: { type: String, default: null },
    browser: { type: String, default: null },
    answers: { type: Schema.Types.Mixed, default: {} },
    texts: { type: Schema.Types.Mixed, default: {} },
    email: { type: String, default: null, select: false },
    contactOk: { type: Boolean, default: false },
    technical: { type: Boolean, default: false },
    shotIds: { type: [Schema.Types.ObjectId], default: [] },
    shotsDropped: { type: Number, default: 0 },
    userAgent: { type: String, default: null },
    emailed: { type: Boolean, default: false },
  },
  { timestamps: true, minimize: false, collection: 'sitereviews' }
)
schema.index({ createdAt: -1 })

export const SiteReviewModel =
  (mongoose.models.SiteReview as mongoose.Model<SiteReviewDoc>) ||
  mongoose.model<SiteReviewDoc>('SiteReview', schema)
