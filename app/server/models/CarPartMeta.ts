import mongoose, { Schema, type Model } from 'mongoose'
import type { CarPartMetaDoc } from '../../utils/carPartsDirectory'

// Los conteos y la salud de las fuentes de `sync_repuestos.ts` (`docId: 'public'`). Espejo de
// classes/models/CarPartMeta.ts (tests/appdb/schema_parity.test.ts).
const CarPartMetaSchema = new Schema(
  {
    docId: { type: String, required: true },
    generatedAt: { type: String, required: true },
    data: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: false }
)

export const CarPartMetaModel: Model<CarPartMetaDoc> =
  (mongoose.models.CarPartMeta as Model<CarPartMetaDoc>) ||
  mongoose.model<CarPartMetaDoc>('CarPartMeta', CarPartMetaSchema, 'carpartmetas')
