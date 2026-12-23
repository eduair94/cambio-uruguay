import mongoose, { Schema, type Model } from 'mongoose'
import type { EquiparListingDoc } from '../../utils/equiparProductos'

// Una fila por aviso de monopatín o bicicleta eléctrica que la banda aceptó, escrita por el job
// `sync_movilidad.ts` — ver classes/models/MovilidadListing.ts para el porqué de cada campo y de
// por qué la colección es aparte de `equiparlistings` aunque la FORMA sea la misma.
// El nombre de la colección va pinneado porque mongoose pluralizaría el del modelo distinto de lo
// que escribe el backend. `tests/appdb/schema_parity.test.ts` mantiene los dos lados iguales.
const MovilidadListingSchema = new Schema(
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
    // Ficha técnica de un monopatín (classes/movilidad/specs/) y precio por km de autonomía.
    specs: { type: Schema.Types.Mixed, default: null },
    uyuPerKm: { type: Number, default: null },
    // La página del modelo del aviso (/monopatines-electricos-uruguay/<modelo>), o null.
    modelSlug: { type: String, default: null },
    // Un aviso de Facebook que ya no se vende (vendido, reservado, pausado): { state, since }. Lo
    // anota `currency-fb-photos` (docs/app/FB_FOTOS.md) y toda lectura del directorio lo excluye con
    // `unavailable: null`, que en Mongo coincide con el campo ausente. El app sólo lo filtra.
    unavailable: { type: Schema.Types.Mixed, default: undefined },
  },
  { timestamps: true }
)

MovilidadListingSchema.index({ listingId: 1 }, { unique: true })
MovilidadListingSchema.index({ category: 1, lastSeen: 1 })
MovilidadListingSchema.index({ lastSeen: 1, priceUyu: 1 })
MovilidadListingSchema.index({ brandKey: 1 })
MovilidadListingSchema.index({ sellerKey: 1 })

export const MovilidadListingModel: Model<EquiparListingDoc> =
  (mongoose.models.MovilidadListing as Model<EquiparListingDoc>) ||
  mongoose.model<EquiparListingDoc>('MovilidadListing', MovilidadListingSchema, 'movilidadlistings')
