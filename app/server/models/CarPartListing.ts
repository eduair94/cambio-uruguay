import mongoose, { Schema, type Model } from 'mongoose'
import type { CarPartPublicListing } from '../../utils/carPartsDirectory'

// Una fila por aviso de repuesto o de vehículo por partes, escrita por `sync_repuestos.ts`: ver
// classes/models/CarPartListing.ts. El nombre de la colección va escrito porque mongoose pluralizaría el
// del modelo distinto de lo que escribe el backend. `tests/appdb/schema_parity.test.ts` mantiene los dos
// lados iguales. Los índices los crea el job.
const CarPartListingSchema = new Schema(
  {
    listingId: { type: String, required: true },
    kind: { type: String, required: true },
    source: { type: String, required: true },
    sellerName: { type: String, default: null },
    title: { type: String, required: true },
    url: { type: String, required: true },
    image: { type: String, default: null },
    system: { type: String, required: true },
    piece: { type: String, default: null },
    side: { type: String, default: null },
    position: { type: String, default: null },
    condition: { type: String, required: true },
    price: { type: Number, default: null },
    currency: { type: String, required: true },
    priceUyu: { type: Number, default: null },
    brandSlug: { type: String, required: true },
    brand: { type: String, required: true },
    modelSlugs: { type: [String], default: [] },
    modelNames: { type: [String], default: [] },
    modelLabel: { type: String, default: null },
    yearFrom: { type: Number, default: null },
    yearTo: { type: Number, default: null },
    oem: { type: String, default: null },
    department: { type: String, default: null },
    words: { type: [String], default: [] },
    priced: { type: Number, default: 0 },
    contentHash: { type: String, required: true },
    firstSeen: { type: String, required: true },
    lastSeen: { type: String, required: true },
    freshUntil: { type: String, required: true },
    // Un aviso de Facebook que ya no se ofrece: lo escribe `currency-fb-photos`. El app sólo lo filtra, con
    // `unavailable: null`, que en Mongo coincide con el campo ausente.
    unavailable: { type: Schema.Types.Mixed, default: undefined },
  },
  { timestamps: false }
)

export const CarPartListingModel: Model<CarPartPublicListing> =
  (mongoose.models.CarPartListing as Model<CarPartPublicListing>) ||
  mongoose.model<CarPartPublicListing>('CarPartListing', CarPartListingSchema, 'carpartlistings')
