import mongoose, { Schema } from 'mongoose'
import type { CAR_BRANCH_RULES } from '../../utils/carBranchRules'

// Private: one phone record per published car advert (sync_autos.ts / sync_ml_contacts.ts).
// Read ONLY by /api/cars/contact/[key] and /api/car-leads (list and CSV).
export interface CarContactDocument {
  key: string
  source: string
  sellerType: string | null
  origin: string
  phones: Array<{ value: string; mobile: boolean }>
  sourceUrl: string
  observedAt: string
  updatedAt?: string
  dealer: string | null
  accountTwins?: number | null
  branchId?: keyof typeof CAR_BRANCH_RULES
  branchEvidence?: 'catalog_link' | 'address'
  branchAds?: number
}

export const CarContactModel =
  (mongoose.models.CarContact as mongoose.Model<CarContactDocument>) ||
  mongoose.model<CarContactDocument>(
    'CarContact',
    new Schema({ key: String }, { autoCreate: false, autoIndex: false, strict: false }),
    'carcontacts'
  )
