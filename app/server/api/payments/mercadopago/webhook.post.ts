// Mercado Pago notifications for the ad-free donation. The notification is only a hint: the
// payment is read back with our own token, and that answer is what gets applied. So a delivery is
// never refused for its signature: Mercado Pago retries a refused one every 15 minutes for days,
// and some deliveries carry an `x-signature` that cannot be validated with the app secret (the IPN
// format, which `mpNotificationUrl` already asks it not to send). A bad signature is logged.
// A monthly donation's notifications (subscription_preapproval, subscription_authorized_payment)
// point to the subscription, whose plan was made for one order: that order is read again whole.
import { AdFreeOrderModel } from '../../../models/AdFreeOrder'
import { applyProviderPayment } from '../../../utils/adFreeStore'
import {
  mapMpPayment,
  mpNotificationPaymentId,
  mpSubscriptionNotification,
  verifyMpSignature,
} from '../../../utils/adFreeMapping'
import { RECONCILE_FIELDS, reconcileOrder } from '../../../utils/adFreeReconcile'
import { connectDb } from '../../../utils/db'
import {
  getMpAuthorizedPayment,
  getMpPayment,
  getMpPreapproval,
  mpConfigured,
} from '../../../utils/mercadoPago'

/** The subscription order a preapproval or one of its charges belongs to, read again. */
async function reconcileSubscription(kind: 'preapproval' | 'authorized_payment', id: string) {
  const preapprovalId =
    kind === 'preapproval' ? id : String((await getMpAuthorizedPayment(id))?.preapproval_id ?? '')
  if (!preapprovalId) return
  const planId = (await getMpPreapproval(preapprovalId))?.preapproval_plan_id
  if (typeof planId !== 'string' || !planId) return
  await connectDb()
  const order = await AdFreeOrderModel.findOne(
    { provider: 'mercadopago', period: 'month', providerRef: planId },
    RECONCILE_FIELDS
  ).lean()
  if (order) await reconcileOrder(order)
}

export default defineEventHandler(async event => {
  setResponseHeader(event, 'cache-control', 'no-store')
  if (!mpConfigured()) {
    throw createError({ statusCode: 503, statusMessage: 'Not configured' })
  }
  const query = getQuery(event) as Record<string, unknown>
  const body = await readBody(event).catch(() => null)
  const paymentId = mpNotificationPaymentId(query, body)
  const subscription = paymentId ? null : mpSubscriptionNotification(query, body)
  // Anything else (merchant orders, plans, tests from the panel) is acknowledged.
  if (!paymentId && !subscription) return { ok: true }

  const xSignature = getHeader(event, 'x-signature') ?? null
  const secret =
    (useRuntimeConfig().adFree as { mercadopagoWebhookSecret?: string })
      ?.mercadopagoWebhookSecret ?? ''
  if (xSignature && secret) {
    const dataId =
      typeof query['data.id'] === 'string' ? query['data.id'] : (paymentId ?? subscription!.id)
    const ok = verifyMpSignature({
      xSignature,
      xRequestId: getHeader(event, 'x-request-id') ?? null,
      dataId,
      secret,
    })
    if (!ok) console.warn('[ad-free] mercadopago notification with an unverifiable signature')
  }

  try {
    if (subscription) {
      await reconcileSubscription(subscription.kind, subscription.id)
    } else if (paymentId) {
      // A subscription's charge carries no reference of ours: mapMpPayment ignores it, and its
      // subscription_authorized_payment notification (or the twice-daily check) applies it.
      const payment = mapMpPayment(await getMpPayment(paymentId))
      if (payment) await applyProviderPayment(payment)
    }
  } catch (error) {
    // A non-2xx makes Mercado Pago retry later, which is what a failed read needs.
    console.warn(
      '[ad-free] mercadopago webhook failed',
      error instanceof Error ? error.message : error
    )
    throw createError({ statusCode: 500, statusMessage: 'Retry later' })
  }
  return { ok: true }
})
