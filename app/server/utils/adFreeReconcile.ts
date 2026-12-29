// Asks the provider what happened to an order and applies the answer. One path for the return
// page (confirm), the account summary (the fallback when a webhook never arrives) and PayPal's
// "approved but never came back" webhook.
import type { AdFreeOrderDoc } from '../models/AdFreeOrder'
import { AdFreeDonationModel } from '../models/AdFreeDonation'
import { AdFreeOrderModel } from '../models/AdFreeOrder'
import type { DonationStatus } from '../../utils/adFree'
import { applyProviderPayment } from './adFreeStore'
import { bestDonationStatus, mapMpPayment, mapPpCapture } from './adFreeMapping'
import { reconcileSubscriptionOrder, type SubscriptionOrder } from './adFreeSubscriptions'
import { getMpPayment, mpConfigured, searchMpPayments } from './mercadoPago'
import { ppConfigured, reconcilePpOrder } from './paypal'

export type ReconcilableOrder = SubscriptionOrder & Pick<AdFreeOrderDoc, 'period'>

/** What every caller of reconcileOrder reads of an order. */
export const RECONCILE_FIELDS = {
  uid: 1,
  provider: 1,
  providerRef: 1,
  amount: 1,
  currency: 1,
  plan: 1,
  period: 1,
  founder: 1,
  createdAt: 1,
} as const

/** The statuses of the payments that matched this order, as the provider reports them now. */
export async function reconcileOrder(order: ReconcilableOrder): Promise<DonationStatus[]> {
  const statuses: DonationStatus[] = []
  await AdFreeOrderModel.updateOne({ _id: order._id }, { $set: { checkedAt: new Date() } })
  // A monthly order is a subscription: its charges come from the subscription, not from the order.
  if (order.period === 'month') return reconcileSubscriptionOrder(order)
  if (order.provider === 'mercadopago' && mpConfigured()) {
    for (const found of await searchMpPayments(order._id)) {
      // The search index can lag behind the payment (an approval shown after its refund): read
      // each one by id, which is what the webhook reads too.
      const raw = await getMpPayment(String(found.id)).catch(() => found)
      const payment = mapMpPayment(raw)
      if (!payment) continue
      if ((await applyProviderPayment(payment)).matched) statuses.push(payment.status)
    }
  } else if (order.provider === 'paypal' && ppConfigured() && order.providerRef) {
    const { captures, customId, declined, payerEmail } = await reconcilePpOrder(
      order.providerRef,
      order._id
    )
    if (declined) statuses.push('rejected')
    for (const raw of captures) {
      const payment = mapPpCapture(raw, customId ?? order._id, payerEmail)
      if (!payment) continue
      if ((await applyProviderPayment(payment)).matched) statuses.push(payment.status)
    }
  }
  return statuses
}

/**
 * What an order's payments add up to. For a card order the ledger speaks last: the charge's own answer
 * and the webhook write there, and the provider's search may not list the payment yet.
 */
export async function chargedStatus(
  order: ReconcilableOrder & Pick<AdFreeOrderDoc, 'method'>
): Promise<DonationStatus | 'none'> {
  if (order.method !== 'card') return bestDonationStatus(await reconcileOrder(order))
  const ledger = async () =>
    bestDonationStatus(
      (await AdFreeDonationModel.find({ orderId: order._id }, { status: 1 }).lean()).map(
        d => d.status
      )
    )
  const known = await ledger()
  if (known === 'approved') return known
  await reconcileOrder(order)
  return ledger()
}

/**
 * The answer for whoever asks about an order. A card order with a charge nobody answered is
 * `unknown`, never «rejected» because of an earlier attempt. The lock is read BEFORE the payments: it
 * is freed after they are written, so a free lock means they are all there.
 */
export async function orderStatus(
  order: ReconcilableOrder & Pick<AdFreeOrderDoc, 'method'>
): Promise<DonationStatus | 'none' | 'unknown'> {
  if (order.method !== 'card') return chargedStatus(order)
  const now = await AdFreeOrderModel.findById(order._id, {
    cardLockedUntil: 1,
    cardAttempts: 1,
  }).lean()
  const status = await chargedStatus(order)
  if (status === 'approved' || status === 'pending') return status
  if (now?.cardLockedUntil && now.cardLockedUntil.getTime() > Date.now()) return 'unknown'
  // Tried, answered and nothing in the ledger: Mercado Pago refused the request itself.
  return status === 'none' && now?.cardAttempts ? 'rejected' : status
}

const RECENT_MS = 3 * 86_400_000
const RECHECK_MS = 2 * 60_000
const SETTLED: DonationStatus[] = ['approved', 'refunded', 'charged_back']

/**
 * The fallback for a webhook that never came (a cash payment credited days later, a provider
 * outage): the account's recent orders that have no settled payment yet are asked again, at most
 * every two minutes each. Most accounts have no order at all, so this is one indexed query.
 */
export async function reconcileRecentOrders(uid: string): Promise<void> {
  const now = Date.now()
  const orders = await AdFreeOrderModel.find(
    {
      uid,
      createdAt: { $gte: new Date(now - RECENT_MS) },
      $and: [
        // A card order has no provider page: it is worth asking about once a charge was tried.
        { $or: [{ providerRef: { $ne: null } }, { cardAttempts: { $gt: 0 } }] },
        { $or: [{ checkedAt: null }, { checkedAt: { $lt: new Date(now - RECHECK_MS) } }] },
      ],
    },
    RECONCILE_FIELDS
  )
    .sort({ createdAt: -1 })
    .limit(3)
    .lean()
  for (const order of orders) {
    const settled = await AdFreeDonationModel.exists({
      orderId: order._id,
      status: { $in: SETTLED },
    })
    if (settled) continue
    try {
      await reconcileOrder(order)
    } catch (error) {
      console.warn(
        `[ad-free] fallback reconcile ${order.provider} failed`,
        error instanceof Error ? error.message : error
      )
    }
  }
}
