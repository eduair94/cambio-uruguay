import { connectDb } from '../../utils/db'
import { AlertModel } from '../../models/Alert'
import { UserModel } from '../../models/User'
import { fetchCurrentRates, bestRateFor } from '../../utils/rates'
import { sendPush } from '../../utils/push'
import { sendMail } from '../../utils/mailer'
import { sendTelegram } from '../../utils/telegram'
import { adminAuth } from '../../utils/firebaseAdmin'
import { runAlertsCheck } from '../../utils/alertRunner'
import { rateAlertUnsubscribeToken } from '../../utils/rateAlertUnsubscribe'
import { rateAlertEmail } from '../../../utils/transactionalEmails'

const ORIGIN = 'https://cambio-uruguay.com'

export default defineTask({
  meta: { name: 'alerts:check', description: 'Evaluate rate alerts and notify (push + email)' },
  async run() {
    await connectDb()
    const result = await runAlertsCheck({
      // `+guestEmail`: una alerta sin cuenta trae su correo confirmado (server/utils/guestAlerts.ts).
      loadActiveAlerts: () => AlertModel.find({ active: true }).select('+guestEmail').lean().exec(),
      fetchRates: () => fetchCurrentRates(),
      bestRate: (rows, currency, kind, origin) => bestRateFor(rows, currency, kind, origin),
      getUserContacts: async (uid, alert) => {
        // Sin cuenta: el correo lo probó la persona con el enlace de la doble confirmación.
        if (alert?.guestEmail)
          return { email: alert.guestEmail, fcmTokens: [], telegramChatId: null }
        const u = await UserModel.findById(uid).lean().exec()
        // users.email is copied from the session whether Firebase verified it or not, and an
        // email/password account can be opened with anyone's address: mail only a verified one
        // (privacy audit, 2026-11-08). The search alerts already did (rentalAlertDelivery.ts).
        const account = u?.email
          ? await adminAuth()
              .getUser(uid)
              .catch(() => null)
          : null
        return {
          email: account?.emailVerified && !account.disabled ? (u?.email ?? null) : null,
          fcmTokens: u?.fcmTokens ?? [],
          telegramChatId: u?.telegramChatId ?? null,
        }
      },
      persistAlert: async (id, patch) => {
        await AlertModel.updateOne({ _id: id }, { $set: patch })
      },
      // Reclamo atómico: sólo la instancia que la desarma la envía (cluster ×2, dos tareas a la vez).
      claimAlert: async (id, at) =>
        (
          await AlertModel.updateOne(
            { _id: id, armed: true },
            { $set: { armed: false, lastFiredAt: at } }
          )
        ).modifiedCount === 1,
      pruneTokens: async (uid, tokens) => {
        await UserModel.updateOne({ _id: uid }, { $pull: { fcmTokens: { $in: tokens } } })
      },
      push: sendPush,
      // One-click unsubscribe for this alert (privacy audit, 2026-11-08): a visible link and, via
      // listUnsubscribeUrl, the List-Unsubscribe / List-Unsubscribe-Post headers. If the token
      // cannot be read the email still goes out, with the account link only.
      email: async (to, subject, text, alertId, guest) => {
        const token = await rateAlertUnsubscribeToken(alertId).catch(() => null)
        const cancelUrl = token ? `${ORIGIN}/api/alerts/unsubscribe?token=${token}` : null
        const mail = rateAlertEmail({
          subject,
          body: text,
          // Una alerta sin cuenta no tiene panel: el botón va a la cotización.
          accountUrl: guest ? `${ORIGIN}/dolar-hoy` : `${ORIGIN}/cuenta?tab=alerts`,
          cancelUrl,
          guest,
        })
        await sendMail({
          to,
          ...mail,
          ...(cancelUrl ? { listUnsubscribeUrl: cancelUrl } : {}),
        })
      },
      telegram: sendTelegram,
      now: Date.now(),
    })
    return { result }
  },
})
