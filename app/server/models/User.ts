import mongoose, { Schema, type Model } from 'mongoose'

export interface UserDoc {
  _id: string // firebase uid
  email: string | null
  name: string | null
  photo: string | null
  settings: {
    locale: string
    defaultDirection: string | null
  }
  fcmTokens: string[]
  telegramChatId: string | null
  newsletter: { email: boolean; telegram: boolean }
  discordId: string | null
  /** Last day without ads, derived from the approved donations (server/utils/adFreeStore.ts). */
  adFreeUntil: Date | null
  /** Notices before the period ends already claimed, `<until yyyy-mm-dd>:<30|3>`
   * (utils/adFreeReminders.ts, server/tasks/adfree/reminders.ts). */
  adFreeReminded: string[]
  /** Day (yyyy-mm-dd, UTC) whose Telegram summary was already claimed (server/tasks/telegram/summary.ts). */
  telegramSummaryDay: string | null
}

const UserSchema = new Schema<UserDoc>(
  {
    _id: { type: String }, // firebase uid
    email: { type: String, default: null },
    name: { type: String, default: null },
    photo: { type: String, default: null },
    settings: {
      locale: { type: String, default: 'es' },
      defaultDirection: { type: String, default: null },
    },
    fcmTokens: { type: [String], default: [] },
    telegramChatId: { type: String, default: null },
    newsletter: {
      email: { type: Boolean, default: false },
      telegram: { type: Boolean, default: false },
    },
    discordId: { type: String, default: null, index: true, sparse: true },
    adFreeUntil: { type: Date, default: null },
    adFreeReminded: { type: [String], default: undefined },
    telegramSummaryDay: { type: String, default: null },
  },
  { timestamps: true, _id: false }
)

export const UserModel: Model<UserDoc> =
  (mongoose.models.User as Model<UserDoc>) || mongoose.model<UserDoc>('User', UserSchema)
