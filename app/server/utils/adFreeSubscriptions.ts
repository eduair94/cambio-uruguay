// Monthly donations: asks the provider about one subscription order and applies the answer. Each
// charge becomes a donation of one month through applyProviderPayment, the same door as a one-off
// payment, so the period, the plan, the API keys and the notices follow the rules they always did.
// One path for the return page (confirm → reconcileOrder), the webhooks, the cancel button and the
// twice-daily check (server/tasks/adfree/subscriptions.ts). docs/app/SIN_PUBLICIDAD.md, «Aporte
// mensual».
import type { AdFreeOrderDoc } from '../models/AdFreeOrder'
import { AdFreeOrderModel } from '../models/AdFreeOrder'
import { AdFreeSubscriptionModel } from '../models/AdFreeSubscription'
import type { DonationStatus } from '../../utils/adFree'
import { applyProviderPayment } from './adFreeStore'
import {
  mapMpPayment,
  mapMpPreapproval,
  mapPpSubscription,
  mapPpSubscriptionTransaction,
  type ProviderSubscription,
} from './adFreeMapping'
import { connectDb } from './db'
import {
  cancelMpPreapproval,
  getMpPayment,
  mpConfigured,
  searchMpAuthorizedPayments,
  searchMpPreapprovals,
} from './mercadoPago'
import {
  cancelPpSubscription,
  getPpSubscription,
  listPpSubscriptionTransactions,
  ppConfigured,
} from './paypal'

export type SubscriptionOrder = Pick<
  AdFreeOrderDoc,
  '_id' | 'uid' | 'provider' | 'providerRef' | 'amount' | 'currency' | 'plan' | 'createdAt'
> & { founder?: boolean }

/** Store what the provider says about the subscription; never with a price other than the order's. */
async function saveSubscription(order: SubscriptionOrder, sub: ProviderSubscription) {
  if (Math.abs(sub.amount - order.amount) >= 0.005 || sub.currency !== order.currency) {
    console.warn('[ad-free] subscription does not match its order', { order: order._id })
    return false
  }
  await AdFreeSubscriptionModel.updateOne(
    { _id: sub.id },
    {
      $set: {
        status: sub.status,
        nextChargeAt: sub.nextChargeAt,
        checkedAt: new Date(),
      },
      $setOnInsert: {
        orderId: order._id,
        uid: order.uid,
        provider: order.provider,
        plan: order.plan,
        founder: order.founder === true,
        amount: order.amount,
        currency: order.currency,
      },
    },
    { upsert: true }
  )
  if (sub.status === 'cancelled') {
    await AdFreeSubscriptionModel.updateOne(
      { _id: sub.id, cancelledAt: null },
      { $set: { cancelledAt: new Date() } }
    )
  }
  return true
}

/**
 * The statuses of the charges that matched this subscription order, as the provider reports them
 * now; `pending` when the subscription is on but has not charged yet (the first charge can take
 * minutes at Mercado Pago).
 */
