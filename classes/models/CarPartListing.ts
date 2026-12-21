import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { CarPartListing } from "../repuestos/types";

// Una fila por aviso de repuesto, o de vehículo por partes, de /repuestos-de-autos-uruguay. La escribe
// `sync_repuestos.ts` (classes/repuestos/) y la sirve /api/repuestos. `freshUntil` es hasta cuándo se
// publica sin que su fuente la vuelva a mostrar: una vuelta completa a Autopartes Gil lleva varios días,
// así que la ausencia en una corrida no es una baja.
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
    // 1 si dice cuánto cuesta: lo primero que mira el orden «Más recientes».
    priced: { type: Number, default: 0 },
    contentHash: { type: String, required: true },
    firstSeen: { type: String, required: true },
    lastSeen: { type: String, required: true },
    freshUntil: { type: String, required: true },
    // Un aviso de Facebook que ya no se ofrece: { state, since }. Lo escribe y lo saca `currency-fb-photos`
    // (classes/fbphotos/store.ts) y toda lectura del directorio lo deja afuera con `unavailable: null`.
    unavailable: { type: Schema.Types.Mixed, default: undefined },
  },
  { autoCreate: false, autoIndex: false }
);

CarPartListingSchema.index({ listingId: 1 }, { unique: true });
CarPartListingSchema.index({ brandSlug: 1, freshUntil: 1 });
CarPartListingSchema.index({ modelSlugs: 1, freshUntil: 1 });
CarPartListingSchema.index({ kind: 1, priced: -1, firstSeen: -1, listingId: 1 });
CarPartListingSchema.index({ kind: 1, priceUyu: 1, listingId: 1 });
CarPartListingSchema.index({ piece: 1, freshUntil: 1 });
CarPartListingSchema.index({ system: 1, freshUntil: 1 });
CarPartListingSchema.index({ words: 1 });
// La cola de fotos de Facebook pregunta por fuente cada 15 minutos.
CarPartListingSchema.index({ source: 1, lastSeen: -1 });
CarPartListingSchema.index({ freshUntil: 1 });

export const CarPartListingModel = appModel<CarPartListing & { firstSeen: string; lastSeen: string; freshUntil: string }>(
  "CarPartListing", CarPartListingSchema, "carpartlistings"
);
