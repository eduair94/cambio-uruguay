import mongoose, { Schema, type Model } from 'mongoose'
import type { CortacespedMetaDoc } from '../../utils/cortacesped'

// El documento de la última corrida de tractores y cortadoras de césped (`sync_cortacesped.ts`):
// cuándo, a qué dólar, cómo le fue a cada fuente y el precio típico de cada tipo. Espejo de
// classes/models/CortacespedMeta.ts (tests/appdb/schema_parity.test.ts).
const CortacespedMetaSchema = new Schema<CortacespedMetaDoc>(
  {
    key: { type: String, required: true },
    generatedAt: { type: String, required: true },
    usdUyu: { type: Number, required: true },
    listings: { type: Number, default: 0 },
    counts: { type: Schema.Types.Mixed, default: {} },
    runs: { type: [Schema.Types.Mixed], default: [] },
    summary: { type: [Schema.Types.Mixed], default: [] },
    uncovered: { type: [String], default: [] },
    freshDays: { type: Number, default: 3 },
  },
  { timestamps: true }
)

CortacespedMetaSchema.index({ key: 1 }, { unique: true })

export const CortacespedMetaModel: Model<CortacespedMetaDoc> =
  (mongoose.models.CortacespedMeta as Model<CortacespedMetaDoc>) ||
  mongoose.model<CortacespedMetaDoc>('CortacespedMeta', CortacespedMetaSchema, 'cortacespedmetas')
