import mongoose, { Schema } from 'mongoose'

// Private: one phone per InfoCasas advert, written by the backend job (sync_property_contacts.ts).
// Read ONLY by /api/property-leads (list and CSV), which rebuilds and censors the answer.
export interface PropertyContactDocument {
  listingId: string
  propertyKey: string | null
  operation: 'rent' | 'sale'
  url: string
  agency: string | null
  sellerType: string | null
  phone: string
  origin: 'ui_whatsapp' | 'ui_call' | 'page_json'
  observedAt: string
  updatedAt?: string
  propertyLastSeen: string | null
}

export const PropertyContactModel =
  (mongoose.models.PropertyContact as mongoose.Model<PropertyContactDocument>) ||
  mongoose.model<PropertyContactDocument>(
    'PropertyContact',
    new Schema({ listingId: String }, { autoCreate: false, autoIndex: false, strict: false }),
    'propertycontacts'
  )
