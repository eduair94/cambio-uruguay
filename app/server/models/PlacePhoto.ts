// `placephotos`: la foto de Google Maps de un negocio, guardada un día para no pagarla dos veces. Vence sola.
import mongoose, { Schema, type Model } from 'mongoose'

export interface PlacePhotoDoc {
  /** `<rubro>/<placeId>`. */
  _id: string
  /** null: Google no la dio; no se vuelve a pedir hasta que venza. */
  bytes: Buffer | null
  type: string | null
  expiresAt: Date
}
const PlacePhotoSchema = new Schema<PlacePhotoDoc>(
  {
    _id: { type: String },
    bytes: { type: Buffer, default: null },
    type: { type: String, default: null },
    expiresAt: { type: Date, required: true },
  },
  { _id: false }
)
PlacePhotoSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const PlacePhotoModel =
  (mongoose.models.PlacePhoto as Model<PlacePhotoDoc>) ||
  mongoose.model<PlacePhotoDoc>('PlacePhoto', PlacePhotoSchema, 'placephotos')
