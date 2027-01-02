import mongoose, { Schema, type Model } from 'mongoose'

// Las cuentas que se leen para /videos-de-tiktok-uruguay. Acá sólo se suman las que encuentra la OMEN 15.
// Espejo de classes/models/TiktokAccount.ts (tests/appdb/schema_parity.test.ts en la raíz).
export interface TiktokAccountRow {
  handle: string
  origin: 'lista' | 'busqueda' | 'mencion'
  found: string
  nextReadAt: Date
}

const TiktokAccountSchema = new Schema(
  {
    handle: { type: String, required: true },
    name: { type: String, default: '' },
    bio: { type: String, default: '' },
    origin: { type: String, required: true },
    found: { type: String, default: '' },
    judged: { type: Number, default: 0 },
    accepted: { type: Number, default: 0 },
    lastVideoAt: { type: Date, default: null },
    readAt: { type: Date, default: null },
    nextReadAt: { type: Date, required: true },
    failures: { type: Number, default: 0 },
  },
  { timestamps: true }
)

TiktokAccountSchema.index({ handle: 1 }, { unique: true })
TiktokAccountSchema.index({ nextReadAt: 1 })

export const TiktokAccountModel: Model<TiktokAccountRow> =
  (mongoose.models.TiktokAccount as Model<TiktokAccountRow>) ||
  mongoose.model<TiktokAccountRow>('TiktokAccount', TiktokAccountSchema, 'tiktokaccounts')
