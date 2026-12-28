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
  whatsapp?:
    | (Pick<StoredWaCheck, 'status' | 'checkedAt' | 'profile' | 'profileAt'> & {
        lineType?: string | null
        /** De qué número habla: `carContactHash` del teléfono. */
        hash: string
      })
    | null
  /** Lo averiguado del número que enlaza su sitio, si es otro. */
  siteWhatsapp?: { number: string; status: 'yes' | 'no'; checkedAt: string } | null
}

const BusinessPlaceSchema = new Schema(
  {
    rubro: { type: String, required: true },
    placeId: { type: String, required: true },
    details: { type: Schema.Types.Mixed, default: null },
    whatsapp: { type: Schema.Types.Mixed, default: null },
    siteWhatsapp: { type: Schema.Types.Mixed, default: null },
  },
  // Los índices son del job.
  { autoIndex: false }
)

export const BusinessPlaceModel: Model<BusinessPlaceDoc> =
  (mongoose.models.BusinessPlace as Model<BusinessPlaceDoc>) ||
  mongoose.model<BusinessPlaceDoc>('BusinessPlace', BusinessPlaceSchema, 'businessplaces')
