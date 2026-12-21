import mongoose, { Schema, type Model } from 'mongoose'

// El logo de cada comercio de /descuentos-con-tarjeta-uruguay, ya COPIADO a fotos.cambio-uruguay.com
// (Instagram, sitio oficial o Tengui, en ese orden). Lo escribe el job del backend
// `currency-bankos-logos` (classes/models/BankosBrandLogo.ts es el espejo, en esta MISMA base).
// El app lee sólo `status: "ok"`.
export interface BankosBrandLogoDoc {
  brandId: string
  name: string
  status: 'ok' | 'none' | 'error'
  url: string | null
  source: 'instagram' | 'website' | 'tengui' | null
  sourceUrl: string | null
  inputs: string
  instagramSkipped: boolean
  /** Con qué versión de la búsqueda se miró (`LOGO_METHOD` del backend). */
  method?: number
  /** Falta buscarla en Instagram (la búsqueda es lenta y sigue en la próxima corrida). */
  pendingSearch?: boolean
  failures: number
  checkedAt: Date
}

const BankosBrandLogoSchema = new Schema<BankosBrandLogoDoc>(
  {
    brandId: { type: String, required: true },
    name: { type: String, required: true },
    status: { type: String, required: true },
    url: { type: String, default: null },
    source: { type: String, default: null },
    sourceUrl: { type: String, default: null },
    inputs: { type: String, default: '' },
    instagramSkipped: { type: Boolean, default: false },
    method: { type: Number, default: 1 },
    pendingSearch: { type: Boolean, default: false },
    failures: { type: Number, default: 0 },
    checkedAt: { type: Date, required: true },
  },
  { timestamps: true }
)

BankosBrandLogoSchema.index({ brandId: 1 }, { unique: true })
BankosBrandLogoSchema.index({ status: 1 })

export const BankosBrandLogoModel: Model<BankosBrandLogoDoc> =
  (mongoose.models.BankosBrandLogo as Model<BankosBrandLogoDoc>) ||
  mongoose.model<BankosBrandLogoDoc>('BankosBrandLogo', BankosBrandLogoSchema, 'bankosbrandlogos')
