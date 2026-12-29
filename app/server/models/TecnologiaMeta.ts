import mongoose, { Schema, type Model } from 'mongoose'
import type { TecnologiaMetaDoc } from '../../utils/tecnologia'

// El documento de la última corrida de los directorios de tecnología (`sync_tecnologia.ts`). Espejo de
// classes/models/TecnologiaMeta.ts (tests/appdb/schema_parity.test.ts).
const TecnologiaMetaSchema = new Schema<TecnologiaMetaDoc>(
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

TecnologiaMetaSchema.index({ key: 1 }, { unique: true })

export const TecnologiaMetaModel: Model<TecnologiaMetaDoc> =
  (mongoose.models.TecnologiaMeta as Model<TecnologiaMetaDoc>) ||
  mongoose.model<TecnologiaMetaDoc>('TecnologiaMeta', TecnologiaMetaSchema, 'tecnologiametas')
