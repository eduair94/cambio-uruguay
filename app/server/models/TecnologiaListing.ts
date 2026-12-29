import mongoose, { Schema, type Model } from 'mongoose'
import type { TecnologiaPublicListing } from '../../utils/tecnologia'

// Una fila por aviso de consola, tablet, monitor, smartwatch, lector o proyector, escrita por
// `sync_tecnologia.ts`: espejo de classes/models/TecnologiaListing.ts (misma forma que
// `equiparlistings` más el modelo). El nombre de la colección va pinneado porque mongoose
// pluralizaría distinto. `tests/appdb/schema_parity.test.ts` mantiene los dos lados iguales.
const TecnologiaListingSchema = new Schema(
  {
    listingId: { type: String, required: true },
    category: { type: String, required: true },
    categoryLabel: { type: String, required: true },
    variant: { type: String, required: true },
    variantLabel: { type: String, required: true },
    tier: { type: String, required: true },
    room: { type: String, required: true },
    rank: { type: Number, default: 999 },
    variantRank: { type: Number, default: 1 },
    regime: { type: String, required: true },
    condition: { type: String, required: true },
    source: { type: String, required: true },
    sellerKey: { type: String, required: true },
    sellerName: { type: String, required: true },
    channel: { type: String, default: '' },
    officialStore: { type: Boolean, default: false },
    brand: { type: String, default: '' },
    brandKey: { type: String, default: '' },
    title: { type: String, required: true },
    url: { type: String, required: true },
    image: { type: String, default: null },
    price: { type: Number, required: true },
    currency: { type: String, required: true },
    priceUyu: { type: Number, required: true },
    listPrice: { type: Number, default: null },
    location: { type: String, default: null },
    freeShipping: { type: Boolean, default: null },
    suspect: { type: Boolean, default: false },
    // Por qué se dudó del precio: 'simbolico' o 'bajo' (classes/equipar/bands.ts).
    priceFlag: { type: String, default: null },
    // Moneda deducida del monto por el backend (classes/retail/fbCurrency.ts): la tarjeta lo dice.
    currencyInferred: { type: Boolean, default: false },
    observedAt: { type: String, required: true },
    firstSeen: { type: String, required: true },
    lastSeen: { type: String, required: true },
    // Lo que el título dice del aparato: capacidad, pulgadas, Hz.
    specs: { type: Schema.Types.Mixed, default: null },
    // El modelo, clave y nombre. '' = el título no nombra ninguno conocido.
    model: { type: String, default: '' },
    modelLabel: { type: String, default: '' },
    department: { type: String, default: null },
    discountPct: { type: Number, default: null },
    // Un aviso de Facebook que ya no se vende (vendido, reservado, pausado): { state, since }. Lo
    // anota `currency-fb-photos` (docs/app/FB_FOTOS.md) y toda lectura del directorio lo excluye con
    // `unavailable: null`, que en Mongo coincide con el campo ausente. El app sólo lo filtra.
    unavailable: { type: Schema.Types.Mixed, default: undefined },
  },
  { timestamps: true }
)

TecnologiaListingSchema.index({ listingId: 1 }, { unique: true })
TecnologiaListingSchema.index({ category: 1, lastSeen: 1 })
TecnologiaListingSchema.index({ lastSeen: 1, priceUyu: 1 })
TecnologiaListingSchema.index({ brandKey: 1 })
TecnologiaListingSchema.index({ sellerKey: 1 })
TecnologiaListingSchema.index({ category: 1, model: 1 })

export const TecnologiaListingModel: Model<TecnologiaPublicListing> =
  (mongoose.models.TecnologiaListing as Model<TecnologiaPublicListing>) ||
  mongoose.model<TecnologiaPublicListing>(
    'TecnologiaListing',
    TecnologiaListingSchema,
    'tecnologialistings'
  )
