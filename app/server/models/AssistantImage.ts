import mongoose, { Schema, type Model } from 'mongoose'
import type { ShotMime } from '../utils/reviewShots'

/**
 * A picture of a conversation of /asistente-ia in its owner's account, checked by its bytes and
 * without metadata (server/utils/reviewShots.ts). It leaves with the last conversation that names it
 * (server/utils/assistantChats.ts), or with it when both expire.
 */
export interface AssistantImageDoc {
  uid: string
  /** Made by the client, as the chat's. Unique per account. */
  imageId: string
  mime: ShotMime
  data: Buffer
  expiresAt: Date
}

const AssistantImageSchema = new Schema<AssistantImageDoc>(
  {
    uid: { type: String, required: true },
    imageId: { type: String, required: true },
    mime: { type: String, required: true },
    data: { type: Buffer, required: true },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false }
)
AssistantImageSchema.index({ uid: 1, imageId: 1 }, { unique: true })
AssistantImageSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const AssistantImageModel: Model<AssistantImageDoc> =
  (mongoose.models.AssistantImage as Model<AssistantImageDoc>) ||
  mongoose.model<AssistantImageDoc>('AssistantImage', AssistantImageSchema)
