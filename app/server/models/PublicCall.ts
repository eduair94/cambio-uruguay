import mongoose, { Schema, type Model } from 'mongoose'
import type { CallDoc } from '../../utils/publicCalls'

// Los llamados abiertos de Uruguay Concursa de /llamados-publicos-uruguay: un documento por llamado. Los
// escribe `sync_llamados.ts` (classes/models/PublicCall.ts es el espejo) y los leen las rutas de
// /api/llamados.
interface PublicCallDoc extends CallDoc {
  listed: boolean
}

const text = { type: String, default: '' }

const PublicCallSchema = new Schema<PublicCallDoc>(
  {
    callId: { type: String, required: true, unique: true },
    number: text,
    title: { type: String, required: true },
    organism: text,
    unit: text,
    taskType: text,
    opensOn: text,
    closesOn: { type: String, required: true },
    positions: { type: Number, default: null },
    quotas: { type: [String], default: [] },
    applyInPortal: { type: Boolean, required: true },
    applyUrl: { type: String, default: null },
    applyText: text,
    place: text,
    hours: text,
    contract: text,
    tasks: text,
    requirements: text,
    payText: text,
    stages: text,
    listed: { type: Boolean, required: true },
    reading: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
)

PublicCallSchema.index({ listed: 1, closesOn: 1 })

export const PublicCallModel: Model<PublicCallDoc> =
  (mongoose.models.PublicCall as Model<PublicCallDoc>) ||
  mongoose.model<PublicCallDoc>('PublicCall', PublicCallSchema, 'publiccalls')
