import mongoose, { Schema, type Model } from 'mongoose'
import { SITE_REVIEW_SHOT_DAYS } from '../../utils/siteReview'
import type { ShotMime } from '../utils/reviewShots'

/**
 * The screenshots of /opinion-detallada (`sitereviewshots`), one document per picture, already
 * validated by their bytes and stripped of metadata (server/utils/reviewShots.ts). Only the owner
 * sees them (/api/site-review/shot/:id, requireAdmin), and Mongo deletes them on its own after
 * SITE_REVIEW_SHOT_DAYS: the page promises it.
 */
export interface SiteReviewShotDoc {
  _id: mongoose.Types.ObjectId
  reviewId: mongoose.Types.ObjectId
  mime: ShotMime
  bytes: number
  data: Buffer
  createdAt: Date
}

const schema = new Schema<SiteReviewShotDoc>(
  {
    reviewId: { type: Schema.Types.ObjectId, required: true, index: true },
    mime: { type: String, required: true },
    bytes: { type: Number, required: true },
    data: { type: Buffer, required: true },
    createdAt: {
      type: Date,
      default: () => new Date(),
      expires: SITE_REVIEW_SHOT_DAYS * 24 * 60 * 60,
    },
  },
  { collection: 'sitereviewshots', versionKey: false }
)

export const SiteReviewShotModel: Model<SiteReviewShotDoc> =
  (mongoose.models.SiteReviewShot as Model<SiteReviewShotDoc>) ||
  mongoose.model<SiteReviewShotDoc>('SiteReviewShot', schema)
