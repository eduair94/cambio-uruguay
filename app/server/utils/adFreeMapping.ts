// What Mercado Pago and PayPal say about a payment, read into one shape, plus the checks that
// decide whether to believe it. Pure (node:crypto only), so it is tested without a network:
// tests/unit/adFreePayments.test.ts.
import { createHmac, timingSafeEqual } from 'node:crypto'
import type { AdFreeCurrency, AdFreePlan, AdFreeProvider, DonationStatus } from '../../utils/adFree'
import type { SubscriptionStatus } from '../models/AdFreeSubscription'

export interface ProviderPayment {
  /** `mp:<paymentId>` / `pp:<captureId>`: the donation's id. */
  id: string
  orderId: string
  provider: AdFreeProvider
  amount: number
  currency: AdFreeCurrency
  status: DonationStatus
  statusDetail: string | null
  approvedAt: Date | null
  /** The payer's address if the provider says it (lowercased), for claiming a guest order. */
  payerEmail?: string | null
  /** A monthly charge of a subscription: one month of `plan` (utils/adFree.ts, computeAdFreeUntil). */
  months?: 1
  plan?: AdFreePlan
}

/** What a subscription charge carries on top of the payment: its order, one month, its plan. */
export interface SubscriptionCharge {
  orderId: string
  plan: AdFreePlan
}

export function emailOf(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const email = raw.trim().toLowerCase()
  // The newsletter's pattern: no two quantifiers that can trade characters (no backtracking).
  return email.length <= 254 && /^[^\s@]+@[^\s@][^\s.@]*\.[^\s@]+$/.test(email) ? email : null
}

const MP_STATUS: Record<string, DonationStatus> = {
  approved: 'approved',
  pending: 'pending',
  in_process: 'pending',
  authorized: 'pending',
  // A dispute is open but the money is still ours: keep the period until it ends in charged_back.
  in_mediation: 'approved',
  rejected: 'rejected',
  cancelled: 'cancelled',
  refunded: 'refunded',
  charged_back: 'charged_back',
}

const PP_STATUS: Record<string, DonationStatus> = {
  COMPLETED: 'approved',
  PENDING: 'pending',
  DECLINED: 'rejected',
  FAILED: 'rejected',
  REFUNDED: 'refunded',
  // Part of it was given back on request; what is left still pays for the period.
  PARTIALLY_REFUNDED: 'approved',
  REVERSED: 'charged_back',
}

function currencyOf(raw: unknown): AdFreeCurrency | null {
  return raw === 'UYU' || raw === 'USD' ? raw : null
}

function dateOf(raw: unknown): Date | null {
  if (typeof raw !== 'string' || !raw) return null
  const d = new Date(raw)
  return Number.isNaN(d.getTime()) ? null : d
}

/**
 * A Mercado Pago payment. A subscription's charge carries no reference of ours (the plan was made
 * per order, the reference is the plan's): `charge` gives it its order and marks it a month.
 */
export function mapMpPayment(
  raw: Record<string, any> | null | undefined,
  charge?: SubscriptionCharge
): ProviderPayment | null {
  if (!raw || raw.id === undefined || raw.id === null) return null
  const orderId =
    charge?.orderId ?? (typeof raw.external_reference === 'string' ? raw.external_reference : '')
  let status = MP_STATUS[String(raw.status)]
  // A chargeback the seller won ("reimbursed") gives the money back to us: the period stands.
  if (status === 'charged_back' && raw.status_detail === 'reimbursed') status = 'approved'
  const currency = currencyOf(raw.currency_id)
  const amount = Number(raw.transaction_amount)
  if (!orderId || !status || !currency || !Number.isFinite(amount)) return null
  return {
    id: `mp:${raw.id}`,
    orderId,
    provider: 'mercadopago',
    amount,
    currency,
    status,
    statusDetail: typeof raw.status_detail === 'string' ? raw.status_detail : null,
    approvedAt: dateOf(raw.date_approved),
    payerEmail: emailOf(raw.payer?.email),
    ...(charge ? { months: 1 as const, plan: charge.plan } : {}),
  }
}

