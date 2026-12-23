import mongoose, { Schema, type Model } from 'mongoose'
import type { AppUyDoc } from '../../utils/appsHechasEnUruguay'

// Una ficha por proyecto de /apps-hechas-en-uruguay (colección `hechasenuyapps`). La escriben el
// script `npm run apps_uy_upsert` (contenido validado por classes/apps-uy/validate.ts) y el job
// `currency-apps-uy` (salud y capturas); el app sólo la lee. Espejo de classes/models/AppUy.ts.
const AppUySchema = new Schema<AppUyDoc>(
  {
    slug: { type: String, required: true },
    status: { type: String, required: true, default: 'published' },
    name: { type: String, required: true },
    url: { type: String, default: undefined },
    urlLabel: { type: String, default: undefined },
    docs: { type: String, default: undefined },
    platforms: { type: [String], default: [] },
    android: { type: Schema.Types.Mixed, default: undefined },
    ios: { type: Schema.Types.Mixed, default: undefined },
    steam: { type: Schema.Types.Mixed, default: undefined },
    category: { type: String, required: true },
    genre: { type: String, default: undefined },
    summary: { type: String, required: true },
    tagline: { type: String, required: true },
    howItWorks: { type: [Schema.Types.Mixed], default: [] },
    features: { type: [String], default: [] },
    audience: { type: String, default: '' },
    price: { type: String, default: undefined },
    priceKind: { type: String, default: null },
    publisher: { type: String, default: undefined },
    uruguayBy: { type: String, required: true },
    origin: { type: String, required: true },
    originSource: { type: String, default: undefined },
    note: { type: String, default: undefined },
    faq: { type: [Schema.Types.Mixed], default: [] },
    sources: { type: [Schema.Types.Mixed], default: [] },
    verifiedAt: { type: String, required: true },
    listedAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
    shots: { type: [Schema.Types.Mixed], default: [] },
    health: { type: Schema.Types.Mixed, default: null },
    steamInfo: { type: Schema.Types.Mixed, default: null },
    history: { type: [Schema.Types.Mixed], default: [] },
  },
  { collection: 'hechasenuyapps', versionKey: false }
)

AppUySchema.index({ slug: 1 }, { unique: true })
AppUySchema.index({ status: 1 })

export const AppUyModel: Model<AppUyDoc> =
  (mongoose.models.AppUy as Model<AppUyDoc>) ||
  mongoose.model<AppUyDoc>('AppUy', AppUySchema, 'hechasenuyapps')
