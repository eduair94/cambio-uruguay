// Tarea Nitro, una vez por día: los tres correos de servicio del aporte sin anuncios
// (utils/adFreeReminders.ts, docs/app/USUARIOS_Y_APORTES.md).
//   1. Antes de que venza el período: 30 y 3 días antes de `adFreeUntil`. El aporte no se renueva
//      solo; sin este aviso el lector se entera cuando vuelven los anuncios.
//   2. El pago que no se completó: UN correo, sólo a quien marcó la casilla al pagar.
//   3. El pago hecho sin cuenta que nadie activó: UN correo a la dirección que informó el medio de pago.
// La app corre en pm2 cluster ×2 y la tarea se dispara en los dos workers: cada envío se reclama
// antes con una escritura condicional, así que nadie recibe dos. Si el envío falla se devuelve el
// reclamo y la corrida de mañana lo reintenta.
import { AdFreeDonationModel } from '../../models/AdFreeDonation'
import { AdFreeOrderModel } from '../../models/AdFreeOrder'
import { AdFreeSubscriptionModel } from '../../models/AdFreeSubscription'
import { UserModel } from '../../models/User'
import { formatAdFreeAmount } from '../../../utils/adFree'
import {
  daysLeft,
  reminderKeysToClaim,
  reminderStageFor,
  unpaidWindow,
  ACTIVATE_MAX_AGE_MS,
  ACTIVATE_MIN_AGE_MS,
} from '../../../utils/adFreeReminders'
import {
  adFreeActivateEmail,
  adFreeExpiryEmail,
  adFreeUnpaidEmail,
} from '../../../utils/transactionalEmails'
import { dateEs } from '../../utils/adFreeStore'
import { connectDb } from '../../utils/db'
import { isMailerConfigured, sendMail } from '../../utils/mailer'

const MAX_PER_RUN = 200
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

async function expiryNotices(now: Date, pageUrl: string): Promise<number> {
  const due = await UserModel.find(
    {
      adFreeUntil: { $gt: now, $lte: new Date(now.getTime() + 30 * 86_400_000) },
      email: { $type: 'string', $ne: '' },
    },
    { _id: 1, email: 1, adFreeUntil: 1 }
  )
    .limit(MAX_PER_RUN)
    .lean()
  // A monthly donor's period always ends within a month and renews itself: nothing to warn about
  // while the subscription charges.
  const paying = new Set(
    await AdFreeSubscriptionModel.distinct('uid', {
      uid: { $in: due.map(u => u._id) },
      status: 'active',
    })
  )
  let sent = 0
  for (const user of due) {
    if (paying.has(user._id)) continue
    const until = new Date(user.adFreeUntil as Date)
    const stage = reminderStageFor(until, now)
    if (!stage) continue
    const keys = reminderKeysToClaim(until, stage)
    // The claim: only the worker that adds this notice's key sends it.
    const claimed = await UserModel.updateOne(
      { _id: user._id, adFreeUntil: user.adFreeUntil, adFreeReminded: { $ne: keys[0] } },
      { $addToSet: { adFreeReminded: { $each: keys } } }
    )
    if (claimed.modifiedCount !== 1) continue
    try {
      await sendMail({
        to: user.email as string,
        ...adFreeExpiryEmail({ until: dateEs(until), daysLeft: daysLeft(until, now), pageUrl }),
      })
      sent++
    } catch (error) {
      console.warn('[ad-free] expiry notice failed', error instanceof Error ? error.message : error)
      await UserModel.updateOne({ _id: user._id }, { $pullAll: { adFreeReminded: keys } })
    }
    await sleep(500)
  }
  return sent
}

