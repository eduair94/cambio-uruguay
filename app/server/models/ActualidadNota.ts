import mongoose, { Schema, type Model } from 'mongoose'
import type { NotaInput, NotaUpdate } from '../../utils/actualidad'

/** An article of /actualidad as stored: what was published, whole, plus what the server decides. */
export interface ActualidadNotaDoc {
  slug: string
  status: 'published' | 'withdrawn'
  topic: string
  /** Exactly what `parseNota` returned: only fields of the schema. */
  nota: NotaInput
  publishedAt: Date
  updatedAt: Date
  updates: NotaUpdate[]
  /** Why it was withdrawn. Never public. */
  withdrawnReason?: string
  /** The last versions, newest first, to go back to one. Never public. */
  history: { at: Date; nota: NotaInput }[]
}

const ActualidadNotaSchema = new Schema<ActualidadNotaDoc>(
  {
    slug: { type: String, required: true },
    status: { type: String, required: true, default: 'published' },
    topic: { type: String, required: true },
    nota: { type: Schema.Types.Mixed, required: true },
    publishedAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
    updates: { type: [Schema.Types.Mixed], default: [] },
    withdrawnReason: { type: String, default: undefined },
    history: { type: [Schema.Types.Mixed], default: [] },
  } as never,
  { collection: 'actualidadnotas', versionKey: false }
)

ActualidadNotaSchema.index({ slug: 1 }, { unique: true })
ActualidadNotaSchema.index({ status: 1, publishedAt: -1 })

export const ActualidadNotaModel: Model<ActualidadNotaDoc> =
  (mongoose.models.ActualidadNota as Model<ActualidadNotaDoc>) ||
  mongoose.model<ActualidadNotaDoc>('ActualidadNota', ActualidadNotaSchema, 'actualidadnotas')