export function mapPpCapture(
  raw: Record<string, any> | null | undefined,
  fallbackOrderId?: string,
  payerEmail?: string | null
): ProviderPayment | null {
  if (!raw || typeof raw.id !== 'string' || !raw.id) return null
  const orderId =
    typeof raw.custom_id === 'string' && raw.custom_id ? raw.custom_id : fallbackOrderId
  const status = PP_STATUS[String(raw.status)]
  const currency = currencyOf(raw.amount?.currency_code)
  const amount = Number(raw.amount?.value)
  if (!orderId || !status || !currency || !Number.isFinite(amount)) return null
  const reason = raw.status_details?.reason
  return {
    id: `pp:${raw.id}`,
    orderId,
    provider: 'paypal',
    amount,
    currency,
    status,
    statusDetail: typeof reason === 'string' ? reason : null,
    // A capture can sit PENDING for days: the period starts when it completed (its last update).
    approvedAt: status === 'approved' ? (dateOf(raw.update_time) ?? dateOf(raw.create_time)) : null,
    // A capture does not carry the payer: the order does (reconcilePpOrder passes it).
    payerEmail: emailOf(payerEmail),
  }
}

// ── Subscriptions ───────────────────────────────────────────────────────────────────────────

const MP_SUBSCRIPTION_STATUS: Record<string, SubscriptionStatus> = {
  pending: 'pending',
  authorized: 'active',
  paused: 'paused',
  cancelled: 'cancelled',
}

const PP_SUBSCRIPTION_STATUS: Record<string, SubscriptionStatus> = {
  APPROVAL_PENDING: 'pending',
  APPROVED: 'pending',
  ACTIVE: 'active',
  SUSPENDED: 'paused',
  CANCELLED: 'cancelled',
  EXPIRED: 'cancelled',
}

export interface ProviderSubscription {
  /** `mp:<preapprovalId>` / `pp:<subscriptionId>`. */
  id: string
  status: SubscriptionStatus
  amount: number
  currency: AdFreeCurrency
  nextChargeAt: Date | null
}

/** A Mercado Pago preapproval (the subscription a payer made from our plan). */
export function mapMpPreapproval(
  raw: Record<string, any> | null | undefined
): ProviderSubscription | null {
  if (!raw || typeof raw.id !== 'string' || !raw.id) return null
  const status = MP_SUBSCRIPTION_STATUS[String(raw.status)]
  const currency = currencyOf(raw.auto_recurring?.currency_id)
  const amount = Number(raw.auto_recurring?.transaction_amount)
  if (!status || !currency || !Number.isFinite(amount)) return null
  return {
    id: `mp:${raw.id}`,
    status,
    amount,
    currency,
    nextChargeAt: dateOf(raw.next_payment_date),
  }
}

/** A PayPal subscription; its amount is the plan's, so the caller passes what the order asked. */
export function mapPpSubscription(
  raw: Record<string, any> | null | undefined,
  order: { amount: number; currency: AdFreeCurrency }
): ProviderSubscription | null {
  if (!raw || typeof raw.id !== 'string' || !raw.id) return null
  const status = PP_SUBSCRIPTION_STATUS[String(raw.status)]
  if (!status) return null
  return {
    id: `pp:${raw.id}`,
    status,
    amount: order.amount,
    currency: order.currency,
    nextChargeAt: dateOf(raw.billing_info?.next_billing_time),
  }
}

/**
 * One transaction of a PayPal subscription (`GET /v1/billing/subscriptions/<id>/transactions`): a
 * monthly charge. Its id is the sale's, so a refund of that sale lands on the same donation.
 */
