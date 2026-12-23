import mongoose, { Schema } from 'mongoose'

// Private: one document per advert whose seller wrote a phone in it, saved by the backend readers
// before they clean the public text (classes/advertcontacts/store.ts). Read by the lead
// desks (lists, downloads, WhatsApp popup and daily email), censored unless paid, and by the button
// of each advert (/api/advert-contact), one number per click. Never sent with a page or a list of adverts. See docs/app/PRODUCT_LEADS.md.
export interface AdvertContactDocument {
  advertId: string
  source: 'facebook' | 'mercadolibre'
  url: string
  phone: string
  phones: string[]
  observedAt: string
  vertical?: string
  listing?: {
    title: string | null
    category: string
    categoryLabel: string
    price: number | null
    currency: 'UYU' | 'USD' | null
    condition: 'new' | 'used' | null
    sellerType: 'business' | 'private' | null
    department: string | null
    location: string | null
    lastSeen: string | null
    propertyKey?: string
  }
}

export const AdvertContactModel =
  (mongoose.models.AdvertContact as mongoose.Model<AdvertContactDocument>) ||
  mongoose.model<AdvertContactDocument>(
    'AdvertContact',
    new Schema({ advertId: String }, { autoCreate: false, autoIndex: false, strict: false }),
    'advertcontacts'
  )
