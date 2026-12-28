import mongoose, { Schema, type Model } from 'mongoose'
import type { PcGame } from '../../utils/pcGames'

// Los juegos de PC y sus requisitos. La escribe `sync_pc_games.ts` y la lee `/api/computadoras/juegos`.
// Espejo de `classes/models/PcGame.ts`, cotejado por `tests/appdb/schema_parity.test.ts`.
const PcGameSchema = new Schema(
  {
    slug: { type: String, required: true },
    steamId: Number,
    readAt: String,
  },
  { strict: false, id: false, autoCreate: false, autoIndex: false }
)

PcGameSchema.index({ slug: 1 }, { unique: true })

export const PcGameModel: Model<PcGame> =
  (mongoose.models.PcGame as Model<PcGame>) ||
  mongoose.model<PcGame>('PcGame', PcGameSchema, 'pcgames')
