import mongoose, { Schema, type Model } from 'mongoose'

// Qué es cada comercio de /descuentos-con-tarjeta-uruguay: una línea (`summary`), una descripción
// más larga, etiquetas, y —sólo del sitio PROPIO del comercio— sitio, Instagram, fotos enlazadas con
// atribución y dirección. Lo escribe el job del backend `currency-bankos-brands`
// (classes/models/BankosBrandInfo.ts es el espejo, en esta MISMA base). El app lee sólo
// `status: "ok"`.
export interface BankosBrandInfoDoc {
  brandId: string
  name: string
  status: 'ok' | 'not_found' | 'error'
  summary: string | null
  description: string | null
  tags: string[]
  website: string | null
  instagram: string | null
  images: Array<{ url: string; sourceUrl: string; sourceName: string }>
  address: string | null
  siteDescription: string | null
  sources: Array<{ title: string; url: string }>
  confidence: 'high' | 'medium' | 'low' | null
  model: string
  textVersion?: number
  checkedAt: Date
}

const BankosBrandInfoSchema = new Schema<BankosBrandInfoDoc>(
  {
    brandId: { type: String, required: true },
    name: { type: String, required: true },
    status: { type: String, required: true },
    summary: { type: String, default: null },
    description: { type: String, default: null },
    tags: { type: [String], default: [] },
    website: { type: String, default: null },
    instagram: { type: String, default: null },
    images: { type: Schema.Types.Mixed, default: [] },
    address: { type: String, default: null },
    siteDescription: { type: String, default: null },
    sources: { type: Schema.Types.Mixed, default: [] },
    confidence: { type: String, default: null },
    model: { type: String, default: '' },
    textVersion: { type: Number, default: 1 },
    checkedAt: { type: Date, required: true },
  },
  { timestamps: true }
)

BankosBrandInfoSchema.index({ brandId: 1 }, { unique: true })
BankosBrandInfoSchema.index({ status: 1 })

export const BankosBrandInfoModel: Model<BankosBrandInfoDoc> =
  (mongoose.models.BankosBrandInfo as Model<BankosBrandInfoDoc>) ||
  mongoose.model<BankosBrandInfoDoc>('BankosBrandInfo', BankosBrandInfoSchema, 'bankosbrandinfos')