async function unpaidNotices(now: Date, pageUrl: string): Promise<number> {
  const { from, to } = unpaidWindow(now)
  const orders = await AdFreeOrderModel.find(
    {
      remindIfUnpaid: true,
      unpaidRemindedAt: null,
      uid: { $ne: null },
      createdAt: { $gte: from, $lte: to },
    },
    { _id: 1, uid: 1, amount: 1, currency: 1, provider: 1, createdAt: 1 }
  )
    .limit(MAX_PER_RUN)
    .lean()
  let sent = 0
  for (const order of orders) {
    // Nothing to say when this order has a payment on its way or approved, or when the person
    // paid another way since (a second order, the other provider).
    const [ownPayment, paidSince] = await Promise.all([
      AdFreeDonationModel.exists({ orderId: order._id, status: { $in: ['approved', 'pending'] } }),
      AdFreeDonationModel.exists({
        uid: order.uid,
        status: { $in: ['approved', 'pending'] },
        createdAt: { $gte: order.createdAt },
      }),
    ])
    const claimed = await AdFreeOrderModel.updateOne(
      { _id: order._id, unpaidRemindedAt: null },
      { $set: { unpaidRemindedAt: now } }
    )
    if (claimed.modifiedCount !== 1 || ownPayment || paidSince) continue
    const user = await UserModel.findById(order.uid, { email: 1 }).lean()
    if (!user?.email) continue
    try {
      await sendMail({
        to: user.email,
        ...adFreeUnpaidEmail({
          amount: formatAdFreeAmount(order.amount, order.currency),
          provider: order.provider === 'mercadopago' ? 'Mercado Pago' : 'PayPal',
          pageUrl,
        }),
      })
      sent++
    } catch (error) {
      console.warn('[ad-free] unpaid notice failed', error instanceof Error ? error.message : error)
      await AdFreeOrderModel.updateOne({ _id: order._id }, { $set: { unpaidRemindedAt: null } })
    }
    await sleep(500)
  }
  return sent
}

/** Money received and nothing given for it: a guest payment that no account claimed. */
async function activateNotices(now: Date, pageUrl: string): Promise<number> {
  const paid = await AdFreeDonationModel.find(
    {
      uid: null,
      payerEmail: { $type: 'string', $ne: '' },
      status: 'approved',
      approvedAt: {
        $gte: new Date(now.getTime() - ACTIVATE_MAX_AGE_MS),
        $lte: new Date(now.getTime() - ACTIVATE_MIN_AGE_MS),
      },
    },
    { orderId: 1, payerEmail: 1, amount: 1, currency: 1, provider: 1 }
  )
    .sort({ approvedAt: -1 })
    .limit(MAX_PER_RUN)
    .lean()
  let sent = 0
  // One sign-in activates everything paid with an address: one email, however many payments.
  const written = new Set<string>()
  for (const donation of paid) {
    const email = donation.payerEmail as string
    // Before the claim: the worker that loses it must not take the payer's next payment.
    if (written.has(email)) continue
    written.add(email)
    // The same «one email per order» mark as the unpaid notice: an order gets one or the other.
    const claimed = await AdFreeOrderModel.updateOne(
      { _id: donation.orderId, uid: null, unpaidRemindedAt: null },
      { $set: { unpaidRemindedAt: now } }
    )
    if (claimed.modifiedCount !== 1) continue
    try {
      await sendMail({
        to: email,
        ...adFreeActivateEmail({
          amount: formatAdFreeAmount(donation.amount, donation.currency),
          provider: donation.provider === 'mercadopago' ? 'Mercado Pago' : 'PayPal',
          email,
          // With the order the page asks to sign in; without it, it offers to pay again.
          pageUrl: `${pageUrl}?orden=${donation.orderId}`,
        }),
      })
      sent++
    } catch (error) {
      console.warn(
        '[ad-free] activate notice failed',
        error instanceof Error ? error.message : error
      )
      await AdFreeOrderModel.updateOne(
        { _id: donation.orderId },
        { $set: { unpaidRemindedAt: null } }
      )
    }
    await sleep(500)
  }
  return sent
}

export default defineTask({
  meta: {
    name: 'adfree:reminders',
    description:
      'Email the notices before an ad-free period ends, the one unpaid-order notice and the one for a guest payment nobody activated',
  },
  async run() {
    if (!isMailerConfigured()) return { result: 'mailer-off' }
    const site = String(useRuntimeConfig().public.siteUrl || 'https://cambio-uruguay.com').replace(
      /\/$/,
      ''
    )
    const pageUrl = `${site}/cuenta/sin-publicidad`
    await connectDb()
    const now = new Date()
    const expiry = await expiryNotices(now, pageUrl)
    const unpaid = await unpaidNotices(now, pageUrl)
    const activate = await activateNotices(now, pageUrl)
    return { result: { expiry, unpaid, activate } }
  },
})
