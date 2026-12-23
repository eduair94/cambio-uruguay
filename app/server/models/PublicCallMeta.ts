import mongoose, { Schema, type Model } from 'mongoose'
import type { CallMetaDoc } from '../../utils/publicCalls'

// Cuándo se leyó entero Uruguay Concursa por última vez y cuántos llamados tenía: un documento,
// `key: 'uy'`. Lo escribe `sync_llamados.ts` (classes/models/PublicCallMeta.ts es el espejo).
interface PublicCallMetaDoc extends CallMetaDoc {
  key: string
}

const PublicCallMetaSchema = new Schema<PublicCallMetaDoc>(
  {
    key: { type: String, required: true, unique: true },
    checkedAt: { type: String, required: true },
    calls: { type: Number, default: 0 },
    teaching: { type: Number, default: 0 },
  },
  { timestamps: true }
)

export const PublicCallMetaModel: Model<PublicCallMetaDoc> =
  (mongoose.models.PublicCallMeta as Model<PublicCallMetaDoc>) ||
  mongoose.model<PublicCallMetaDoc>('PublicCallMeta', PublicCallMetaSchema, 'publiccallmetas')
