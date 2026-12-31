// Nitro task, Mondays after currency-property-panel (14:51 UTC): the week of each panel that asked for
// it (docs/app/PROPERTY_PANEL.md). Both workers of the cluster run it: each panel is taken with one
// conditional write, and marked only once its email left.
import { tierAtLeast } from '../../../utils/adFree'
import { panelPlanOf } from '../../../utils/propertyPanel'
import { panelWeeklyEmail } from '../../../utils/propertyPanelEmail'
import { PropertyPanelModel, type PropertyPanelDoc } from '../../models/PropertyPanel'
import { connectDb } from '../../utils/db'
import { leadAlertTier } from '../../utils/leadAlertAccess'
import { isMailerConfigured, sendMail } from '../../utils/mailer'
import { panelMeta } from '../../utils/propertyPanel'
import { panelWeek } from '../../utils/propertyPanelReply'

/** How long a panel is of the worker that took it. Shorter than the time between the two runs. */
const LEASE_MS = 10 * 60_000
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

type Asked = Required<Pick<PropertyPanelDoc, 'uid' | 'weeklyToken'>> & { weeklyEmail: string }

/** False when there is nothing to send: the plan ended, or nothing followed is published. */
async function send(panel: Asked, site: string): Promise<boolean> {
  // The address was verified when it was stored (server/api/me/panel/semanal.post.ts).
  const tier = await leadAlertTier(panel.uid, { email: panel.weeklyEmail, emailVerified: true })
  if (!tierAtLeast(tier, 'completo')) return false
  const week = await panelWeek(panel.uid, panelPlanOf(tier))
  if (!week) return false
  const unsubscribe = `${site}/api/property-panel/baja?token=${panel.weeklyToken}`
  await sendMail({
    to: panel.weeklyEmail,
    ...panelWeeklyEmail(week, { site, unsubscribe }),
    listUnsubscribeUrl: unsubscribe,
  })
  return true
}

export default defineTask({
  meta: { name: 'panel:weekly', description: 'Weekly email of the panel of owners and agencies' },
  async run() {
    if (!isMailerConfigured()) return { result: 'mailer-off' }
    await connectDb()
    const meta = await panelMeta()
    // The figures of last week are not news.
    if (!meta || Date.now() - Date.parse(meta.generatedAt) > 36 * 3_600_000) {
      console.error('[panel:weekly] the data of the panel is old: nothing sent')
      return { result: 'stale' }
    }
    const site = String(useRuntimeConfig().public.siteUrl || 'https://cambio-uruguay.com').replace(
      /\/$/,
      ''
    )
    const day = new Date().toISOString().slice(0, 10)
    const free = new Date(Date.now() - LEASE_MS)
    /** The next one nobody has taken, with its address of now. Each run tries a panel once. */
    const take = () =>
      PropertyPanelModel.findOneAndUpdate(
        {
          weeklyEmail: { $ne: null },
          weeklySentOn: { $ne: day },
          $or: [{ weeklyClaimedAt: null }, { weeklyClaimedAt: { $lt: free } }],
        },
        { $set: { weeklyClaimedAt: new Date() } },
        { returnDocument: 'after' }
      )
        .select({ _id: 0, uid: 1, weeklyEmail: 1, weeklyToken: 1 })
        .lean<Asked>()
        .exec()
    const done = { sent: 0, skipped: 0, failed: 0 }
    let failedInARow = 0
    for (let panel = await take(); panel; panel = await take()) {
      try {
        const sent = await send(panel, site)
        await PropertyPanelModel.updateOne({ uid: panel.uid }, { $set: { weeklySentOn: day } })
        done[sent ? 'sent' : 'skipped']++
        failedInARow = 0
      } catch (error) {
        // Not marked: the run two hours later tries it again.
        done.failed++
        console.error('[panel:weekly] failed', String(error).slice(0, 200))
        if (++failedInARow === 5) break
      }
      await sleep(500)
    }
    return { result: done }
  },
})
