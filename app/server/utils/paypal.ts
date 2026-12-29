// PayPal Orders API v2 for the ad-free donation, over REST (no JS SDK on the page): the server
// creates the order, the browser approves it on paypal.com and comes back, and the server captures
// it. A webhook covers the person who closes the tab before coming back (CHECKOUT.ORDER.APPROVED →
// capture) and refunds/reversals afterwards. A monthly donation is a Subscriptions API subscription
// to one billing plan per monthly price (made on first use and kept in `adfreeproviderplans`),
// carrying our order id as `custom_id`.
import type { AdFreeOrderDoc } from '../models/AdFreeOrder'
import { AdFreeProviderPlanModel } from '../models/AdFreeProviderPlan'
import { orderMonths, type AdFreeCurrency } from '../../utils/adFree'
import { ppVerifyBody } from './adFreeMapping'
import { connectDb } from './db'

interface PaypalConfig {
  paypalClientId?: string
  paypalClientSecret?: string
  paypalWebhookId?: string
  paypalEnv?: 'live' | 'sandbox'
}

function cfg(): PaypalConfig {
  return (useRuntimeConfig().adFree ?? {}) as PaypalConfig
}

function api(): string {
  return cfg().paypalEnv === 'sandbox'
    ? 'https://api-m.sandbox.paypal.com'
    : 'https://api-m.paypal.com'
}

export function ppConfigured(): boolean {
  const c = cfg()
  return Boolean(c.paypalClientId && c.paypalClientSecret)
}

let cached: { token: string; expiresAt: number } | null = null

export async function ppAccessToken(): Promise<string> {
  if (cached && cached.expiresAt > Date.now()) return cached.token
  const c = cfg()
  const basic = Buffer.from(`${c.paypalClientId}:${c.paypalClientSecret}`).toString('base64')
  const res = await $fetch<{ access_token: string; expires_in: number }>(
    `${api()}/v1/oauth2/token`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
      timeout: 15_000,
    }
  )
  cached = {
    token: res.access_token,
    // A minute of margin: a token that expires mid-request is a failed capture.
    expiresAt: Date.now() + Math.max(0, (res.expires_in ?? 0) - 60) * 1000,
  }
  return cached.token
}

async function call<T>(
  path: string,
  opts: { method?: 'GET' | 'POST'; body?: unknown; requestId?: string } = {}
) {
  const token = await ppAccessToken()
  return $fetch<T>(`${api()}${path}`, {
    method: opts.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      // PayPal's idempotency key: a retried create or capture returns the first result.
      ...(opts.requestId ? { 'PayPal-Request-Id': opts.requestId } : {}),
    },
    ...(opts.body === undefined ? {} : { body: opts.body as Record<string, unknown> }),
    timeout: 20_000,
  })
}

export async function createPpOrder(
  order: Pick<AdFreeOrderDoc, '_id' | 'amount' | 'currency' | 'period' | 'founder'>,
  opts: { siteUrl: string }
): Promise<{ id: string; url: string }> {
  const back = `${opts.siteUrl}/cuenta/sin-publicidad?orden=${encodeURIComponent(order._id)}`
  const res = await call<{ id: string; links?: { rel: string; href: string }[] }>(
    '/v2/checkout/orders',
    {
      method: 'POST',
      requestId: `adfree-${order._id}`,
      body: {
        intent: 'CAPTURE',
        purchase_units: [
          {
            reference_id: order._id,
            custom_id: order._id,
            description: `Aporte a Cambio Uruguay: ${orderMonths(order)} meses sin anuncios`,
            soft_descriptor: 'CAMBIOURUGUAY',
            amount: { currency_code: order.currency, value: order.amount.toFixed(2) },
          },
        ],
        payment_source: {
          paypal: {
            experience_context: {
              brand_name: 'Cambio Uruguay',
              shipping_preference: 'NO_SHIPPING',
              user_action: 'PAY_NOW',
              return_url: back,
              cancel_url: `${back}&cancelado=1`,
            },
          },
        },
      },
    }
  )
  const url = res.links?.find(l => l.rel === 'payer-action' || l.rel === 'approve')?.href
  if (!res.id || !url) throw new Error('PayPal did not return an approval link')
  return { id: res.id, url }
}

/**
 * The captures of one PayPal order, capturing it first when the buyer approved it and nobody
 * captured it yet. Returns raw capture objects plus the order's `custom_id`.
 */
export async function reconcilePpOrder(
  paypalOrderId: string,
  orderId: string
): Promise<{
  captures: Record<string, any>[]
  customId: string | null
  declined: boolean
  payerEmail: string | null
}> {
  const path = `/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}`
  let order = await call<Record<string, any>>(path)
  let declined = false
  if (order.status === 'APPROVED') {
    try {
      order = await call<Record<string, any>>(`${path}/capture`, {
        method: 'POST',
        requestId: `adfree-capture-${orderId}`,
        body: {},
      })
    } catch (error: any) {
      const status = error?.statusCode ?? error?.status
      const issue = String(error?.data?.details?.[0]?.issue ?? '')
      if (status !== 422) throw error
      // Captured meanwhile by the other path (webhook vs. return page): read what it left.
      if (issue === 'ORDER_ALREADY_CAPTURED') order = await call<Record<string, any>>(path)
      // The card or account was declined: nothing was charged, the buyer can start again.
      else declined = true
    }
  }
  const unit = order.purchase_units?.[0] ?? {}
  return {
    captures: Array.isArray(unit.payments?.captures) ? unit.payments.captures : [],
    customId: typeof unit.custom_id === 'string' ? unit.custom_id : null,
    declined,
    payerEmail: typeof order.payer?.email_address === 'string' ? order.payer.email_address : null,
  }
}

