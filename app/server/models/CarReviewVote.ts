import mongoose, { Schema } from 'mongoose'
import type { CarReviewVote } from '../../utils/carReviews'

/**
 * Un voto de «Calificalo» (`carreviewvotes`, privada). Lo lee currency-car-reviews para el puntaje, que
 * también crea el índice único {marketSlug, person}: volver a votar cambia el voto, no suma otro.
 * `person` es una huella con clave de la conexión; la dirección IP no se guarda.
 */
export interface CarReviewVoteDoc extends CarReviewVote {
  marketSlug: string
  person: string
  at: string
}

const CarReviewVoteSchema = new Schema<CarReviewVoteDoc>(
  {
    marketSlug: { type: String, required: true },
    person: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    likes: { type: [String], default: [] },
    dislikes: { type: [String], default: [] },
    at: { type: String, required: true },
  },
  { autoIndex: true }
)
CarReviewVoteSchema.index({ marketSlug: 1, person: 1 }, { unique: true })

export const CarReviewVoteModel =
  (mongoose.models.CarReviewVote as mongoose.Model<CarReviewVoteDoc>) ||
  mongoose.model<CarReviewVoteDoc>('CarReviewVote', CarReviewVoteSchema, 'carreviewvotes')