export async function reconcileSubscriptionOrder(
  order: SubscriptionOrder
): Promise<DonationStatus[]> {
  // A subscription order always has an account (checkout refuses one without) and a plan.
  if (!order.uid || !order.plan || !order.providerRef) return []
  const charge = { orderId: order._id, plan: order.plan }
  const statuses: DonationStatus[] = []
  let waiting = false

  if (order.provider === 'mercadopago' && mpConfigured()) {
    for (const raw of await searchMpPreapprovals(order.providerRef)) {
      const sub = mapMpPreapproval(raw)
      if (!sub || !(await saveSubscription(order, sub))) continue
      let charged = false
      for (const authorized of await searchMpAuthorizedPayments(String(raw.id))) {
        const paymentId = authorized?.payment?.id
        if (paymentId === undefined || paymentId === null) continue
        const payment = mapMpPayment(await getMpPayment(String(paymentId)), charge)
        if (!payment) continue
        if ((await applyProviderPayment(payment)).matched) {
          statuses.push(payment.status)
          charged = true
        }
      }
      if (!charged && (sub.status === 'active' || sub.status === 'pending')) waiting = true
    }
  } else if (order.provider === 'paypal' && ppConfigured()) {
    const raw = await getPpSubscription(order.providerRef)
    // Our own id travels as custom_id: a subscription that says otherwise is not this order's.
    if (raw?.custom_id && raw.custom_id !== order._id) {
      console.warn('[ad-free] paypal subscription for another order', { order: order._id })
      return []
    }
    const sub = mapPpSubscription(raw, order)
    // Created at checkout and never approved: nothing to keep, and nothing to show.
    if (sub && raw.status !== 'APPROVAL_PENDING' && (await saveSubscription(order, sub))) {
      const payer =
        typeof raw.subscriber?.email_address === 'string' ? raw.subscriber.email_address : null
      let charged = false
      for (const tx of await listPpSubscriptionTransactions(order.providerRef, order.createdAt)) {
        const payment = mapPpSubscriptionTransaction(tx, charge, payer)
        if (!payment) continue
        if ((await applyProviderPayment(payment)).matched) {
          statuses.push(payment.status)
          charged = true
        }
      }
      if (!charged && (sub.status === 'active' || sub.status === 'pending')) waiting = true
    }
  }
  if (waiting) statuses.push('pending')
  return statuses
}

const ORDER_FIELDS = {
  founder: 1,
  uid: 1,
  provider: 1,
  providerRef: 1,
  amount: 1,
  currency: 1,
  plan: 1,
  createdAt: 1,
} as const

/**
 * Cancels the account's subscription for this order at the provider, then reads it back. What was
 * already paid keeps its month. `not_found` for an order that is not this account's subscription.
 */
export async function cancelSubscription(
  uid: string,
  orderId: string
): Promise<'ok' | 'not_found'> {
  await connectDb()
  const subs = await AdFreeSubscriptionModel.find(
    { uid, orderId, status: { $ne: 'cancelled' } },
    { _id: 1, provider: 1 }
  ).lean()
  const order = await AdFreeOrderModel.findById(orderId, ORDER_FIELDS).lean()
  if (!subs.length || !order || order.uid !== uid) return 'not_found'
  for (const sub of subs) {
    const providerId = sub._id.slice(3)
    if (sub.provider === 'mercadopago') await cancelMpPreapproval(providerId)
    else await cancelPpSubscription(providerId)
  }
  await reconcileSubscriptionOrder(order)
  // The provider's answer can lag behind its own cancel: the person asked, so it is cancelled.
  await AdFreeSubscriptionModel.updateMany(
    { uid, orderId, status: { $ne: 'cancelled' } },
    { $set: { status: 'cancelled', cancelledAt: new Date() } }
  )
  return 'ok'
}

const PENDING_WINDOW_MS = 3 * 86_400_000
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/**
 * Every subscription that charges or may (active, paused, and pending ones from the last three
 * days) asked again: the safety net for a charge whose notification never arrived. Returns how
 * many orders were read.
 */
export async function reconcileAllSubscriptions(): Promise<{ checked: number; failed: number }> {
  await connectDb()
  const orderIds = await AdFreeSubscriptionModel.distinct('orderId', {
    $or: [
      { status: { $in: ['active', 'paused'] } },
      { status: 'pending', createdAt: { $gte: new Date(Date.now() - PENDING_WINDOW_MS) } },
    ],
  })
  // Recent monthly orders too: a subscription whose first notification never came is not stored yet.
  const recent = await AdFreeOrderModel.distinct('_id', {
    period: 'month',
    providerRef: { $ne: null },
    createdAt: { $gte: new Date(Date.now() - PENDING_WINDOW_MS) },
  })
  let checked = 0
  let failed = 0
  for (const orderId of new Set([...orderIds, ...recent].map(String))) {
    const order = await AdFreeOrderModel.findById(orderId, ORDER_FIELDS).lean()
    if (!order) continue
    try {
      await reconcileSubscriptionOrder(order)
      checked++
    } catch (error) {
      failed++
      console.warn(
        `[ad-free] subscription check ${order.provider} failed`,
        error instanceof Error ? error.message : error
      )
    }
    await sleep(300)
  }
  return { checked, failed }
}
