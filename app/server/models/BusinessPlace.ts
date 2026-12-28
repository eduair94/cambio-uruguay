// Lee `businessplaces`: lo que el job diario `currency-negocios` sabe de cada negocio y no publica
// (classes/models/BusinessDirectory.ts). El app sólo borra una referencia de foto que Google ya no reconoce,
// para que el job vuelva a leer esa ficha.
import mongoose, { Schema, type Model } from 'mongoose'
import type { StoredWaCheck } from '../utils/leadWhatsapp'

/** Lo que usa el app: espejo parcial de `BusinessPlace` (classes/negocios/types.ts). */
export interface BusinessPlaceDoc {
  rubro: string
  placeId: string
  details?: { photo?: string | null } | null
  site?: { whatsapp?: string | null } | null
  whatsapp?:
    | (Pick<StoredWaCheck, 'status' | 'checkedAt' | 'profile' | 'profileAt'> & {
        lineType?: string | null
        /** Las cuatro últimas cifras del teléfono consultado. */
        ends: string
      })
    | null
}

const BusinessPlaceSchema = new Schema(
  {
    rubro: { type: String, required: true },
    placeId: { type: String, required: true },
    details: { type: Schema.Types.Mixed, default: null },
    site: { type: Schema.Types.Mixed, default: null },
    whatsapp: { type: Schema.Types.Mixed, default: null },
  },
  // Los índices son del job.
  { autoIndex: false }
)

export const BusinessPlaceModel: Model<BusinessPlaceDoc> =
  (mongoose.models.BusinessPlace as Model<BusinessPlaceDoc>) ||
  mongoose.model<BusinessPlaceDoc>('BusinessPlace', BusinessPlaceSchema, 'businessplaces')
