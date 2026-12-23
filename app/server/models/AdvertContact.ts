import mongoose, { Schema } from 'mongoose'

// Private: one document per advert whose seller wrote a phone in it, saved by the backend readers
// before they clean the public text (classes/advertcontacts/store.ts). Read only by the products
// lead desk (/api/product-leads, its downloads, its WhatsApp popup and its daily email), censored
// unless paid. Never sent with a page or a list of adverts. See docs/app/PRODUCT_LEADS.md.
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
  }
}

export const AdvertContactModel =
  (mongoose.models.AdvertContact as mongoose.Model<AdvertContactDocument>) ||
  mongoose.model<AdvertContactDocument>(
    'AdvertContact',
    new Schema({ advertId: String }, { autoCreate: false, autoIndex: false, strict: false }),
    'advertcontacts'
  )
