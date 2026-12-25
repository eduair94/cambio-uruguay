import mongoose, { Schema, type Model } from 'mongoose'
import type { ClosedCounts, ClosedPublicListing } from '../../utils/closedListings'

// Los avisos que dejaron de ofrecerse y sus conteos: los escribe `sync_closed_listings.ts` con el
// driver (classes/closedlistings/store.ts), que también crea los índices. El app sólo lee, así que el
// esquema no lista los campos: lo que sale a la página lo decide `CLOSED_ROW_PROJECTION`.
const loose = () => new Schema({}, { strict: false, autoCreate: false, autoIndex: false })

export const ClosedListingModel: Model<ClosedPublicListing> =
  (mongoose.models.ClosedListing as Model<ClosedPublicListing>) ||
  mongoose.model<ClosedPublicListing>(
    'ClosedListing',
    loose() as unknown as Schema<ClosedPublicListing>,
    'closedlistings'
  )

export interface ClosedMetaDoc {
  key: string
  generatedAt: string
  counts: ClosedCounts
}
export const ClosedListingMetaModel: Model<ClosedMetaDoc> =
  (mongoose.models.ClosedListingMeta as Model<ClosedMetaDoc>) ||
  mongoose.model<ClosedMetaDoc>(
    'ClosedListingMeta',
    loose() as unknown as Schema<ClosedMetaDoc>,
    'closedlistingmetas'
  )
