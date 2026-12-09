import mongoose, { Schema } from 'mongoose'

// Private: one phone per advert (InfoCasas, and Mercado Libre through the owner's session), written
// by the backend jobs (sync_property_contacts.ts, sync_ml_contacts.ts --vertical=properties). Read by
// the lead desk (/api/property-leads and its CSV, censored unless paid) and, ONE property per click,
// by /api/property-contact/<operation>/<key> (server/utils/propertyContacts.ts rebuilds the answer).
// Never sent with a page or a list.
export interface PropertyContactDocument {
  listingId: string
  propertyKey: string | null
  operation: 'rent' | 'sale'
  url: string
  agency: string | null
  sellerType: string | null
  phone: string
  origin: 'ui_whatsapp' | 'ui_call' | 'page_json' | 'ml_session'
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
