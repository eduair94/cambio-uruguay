import mongoose, { Schema, type Model } from 'mongoose'
import type { SolarMetaDoc } from '../../utils/solarEquipment'

// El documento de la última corrida de equipos solares (`sync_solar.ts`). Espejo de
// classes/models/SolarMeta.ts (tests/appdb/schema_parity.test.ts).
const SolarMetaSchema = new Schema<SolarMetaDoc>(
  {
    key: { type: String, required: true },
    generatedAt: { type: String, required: true },
    usdUyu: { type: Number, required: true },
    listings: { type: Number, default: 0 },
    runs: { type: [Schema.Types.Mixed], default: [] },
    summary: { type: [Schema.Types.Mixed], default: [] },
    freshDays: { type: Number, default: 3 },
  },
  { timestamps: true }
)

SolarMetaSchema.index({ key: 1 }, { unique: true })

export const SolarMetaModel: Model<SolarMetaDoc> =
  (mongoose.models.SolarMeta as Model<SolarMetaDoc>) ||
  mongoose.model<SolarMetaDoc>('SolarMeta', SolarMetaSchema, 'solarmetas')