export function getPpCapture(captureId: string): Promise<Record<string, any>> {
  return call(`/v2/payments/captures/${encodeURIComponent(captureId)}`)
}

// ── Subscriptions (monthly donations) ─────────────────────────────────────────────────────────

/** A provider object made once and remembered; the request id makes a concurrent create return
 * the same object instead of a second one. */
async function remembered(key: string, create: () => Promise<string>): Promise<string> {
  await connectDb()
  const known = await AdFreeProviderPlanModel.findById(key, { providerId: 1 }).lean()
  if (known?.providerId) return known.providerId
  const providerId = await create()
  await AdFreeProviderPlanModel.updateOne(
    { _id: key },
    { $setOnInsert: { providerId } },
    { upsert: true }
  )
  const stored = await AdFreeProviderPlanModel.findById(key, { providerId: 1 }).lean()
  return stored?.providerId ?? providerId
}

function ppProduct(): Promise<string> {
  return remembered('pp:product', async () => {
    const res = await call<{ id: string }>('/v1/catalogs/products', {
      method: 'POST',
      requestId: 'adfree-product-v1',
      body: {
        name: 'Cambio Uruguay sin anuncios',
        description: 'Aporte mensual a Cambio Uruguay',
        type: 'SERVICE',
      },
    })
    if (!res?.id) throw new Error('PayPal did not return a product')
    return res.id
  })
}

/** The billing plan for one monthly price (`4.00 USD` every month, until cancelled). */
export function ppMonthlyPlan(amount: number, currency: AdFreeCurrency): Promise<string> {
  const value = amount.toFixed(2)
  return remembered(`pp:plan:${currency}:${value}`, async () => {
    const product = await ppProduct()
    const res = await call<{ id: string }>('/v1/billing/plans', {
      method: 'POST',
      requestId: `adfree-plan-${currency}-${value}-v1`,
      body: {
        product_id: product,
        name: `Aporte mensual ${currency} ${value}`,
        status: 'ACTIVE',
        billing_cycles: [
          {
            frequency: { interval_unit: 'MONTH', interval_count: 1 },
            tenure_type: 'REGULAR',
            sequence: 1,
            total_cycles: 0,
            pricing_scheme: { fixed_price: { value, currency_code: currency } },
          },
        ],
        payment_preferences: { auto_bill_outstanding: true, payment_failure_threshold: 2 },
      },
    })
    if (!res?.id) throw new Error('PayPal did not return a plan')
    return res.id
  })
}

export async function createPpSubscription(
  order: Pick<AdFreeOrderDoc, '_id' | 'amount' | 'currency'>,
  opts: { siteUrl: string }
): Promise<{ id: string; url: string }> {
  const back = `${opts.siteUrl}/cuenta/sin-publicidad?orden=${encodeURIComponent(order._id)}`
  const planId = await ppMonthlyPlan(order.amount, order.currency)
  const res = await call<{ id: string; links?: { rel: string; href: string }[] }>(
    '/v1/billing/subscriptions',
    {
      method: 'POST',
      requestId: `adfree-sub-${order._id}`,
      body: {
        plan_id: planId,
        custom_id: order._id,
        application_context: {
          brand_name: 'Cambio Uruguay',
          shipping_preference: 'NO_SHIPPING',
          user_action: 'SUBSCRIBE_NOW',
          return_url: back,
          cancel_url: `${back}&cancelado=1`,
        },
      },
    }
  )
  const url = res.links?.find(l => l.rel === 'approve')?.href
  if (!res.id || !url) throw new Error('PayPal did not return an approval link')
  return { id: res.id, url }
}

export function getPpSubscription(id: string): Promise<Record<string, any>> {
  return call(`/v1/billing/subscriptions/${encodeURIComponent(id)}`)
}

/**
 * The charges of one subscription since it was made (PayPal asks for a window). PayPal answers 404
 * for a subscription that has none yet (measured 2026-12-11): that is an empty list, not a failure.
 */
export async function listPpSubscriptionTransactions(
  id: string,
  since: Date
): Promise<Record<string, any>[]> {
  const start = new Date(since.getTime() - 86_400_000).toISOString()
  const end = new Date(Date.now() + 86_400_000).toISOString()
  try {
    const res = await call<{ transactions?: Record<string, any>[] }>(
      `/v1/billing/subscriptions/${encodeURIComponent(id)}/transactions?start_time=${encodeURIComponent(start)}&end_time=${encodeURIComponent(end)}`
    )
    return Array.isArray(res?.transactions) ? res.transactions : []
  } catch (error: any) {
    if ((error?.statusCode ?? error?.status) === 404) return []
    throw error
  }
}

export async function cancelPpSubscription(id: string): Promise<void> {
  await call(`/v1/billing/subscriptions/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    body: { reason: 'Cancelado por la persona desde cambio-uruguay.com' },
  })
}

/**
 * PayPal's own verdict on a webhook delivery. `rawEvent` is the request body exactly as received:
 * PayPal signs those bytes (see `ppVerifyBody`).
 */
export async function verifyPpWebhook(
  headers: Record<string, string | undefined>,
  rawEvent: string
): Promise<boolean> {
  const webhookId = cfg().paypalWebhookId ?? ''
  if (!ppConfigured()) return false
  const body = ppVerifyBody(headers, webhookId, rawEvent)
  if (!body) return false
  try {
    const token = await ppAccessToken()
    const res = await $fetch<{ verification_status?: string }>(
      `${api()}/v1/notifications/verify-webhook-signature`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body,
        timeout: 20_000,
      }
    )
    return res.verification_status === 'SUCCESS'
  } catch {
    return false
  }
}
