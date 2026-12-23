import mongoose, { Schema, type Model } from 'mongoose'

/**
 * One conversation of /asistente-ia in its owner's account (server/utils/assistantChats.ts). The
 * conversation itself is one string: nothing a client sends becomes a field or an operator here, and
 * the list never reads it.
 */
export interface AssistantChatDoc {
  uid: string
  /** Made by the client, so a chat started without an account joins it once. Unique per account. */
  chatId: string
  title: string
  renamedAt: number
  startedAt: number
  activityAt: number
  /** Goes up with every write: how a device knows its copy is level. */
  rev: number
  body: string
  /** The pictures its questions name (server/models/AssistantImage.ts). */
  images: string[]
  /** Deleted by the visitor. The row stays, empty, so a device that was offline does not revive it. */
  deletedAt: number | null
  expiresAt: Date
}

const AssistantChatSchema = new Schema<AssistantChatDoc>({
  uid: { type: String, required: true },
  chatId: { type: String, required: true },
  title: { type: String, default: '' },
  renamedAt: { type: Number, default: 0 },
  startedAt: { type: Number, default: 0 },
  activityAt: { type: Number, default: 0 },
  rev: { type: Number, default: 1 },
  body: { type: String, default: '' },
  images: { type: [String], default: [] },
  deletedAt: { type: Number, default: null },
  expiresAt: { type: Date, required: true },
})
AssistantChatSchema.index({ uid: 1, chatId: 1 }, { unique: true })
AssistantChatSchema.index({ uid: 1, deletedAt: 1, activityAt: -1 })
AssistantChatSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const AssistantChatModel: Model<AssistantChatDoc> =
  (mongoose.models.AssistantChat as Model<AssistantChatDoc>) ||
  mongoose.model<AssistantChatDoc>('AssistantChat', AssistantChatSchema)