export function mapPpSubscriptionTransaction(
  raw: Record<string, any> | null | undefined,
  charge: SubscriptionCharge,
  payerEmail?: string | null
): ProviderPayment | null {
  if (!raw || typeof raw.id !== 'string' || !raw.id) return null
  const status = PP_STATUS[String(raw.status)]
  const gross = raw.amount_with_breakdown?.gross_amount
  const currency = currencyOf(gross?.currency_code)
  const amount = Number(gross?.value)
  if (!status || !currency || !Number.isFinite(amount)) return null
  return {
    id: `pp:${raw.id}`,
    orderId: charge.orderId,
    provider: 'paypal',
    amount,
    currency,
    status,
    statusDetail: null,
    approvedAt: status === 'approved' ? dateOf(raw.time) : null,
    payerEmail: emailOf(payerEmail),
    months: 1,
    plan: charge.plan,
  }
}

/** A field of a notification as text. Anybody can post one: an object there is nothing, not an error. */
const mpText = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : ''

/**
 * What a Mercado Pago subscription notification is about: the preapproval itself, or one of its
 * charges (an authorized payment, which points to its preapproval). Null for anything else.
 */
export function mpSubscriptionNotification(
  query: Record<string, unknown>,
  body: unknown
): { kind: 'preapproval' | 'authorized_payment'; id: string } | null {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, any>
  const type = mpText(query.type ?? b.type ?? query.topic ?? b.topic)
  const kind =
    type === 'subscription_preapproval' || type === 'preapproval'
      ? 'preapproval'
      : type === 'subscription_authorized_payment' || type === 'authorized_payment'
        ? 'authorized_payment'
        : null
  if (!kind) return null
  const id = mpText(query['data.id'] ?? b.data?.id ?? query.id ?? b.id)
  // A charge's id is a number and a subscription's is letters and digits: as with a payment, anything
  // else is not asked about.
  const shape = kind === 'authorized_payment' ? /^\d{1,20}$/ : /^[\w-]{1,64}$/
  return shape.test(id) ? { kind, id } : null
}

/** The subscription a PayPal `BILLING.SUBSCRIPTION.*` or subscription `PAYMENT.SALE.*` event is about. */
export function ppSubscriptionIdFromEvent(
  event: Record<string, any> | null | undefined
): string | null {
  if (!event || typeof event.event_type !== 'string') return null
  const resource = event.resource ?? {}
  if (event.event_type.startsWith('BILLING.SUBSCRIPTION.')) {
    return typeof resource.id === 'string' && resource.id ? resource.id : null
  }
  if (event.event_type.startsWith('PAYMENT.SALE.')) {
    const id = resource.billing_agreement_id
    return typeof id === 'string' && id ? id : null
  }
  return null
}

/** The payment belongs to this order and is for exactly what the order asked. */
export function checkAgainstOrder(
  order: { _id: string; amount: number; currency: AdFreeCurrency },
  p: ProviderPayment
): boolean {
  return (
    p.orderId === order._id &&
    p.currency === order.currency &&
    Math.abs(p.amount - order.amount) < 0.005
  )
}

/**
 * Mercado Pago's webhook signature: `x-signature: ts=<ts>,v1=<hmac>` where the HMAC-SHA256 (key =
 * the app's webhook secret) covers `id:<data.id>;request-id:<x-request-id>;ts:<ts>;`, leaving out
 * any part whose value is missing, with an alphanumeric data.id in lowercase.
 */
