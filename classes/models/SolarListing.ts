import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { SolarListingRow } from "../solar/types";

// Una fila por aviso de panel, inversor, batería, kit o sistema instalado que la banda aceptó, en la
// APP DB, para /paneles-solares-uruguay/equipos. La forma es la de `equiparlistings` más lo que dice el
// título, aplanado. Las filas `suspect` se guardan y nunca se sirven. `app/server/models/SolarListing.ts`
// es su espejo (tests/appdb/schema_parity.test.ts).
const SolarListingSchema = new Schema(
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
    priceUsd: { type: Number, required: true },
    listPrice: { type: Number, default: null },
    discountPct: { type: Number, default: null },
    unitUsd: { type: Number, default: null },
    location: { type: String, default: null },
    department: { type: String, default: null },
    freeShipping: { type: Boolean, default: null },
    suspect: { type: Boolean, default: false },
    // Por qué se dudó del precio: "simbolico" o "bajo" (classes/equipar/bands.ts).
    priceFlag: { type: String, default: null },
    // Siempre false acá (no hay fuente de Facebook); viene en la fila compartida de equipar.
    currencyInferred: { type: Boolean, default: false },
    observedAt: { type: String, required: true },
    firstSeen: { type: String, required: true },
    lastSeen: { type: String, required: true },
    kind: { type: String, required: true },
    system: { type: String, default: null },
    watts: { type: Number, default: null },
    kw: { type: Number, default: null },
    kwh: { type: Number, default: null },
    volts: { type: Number, default: null },
    chemistry: { type: String, default: null },
    kwhMonth: { type: Number, default: null },
  },
  { timestamps: true }
);

SolarListingSchema.index({ listingId: 1 }, { unique: true });
SolarListingSchema.index({ lastSeen: 1, suspect: 1, priceUsd: 1 });

export const SolarListingModel = appModel<SolarListingRow & { firstSeen: string }>(
  "SolarListing",
  SolarListingSchema,
  "solarlistings"
);
