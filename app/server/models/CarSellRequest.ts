import mongoose, { Schema } from 'mongoose'
import type { PublicCarDealerOffer } from '../../utils/carsPublic'
import type { CarSellRequestInput } from '../../utils/carSellRequest'

/**
 * Un pedido de «quiero que automotoras me hagan una oferta» (utils/carSellRequest.ts). Privado: lleva
 * nombre y teléfono, nunca sale a una API pública. `dealerOffer` es la estimación que vio la persona,
 * recalculada en el servidor al guardar. `status` lo mueve el dueño a mano; todavía no se le manda a
 * ninguna automotora.
 */
export interface CarSellRequestDoc extends CarSellRequestInput {
  _id: mongoose.Types.ObjectId
  brand: string
  model: string
  dealerOffer: PublicCarDealerOffer | null
  status: 'nuevo' | 'contactado' | 'cerrado'
  notified: boolean
  createdAt: Date
  updatedAt: Date
}

const schema = new Schema<CarSellRequestDoc>(
  {
    marketSlug: { type: String, required: true },
    brand: { type: String, default: '' },
    model: { type: String, default: '' },
    year: { type: Number, required: true },
    km: { type: Number, default: null },
    version: { type: String, default: '' },
    expectedUsd: { type: Number, default: null },
    name: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String, default: '' },
    department: { type: String, required: true },
    notes: { type: String, default: '' },
    consent: { type: Boolean, required: true },
    dealerOffer: { type: Schema.Types.Mixed, default: null },
    status: { type: String, default: 'nuevo' },
    notified: { type: Boolean, default: false },
  },
  { timestamps: true, minimize: false, collection: 'carsellrequests' }
)
schema.index({ createdAt: -1 })
schema.index({ phone: 1, marketSlug: 1, year: 1, createdAt: -1 })

export const CarSellRequestModel =
  (mongoose.models.CarSellRequest as mongoose.Model<CarSellRequestDoc>) ||
  mongoose.model<CarSellRequestDoc>('CarSellRequest', schema)
