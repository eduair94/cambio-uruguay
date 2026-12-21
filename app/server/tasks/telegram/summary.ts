import { connectDb } from '../../utils/db'
import { UserModel } from '../../models/User'
import { FavoriteModel } from '../../models/Favorite'
import { fetchCurrentRates } from '../../utils/rates'
import { sendTelegram } from '../../utils/telegram'
import { buildSummary } from '../../utils/telegramSummary'
import { claimSummary, releaseSummary, summaryDay } from '../../utils/telegramSummaryClaim'

export default defineTask({
  meta: {
    name: 'telegram:summary',
    description: 'Daily personalized Telegram summary for linked users',
  },
  async run() {
    await connectDb()
    const users = await UserModel.find({ telegramChatId: { $ne: null } })
      .lean()
      .exec()
    if (!users.length) return { result: { sent: 0 } }
    const rates = await fetchCurrentRates().catch(() => [])
    const day = summaryDay()
    let sent = 0
    let skipped = 0
    for (const u of users as any[]) {
      // Two workers run this task at the same minute: only the one that claims the day sends.
      if (!(await claimSummary(UserModel, u._id, day))) {
        skipped++
        continue
      }
      const favs = await FavoriteModel.find({ uid: u._id }).lean().exec()
      const ok = await sendTelegram(u.telegramChatId, buildSummary(favs as any, rates))
      if (ok) sent++
      else await releaseSummary(UserModel, u._id, day, u.telegramSummaryDay ?? null)
    }
    return { result: { sent, skipped } }
  },
})
