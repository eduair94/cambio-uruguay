import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { TecnologiaListingRow } from "../tecnologia/types";

// Una fila por aviso de consola, tablet, monitor, smartwatch, lector o proyector que la banda aceptó, en
// la APP DB, para los directorios de tecnología (/consolas-uruguay, /tablets-uruguay…). La FORMA es la de
// `equiparlistings` más el modelo que nombra el título; la COLECCIÓN es aparte, como la de movilidad: una
// consola no puede aparecer en el directorio de equipar la casa. `app/server/models/TecnologiaListing.ts`
// es su espejo (tests/appdb/schema_parity.test.ts).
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
    channel: { type: String, default: "" },
    officialStore: { type: Boolean, default: false },
    brand: { type: String, default: "" },
    brandKey: { type: String, default: "" },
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
    // Por qué se dudó del precio: "simbolico" o "bajo" (classes/equipar/bands.ts).
    priceFlag: { type: String, default: null },
    // Moneda deducida del monto (classes/retail/fbCurrency.ts): la tarjeta lo dice.
    currencyInferred: { type: Boolean, default: false },
    observedAt: { type: String, required: true },
    firstSeen: { type: String, required: true },
    lastSeen: { type: String, required: true },
    // Lo que el título dice del aparato: capacidad, pulgadas, Hz (classes/tecnologia/models.ts).
    specs: { type: Schema.Types.Mixed, default: null },
    // El modelo, clave y nombre. "" = el título no nombra ninguno conocido.
    model: { type: String, default: "" },
    modelLabel: { type: String, default: "" },
    department: { type: String, default: null },
    discountPct: { type: Number, default: null },
    // A Facebook item that is no longer on offer (sold, reserved, paused): { state, since }. Set and
    // unset with a raw update by `currency-fb-photos` (classes/fbphotos/store.ts markListingRowsUpdate),
    // and every directory read leaves it out with `unavailable: null`, which matches the absent field.
    // Declared so the app's copy of this schema (app/server/models) stays in parity.
    unavailable: { type: Schema.Types.Mixed, default: undefined },
  },
  { timestamps: true }
);

TecnologiaListingSchema.index({ listingId: 1 }, { unique: true });
TecnologiaListingSchema.index({ category: 1, lastSeen: 1 });
TecnologiaListingSchema.index({ lastSeen: 1, priceUyu: 1 });
TecnologiaListingSchema.index({ brandKey: 1 });
TecnologiaListingSchema.index({ sellerKey: 1 });
TecnologiaListingSchema.index({ category: 1, model: 1 });

export const TecnologiaListingModel = appModel<TecnologiaListingRow & { firstSeen: string }>(
  "TecnologiaListing",
  TecnologiaListingSchema,
  "tecnologialistings"
);
