import mongoose, { Schema, type Model } from 'mongoose'
import type { CortacespedPublicListing } from '../../utils/cortacesped'

// Una fila por aviso de tractor, cortadora o robot cortacésped que la banda aceptó, escrita por el job
// `sync_cortacesped.ts` — ver classes/models/CortacespedListing.ts para el porqué de cada campo.
// El nombre de la colección va pinneado porque mongoose pluralizaría el del modelo distinto de lo
// que escribe el backend. `tests/appdb/schema_parity.test.ts` mantiene los dos lados iguales.
const CortacespedListingSchema = new Schema(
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
    priceUsd: { type: Number, required: true },
    listPrice: { type: Number, default: null },
    discountPct: { type: Number, default: null },
    location: { type: String, default: null },
    department: { type: String, default: null },
    freeShipping: { type: Boolean, default: null },
    suspect: { type: Boolean, default: false },
    // Por qué se dudó del precio: 'simbolico' o 'bajo' (classes/equipar/bands.ts).
    priceFlag: { type: String, default: null },
    // Facebook dijo pesos y el monto sólo cierra en dólares (classes/retail/fbCurrency.ts): la tarjeta lo dice.
    currencyInferred: { type: Boolean, default: false },
    observedAt: { type: String, required: true },
    firstSeen: { type: String, required: true },
    lastSeen: { type: String, required: true },
    kind: { type: String, required: true },
    motor: { type: String, default: null },
    hp: { type: Number, default: null },
    cc: { type: Number, default: null },
    watts: { type: Number, default: null },
    volts: { type: Number, default: null },
    cutCm: { type: Number, default: null },
    collector: { type: Boolean, default: false },
    selfPropelled: { type: Boolean, default: false },
    mulching: { type: Boolean, default: false },
    electricStart: { type: Boolean, default: false },
    zeroTurn: { type: Boolean, default: false },
    engineBrand: { type: String, default: null },
    // Un aviso de Facebook que ya no se vende (vendido, reservado, pausado): { state, since }. Lo
    // anota `currency-fb-photos` (docs/app/FB_FOTOS.md) y toda lectura del directorio lo excluye con
    // `unavailable: null`, que en Mongo coincide con el campo ausente. El app sólo lo filtra.
    unavailable: { type: Schema.Types.Mixed, default: undefined },
  },
  { timestamps: true }
)

CortacespedListingSchema.index({ listingId: 1 }, { unique: true })
CortacespedListingSchema.index({ lastSeen: 1, suspect: 1, priceUsd: 1 })
CortacespedListingSchema.index({ kind: 1, lastSeen: 1 })
CortacespedListingSchema.index({ brandKey: 1 })

export const CortacespedListingModel: Model<CortacespedPublicListing> =
  (mongoose.models.CortacespedListing as Model<CortacespedPublicListing>) ||
  mongoose.model<CortacespedPublicListing>(
    'CortacespedListing',
    CortacespedListingSchema,
    'cortacespedlistings'
  )
