import mongoose, { Schema, type Model } from 'mongoose'
import type { ContenedorListing } from '../../utils/contenedores'

// Una fila por aviso de casa contenedor, contenedor marítimo o refrigerado, oficina o módulo, escrita
// por el job `sync_contenedores.ts` — ver classes/models/ContenedorListing.ts. El nombre de la
// colección va pinneado porque mongoose pluralizaría el del modelo distinto de lo que escribe el
// backend. `tests/appdb/schema_parity.test.ts` mantiene los dos lados iguales.
const ContenedorListingSchema = new Schema(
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
    op: { type: String, required: true },
    feet: { type: Number, default: null },
    modules: { type: Number, default: null },
    highCube: { type: Boolean, default: false },
    state: { type: String, default: null },
    oneTrip: { type: Boolean, default: false },
    m2: { type: Number, default: null },
    bedrooms: { type: Number, default: null },
    bathrooms: { type: Number, default: null },
    uses: { type: [String], default: [] },
    insulated: { type: Boolean, default: false },
    equipped: { type: Boolean, default: false },
    financing: { type: Boolean, default: false },
    delivery: { type: Boolean, default: false },
    unfinished: { type: Boolean, default: false },
    land: { type: Boolean, default: null },
    sited: { type: Boolean, default: false },
    neighborhood: { type: String, default: null },
    fromPrice: { type: Boolean, default: false },
    plusVat: { type: Boolean, default: false },
    // A Facebook item that is no longer on offer (sold, reserved, paused): { state, since }. Set and
    // unset with a raw update by `currency-fb-photos` (classes/fbphotos/store.ts markListingRowsUpdate),
    // and every directory read leaves it out with `unavailable: null`, which matches the absent field.
    // Declared so the app's copy of this schema (app/server/models) stays in parity.
    unavailable: { type: Schema.Types.Mixed, default: undefined },
  },
  { timestamps: true }
)

ContenedorListingSchema.index({ listingId: 1 }, { unique: true })
ContenedorListingSchema.index({ lastSeen: 1, suspect: 1, priceUsd: 1 })

export const ContenedorListingModel: Model<ContenedorListing> =
  (mongoose.models.ContenedorListing as Model<ContenedorListing>) ||
  mongoose.model<ContenedorListing>(
    'ContenedorListing',
    ContenedorListingSchema,
    'contenedorlistings'
  )
