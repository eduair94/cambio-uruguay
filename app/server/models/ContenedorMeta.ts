import mongoose, { Schema, type Model } from 'mongoose'
import type { ContenedorMetaDoc } from '../../utils/contenedores'

// El documento de la última corrida de contenedores (`sync_contenedores.ts`). Espejo de
// classes/models/ContenedorMeta.ts (tests/appdb/schema_parity.test.ts).
const ContenedorMetaSchema = new Schema<ContenedorMetaDoc>(
  {
    key: { type: String, required: true },
    generatedAt: { type: String, required: true },
    usdUyu: { type: Number, required: true },
    listings: { type: Number, default: 0 },
    counts: { type: Schema.Types.Mixed, default: {} },
    runs: { type: [Schema.Types.Mixed], default: [] },
    summary: { type: [Schema.Types.Mixed], default: [] },
    freshDays: { type: Number, default: 3 },
  },
  { timestamps: true }
)

ContenedorMetaSchema.index({ key: 1 }, { unique: true })

export const ContenedorMetaModel: Model<ContenedorMetaDoc> =
  (mongoose.models.ContenedorMeta as Model<ContenedorMetaDoc>) ||
  mongoose.model<ContenedorMetaDoc>('ContenedorMeta', ContenedorMetaSchema, 'contenedormetas')
