import mongoose, { Schema, type Model } from 'mongoose'

export interface AlertDoc {
  uid: string
  currency: 'USD' | 'EUR' | 'BRL' | 'ARS'
  origin: string // 'any' or a specific casa origin key
  kind: 'bestBuy' | 'bestSell'
  op: '<' | '>' | '<=' | '>='
  target: number
  channels: { push: boolean; email: boolean; telegram: boolean }
  active: boolean
  armed: boolean
  lastFiredAt: Date | null
  /** One-click email unsubscribe (RFC 8058). Minted with the first email; never sent to clients. */
  unsubscribeToken?: string
  /**
   * Alerta sin cuenta (server/utils/guestAlerts.ts): el correo que la pidió y confirmó. `uid` es
   * entonces `email:<hash>`, que ningún uid de Firebase puede tomar. Nunca sale a un cliente.
   */
  guestEmail?: string
  /** Enlace de la doble confirmación. Queda después de confirmar, para que el enlace diga "listo". */
  confirmToken?: string
  /** Una alerta sin cuenta que nadie confirmó se borra sola a esta hora (índice TTL). */
  pendingExpiresAt?: Date | null
  confirmSentAt?: Date | null
  confirmedAt?: Date | null
  /** Idioma de la página donde se pidió (correo y página de confirmación). */
  language?: string
}

const AlertSchema = new Schema<AlertDoc>(
  {
    uid: { type: String, required: true, index: true },
    currency: { type: String, required: true, enum: ['USD', 'EUR', 'BRL', 'ARS'] },
    origin: { type: String, default: 'any' },
    kind: { type: String, required: true, enum: ['bestBuy', 'bestSell'] },
    op: { type: String, required: true, enum: ['<', '>', '<=', '>='] },
    target: { type: Number, required: true },
    channels: {
      push: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
      telegram: { type: Boolean, default: false },
    },
    active: { type: Boolean, default: true },
    armed: { type: Boolean, default: true },
    lastFiredAt: { type: Date, default: null },
    unsubscribeToken: { type: String, select: false },
    guestEmail: { type: String, select: false, lowercase: true, trim: true },
    confirmToken: { type: String, select: false },
    pendingExpiresAt: { type: Date, default: undefined },
    confirmSentAt: { type: Date, default: undefined },
    confirmedAt: { type: Date, default: undefined },
    language: { type: String, default: undefined },
  },
  { timestamps: true }
)
// Partial: the alerts created before the token existed have none until their next email.
AlertSchema.index(
  { unsubscribeToken: 1 },
  { unique: true, partialFilterExpression: { unsubscribeToken: { $type: 'string' } } }
)

AlertSchema.index(
  { confirmToken: 1 },
  { unique: true, partialFilterExpression: { confirmToken: { $type: 'string' } } }
)
// Sólo las alertas sin cuenta pendientes llevan la fecha: las demás no vencen nunca.
AlertSchema.index({ pendingExpiresAt: 1 }, { expireAfterSeconds: 0 })

export const AlertModel: Model<AlertDoc> =
  (mongoose.models.Alert as Model<AlertDoc>) || mongoose.model<AlertDoc>('Alert', AlertSchema)
