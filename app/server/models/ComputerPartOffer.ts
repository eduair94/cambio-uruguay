import mongoose, { Schema, type Model } from 'mongoose'
import type { PcStoredOffer } from '../../utils/pcBuilder'

// Una fila por OFERTA vigente de una pieza de PC, nueva o usada, de una tienda, de Mercado Libre o de
// Marketplace. La escribe `sync_computadoras.ts`; la leen `/componentes-pc-uruguay` y
// `/armar-pc-uruguay`. Espejo de `classes/models/ComputerPartOffer.ts`, cotejado por
// `tests/appdb/schema_parity.test.ts`. `strict: false` y sin crear nada: el app sólo lee.
const ComputerPartOfferSchema = new Schema(
  {
    id: { type: String, required: true },
  },
  { strict: false, autoCreate: false, autoIndex: false, id: false, minimize: false }
)

ComputerPartOfferSchema.index({ id: 1 }, { unique: true })
ComputerPartOfferSchema.index({ role: 1, priceUsd: 1 })

export const ComputerPartOfferModel: Model<PcStoredOffer> =
  (mongoose.models.ComputerPartOffer as Model<PcStoredOffer>) ||
  mongoose.model<PcStoredOffer>('ComputerPartOffer', ComputerPartOfferSchema, 'computerpartoffers')
