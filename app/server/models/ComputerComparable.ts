import mongoose, { Schema, type Model } from 'mongoose'
import type { ComputerPublicComparableGroup } from '../../utils/computadorasPublic'

// Los avisos con los que se calculó cada mediana del directorio de computadoras, un documento por
// grupo (la misma pieza usada, o las máquinas iguales). La escribe `sync_computadoras.ts` y la lee
// `/api/computadoras/comparables`. Espejo de `classes/models/ComputerComparable.ts`, cotejado por
// `tests/appdb/schema_parity.test.ts`.
const ComputerComparableSchema = new Schema(
  {
    id: { type: String, required: true },
  },
  { strict: false, id: false, autoCreate: false, autoIndex: false }
)

ComputerComparableSchema.index({ id: 1 }, { unique: true })

export const ComputerComparableModel: Model<ComputerPublicComparableGroup> =
  (mongoose.models.ComputerComparable as Model<ComputerPublicComparableGroup>) ||
  mongoose.model<ComputerPublicComparableGroup>(
    'ComputerComparable',
    ComputerComparableSchema,
    'computercomparables'
  )
