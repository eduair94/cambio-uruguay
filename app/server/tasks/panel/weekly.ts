// Nitro task, Mondays after currency-property-panel (14:51 UTC): the week of each panel that asked for
// it (docs/app/PROPERTY_PANEL.md). Both workers of the cluster run it: the day is claimed with one
// conditional write before the email, and given back when the email fails.
import { tierAtLeast } from '../../../utils/adFree'
import { panelPlanOf } from '../../../utils/propertyPanel'
import { panelWeeklyEmail } from '../../../utils/propertyPanelEmail'
import { PropertyPanelModel, type PropertyPanelDoc } from '../../models/PropertyPanel'
import { connectDb } from '../../utils/db'
import { leadAlertTier } from '../../utils/leadAlertAccess'
import { isMailerConfigured, sendMail } from '../../utils/mailer'
import { panelMeta } from '../../utils/propertyPanel'
import { panelWeek } from '../../utils/propertyPanelReply'

const MOST = 300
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
    const due = { weeklyEmail: { $ne: null }, weeklySentOn: { $ne: day } }
    const asked = await PropertyPanelModel.find(due)
      .select({ _id: 0, uid: 1, weeklyEmail: 1, weeklyToken: 1 })
      .limit(MOST)
      .lean<Asked[]>()
      .exec()
    const done = { sent: 0, skipped: 0, failed: 0 }
    for (const panel of asked) {
      const claimed = await PropertyPanelModel.findOneAndUpdate(
        { uid: panel.uid, ...due },
        { $set: { weeklySentOn: day } }
      )
      if (!claimed) continue
      try {
        done[(await send(panel, site)) ? 'sent' : 'skipped']++
      } catch (error) {
        done.failed++
        console.error('[panel:weekly] failed', String(error).slice(0, 200))
        await PropertyPanelModel.updateOne(
          { uid: panel.uid, weeklySentOn: day },
          { $set: { weeklySentOn: claimed.weeklySentOn ?? null } }
        )
      }
      await sleep(500)
    }
    return { result: done }
  },
})