export function verifyMpSignature(input: {
  xSignature: string | null | undefined
  xRequestId: string | null | undefined
  dataId: string
  secret: string
}): boolean {
  if (!input.secret || !input.xSignature) return false
  const parts = new Map<string, string>()
  for (const piece of input.xSignature.split(',')) {
    const at = piece.indexOf('=')
    if (at > 0) parts.set(piece.slice(0, at).trim(), piece.slice(at + 1).trim())
  }
  const ts = parts.get('ts')
  const v1 = parts.get('v1')
  if (!ts || !v1 || !/^[a-f0-9]+$/i.test(v1)) return false
  const id = /^[a-z0-9]+$/i.test(input.dataId) ? input.dataId.toLowerCase() : input.dataId
  let manifest = ''
  if (id) manifest += `id:${id};`
  if (input.xRequestId) manifest += `request-id:${input.xRequestId};`
  manifest += `ts:${ts};`
  const expected = createHmac('sha256', input.secret).update(manifest).digest()
  const given = Buffer.from(v1, 'hex')
  return given.length === expected.length && timingSafeEqual(given, expected)
}

/**
 * The `notification_url` of a preference. `source_news=webhooks` asks Mercado Pago for the webhook
 * format only: without it the same URL also gets the IPN format, whose `x-signature` cannot be
 * validated with the app secret.
 */
export function mpNotificationUrl(siteUrl: string): string {
  return `${siteUrl.replace(/\/$/, '')}/api/payments/mercadopago/webhook?source_news=webhooks`
}

const PP_VERIFY_HEADERS = [
  'paypal-auth-algo',
  'paypal-cert-url',
  'paypal-transmission-id',
  'paypal-transmission-sig',
  'paypal-transmission-time',
] as const

/**
 * The body of PayPal's verify-webhook-signature call, with the event spliced in exactly as it was
 * received: PayPal signs the bytes, and a parsed-then-reserialized event (escapes, accents, `\/`)
 * fails verification. Null when a signing header is missing.
 */
export function ppVerifyBody(
  headers: Record<string, string | undefined>,
  webhookId: string,
  rawEvent: string
): string | null {
  if (!webhookId || PP_VERIFY_HEADERS.some(h => !headers[h])) return null
  const head = JSON.stringify({
    auth_algo: headers['paypal-auth-algo'],
    cert_url: headers['paypal-cert-url'],
    transmission_id: headers['paypal-transmission-id'],
    transmission_sig: headers['paypal-transmission-sig'],
    transmission_time: headers['paypal-transmission-time'],
    webhook_id: webhookId,
  })
  return `${head.slice(0, -1)},"webhook_event":${rawEvent}}`
}

/** The payment id a Mercado Pago notification is about (webhook or IPN format), or null. */
export function mpNotificationPaymentId(
  query: Record<string, unknown>,
  body: unknown
): string | null {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, any>
  const type = query.type ?? b.type ?? query.topic ?? b.topic
  if (type !== 'payment') return null
  const id = mpText(query['data.id'] ?? b.data?.id ?? query.id ?? b.id)
  // Their payment ids are numbers: anything else is not a delivery of theirs, and is not asked about.
  return /^\d{1,20}$/.test(id) ? id : null
}

/** The capture a PayPal `PAYMENT.CAPTURE.*` event is about; a refund points up to its capture. */
export function ppCaptureIdFromEvent(event: Record<string, any> | null | undefined): string | null {
  if (!event || typeof event.event_type !== 'string') return null
  if (!event.event_type.startsWith('PAYMENT.CAPTURE.')) return null
  const resource = event.resource ?? {}
  const up = Array.isArray(resource.links)
    ? resource.links.find((l: any) => l?.rel === 'up' && /\/captures\//.test(String(l.href)))
    : null
  if (up) return String(up.href).split('/captures/')[1]?.split(/[/?#]/)[0] || null
  return typeof resource.id === 'string' && resource.id ? resource.id : null
}

const RANK: Record<DonationStatus, number> = {
  approved: 6,
  pending: 5,
  refunded: 4,
  charged_back: 3,
  rejected: 2,
  cancelled: 1,
}

/** The most useful state to show among the payments of one order. */
export function bestDonationStatus(statuses: DonationStatus[]): DonationStatus | 'none' {
  let best: DonationStatus | 'none' = 'none'
  for (const s of statuses) if (best === 'none' || RANK[s] > RANK[best]) best = s
  return best
}
