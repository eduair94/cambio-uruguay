import mongoose, { Schema, type Model } from 'mongoose'

// La dirección aproximada de cada local de /descuentos-con-tarjeta-uruguay/local/<id>.
//
// El catálogo de descuentos publica el PUNTO de cada local, no su dirección. Se calcula una sola
// vez con la geocodificación inversa del proxy de Google del sitio (server/utils/
// bankosLocationAddress.ts) y se guarda acá, compartida por los dos workers y entre deploys: son
// ~4.900 locales y cada consulta cuesta una llamada del proxy. Sólo la escribe el app.
//
// `status: 'none'` es una respuesta (Google no encontró nada cerca); `error` es una falla y se
// vuelve a intentar antes. Si el catálogo mueve el punto, la fila se recalcula.
export interface BankosLocationAddressDoc {
  locationId: string
  lat: number
  lng: number
  status: 'ok' | 'none' | 'error'
  /** Ya acortada (sin país ni código postal); null salvo `status: 'ok'`. */
  address: string | null
  fetchedAt: Date
}

const BankosLocationAddressSchema = new Schema<BankosLocationAddressDoc>(
  {
    locationId: { type: String, required: true },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    status: { type: String, required: true },
    address: { type: String, default: null },
    fetchedAt: { type: Date, required: true },
  },
  { versionKey: false }
)

BankosLocationAddressSchema.index({ locationId: 1 }, { unique: true })

export const BankosLocationAddressModel: Model<BankosLocationAddressDoc> =
  (mongoose.models.BankosLocationAddress as Model<BankosLocationAddressDoc>) ||
  mongoose.model<BankosLocationAddressDoc>(
    'BankosLocationAddress',
    BankosLocationAddressSchema,
    'bankoslocationaddresses'
  )
