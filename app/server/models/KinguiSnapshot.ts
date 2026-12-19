// Lee `kinguisnapshots`: el catálogo de Tengui ya cruzado con Bankos que el job `currency-kingui`
// reemplaza una vez por día (classes/models/KinguiSnapshot.ts es quien escribe, en la MISMA base
// del app). Un documento, key:"latest". El app sólo lo lee: nunca llama a las URLs de Tengui.
import mongoose, { Schema, type Model } from 'mongoose'
import type { KinguiData } from '../../utils/discountCatalog'

export interface KinguiSnapshotDoc {
  key: string
  generatedAt: Date
  sourceGeneratedAt?: string | null
  /** `foreignProducts` va crudo (lo lee utils/foreignCards.ts), fuera de la fusión con Bankos. */
  data: KinguiData & { foreignProducts?: unknown }
}

const KinguiSnapshotSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    generatedAt: { type: Date, required: true },
    sourceGeneratedAt: { type: String, default: null },
    stats: { type: Schema.Types.Mixed, default: {} },
    data: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
)

export const KinguiSnapshotModel: Model<KinguiSnapshotDoc> =
  (mongoose.models.KinguiSnapshot as Model<KinguiSnapshotDoc>) ||
  mongoose.model<KinguiSnapshotDoc>('KinguiSnapshot', KinguiSnapshotSchema, 'kinguisnapshots')
