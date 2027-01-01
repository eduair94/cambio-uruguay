// El directorio de negocios en la base del APP. `businessplaces` y `businessmetas` son privadas (lo que
// guarda el job); `businessdirectories`, un documento por rubro, es lo que lee el sitio
// (espejo: app/server/models/BusinessDirectory.ts).
import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { DentalCheckDoc } from "../negocios/dentalCheck";
import type { OfficialCheckDoc } from "../negocios/officialCheck";
import type { BusinessMeta, BusinessPlace, NegociosSnapshot } from "../negocios/types";

const { Mixed } = Schema.Types;

const BusinessPlaceSchema = new Schema(
  {
    rubro: { type: String, required: true },
    placeId: { type: String, required: true },
    slug: { type: String, required: true },
    name: { type: String, required: true },
    address: { type: String, default: null },
    locality: { type: String, default: null },
    department: { type: String, required: true },
    barrio: { type: String, default: null },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    rating: { type: Number, default: null },
    reviews: { type: Number, default: 0 },
    status: { type: String, required: true },
    firstSeen: { type: String, required: true },
    seenAt: { type: String, required: true },
    sweep: { type: String, required: true },
    details: { type: Mixed, default: null },
    phone: { type: Mixed, default: null },
    whatsapp: { type: Mixed, default: null },
    siteWhatsapp: { type: Mixed, default: null },
    site: { type: Mixed, default: null },
    reading: { type: Mixed, default: null },
    opinions: { type: Mixed, default: null },
    unread: { type: Mixed, default: null },
    detailsRetry: { type: Mixed, default: null },
    siteRetry: { type: Mixed, default: null },
    readingRetry: { type: Mixed, default: null },
  },
  { timestamps: true, minimize: false }
);
BusinessPlaceSchema.index({ rubro: 1, placeId: 1 }, { unique: true });
BusinessPlaceSchema.index({ rubro: 1, slug: 1 }, { unique: true });

const BusinessMetaSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    readings: { type: Mixed, default: {} },
    rubros: { type: Mixed, default: {} },
  },
  { timestamps: true, minimize: false }
);

const BusinessDirectorySchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    generatedAt: { type: String, required: true },
    sweptAt: { type: String, required: true },
    entries: { type: [Mixed], default: [] },
  },
  { timestamps: true }
);

/** La revisión de los precios de /precios-dentista-uruguay (espejo: app/server/models/DentalPriceCheck.ts). */
const DentalPriceCheckSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    checkedAt: { type: String, required: true },
    prices: { type: [Mixed], default: [] },
    lists: { type: [Mixed], default: [] },
  },
  { timestamps: true }
);

/** La revisión de /services-oficiales-de-autos-uruguay (espejo: app/server/models/OfficialServiceCheck.ts). */
const OfficialServiceCheckSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    checkedAt: { type: String, required: true },
    places: { type: [String], default: [] },
    points: { type: [Mixed], default: [] },
    byHandAt: { type: String, default: null },
  },
  { timestamps: true }
);

export const BusinessPlaceModel = appModel<BusinessPlace>("BusinessPlace", BusinessPlaceSchema, "businessplaces");
export const BusinessMetaModel = appModel<BusinessMeta>("BusinessMeta", BusinessMetaSchema, "businessmetas");
export const BusinessDirectoryModel = appModel<NegociosSnapshot>("BusinessDirectory", BusinessDirectorySchema, "businessdirectories");
export const DentalPriceCheckModel = appModel<DentalCheckDoc & { key: string }>("DentalPriceCheck", DentalPriceCheckSchema, "dentalpricechecks");
export const OfficialServiceCheckModel = appModel<OfficialCheckDoc & { key: string }>("OfficialServiceCheck", OfficialServiceCheckSchema, "officialservicechecks");
