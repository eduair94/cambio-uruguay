// Mercado Pago Checkout Pro for the ad-free donation, over its REST API (no SDK): a preference per
// order, the payment page hosted by Mercado Pago, and the payment read back with our own token.
// A monthly donation is a subscription: a plan (preapproval_plan) made for its order, whose hosted
// page lets any Mercado Pago account subscribe. A subscription made without a plan needs the
// payer's Mercado Pago address up front, which is not the site account's address for many people.
// The browser's return URL and the webhook body are only hints; the status always comes from
// `GET /v1/payments/<id>`.
import type { AdFreeOrderDoc } from '../models/AdFreeOrder'
import { AD_FREE_FOUNDER, orderMonths, type AdFreePlan } from '../../utils/adFree'
import type { CardPaymentInput } from './adFreeCard'
import { mpNotificationUrl } from './adFreeMapping'

const API = 'https://api.mercadopago.com'

function token(): string {
  return (
    (useRuntimeConfig().adFree as { mercadopagoAccessToken?: string })?.mercadopagoAccessToken ?? ''
  )
}

export function mpConfigured(): boolean {
  return Boolean(token())
}

function headers(extra: Record<string, string> = {}) {
  return { Authorization: `Bearer ${token()}`, ...extra }
}

/** The one-off donation as Mercado Pago lists it, on its page and in a card payment. */
function mpItem(order: Pick<AdFreeOrderDoc, 'amount' | 'period' | 'founder'>) {
  const months = orderMonths(order)
  return {
    id: `sin-anuncios-${months}-meses`,
    title: `Aporte a Cambio Uruguay: ${months} meses sin anuncios`,
    description: 'Aporte único. No es una suscripción y no se renueva solo.',
    category_id: 'services',
    quantity: 1,
    unit_price: order.amount,
  }
}

/**
 * Charges one order with the card token the form on the page made. The amount and the reference are
 * the order's. `attempt` names the charge: the same attempt sent twice is the same payment, so a
 * lost answer can be asked again without charging again.
 */
export async function createMpCardPayment(
  order: Pick<AdFreeOrderDoc, '_id' | 'amount' | 'currency' | 'period' | 'founder'>,
  card: CardPaymentInput,
  opts: { siteUrl: string; attempt: number }
): Promise<Record<string, any>> {
  const send = () =>
    $fetch<Record<string, any>>(`${API}/v1/payments`, {
      method: 'POST',
      headers: headers({ 'X-Idempotency-Key': `adfree-card-${order._id}-${opts.attempt}` }),
      body: {
        transaction_amount: order.amount,
        token: card.token,
        description: mpItem(order).title,
        installments: 1,
        payment_method_id: card.paymentMethodId,
        ...(card.issuerId ? { issuer_id: card.issuerId } : {}),
        payer: {
          email: card.email,
          ...(card.identification ? { identification: card.identification } : {}),
        },
        external_reference: order._id,
        metadata: { order_id: order._id },
        notification_url: mpNotificationUrl(opts.siteUrl),
        statement_descriptor: 'CAMBIOURUGUAY',
        additional_info: { items: [mpItem(order)] },
      },
      timeout: 20_000,
      retry: 0,
    })
  try {
    return await send()
  } catch (error) {
    // A refusal is an answer. Silence is not: the same key asks for the same payment.
    if (isMpRefusal(error)) throw error
  }
  try {
    return await send()
  } catch {
    // Whatever this second answer says, the first request may have charged.
    throw new Error('card payment unanswered')
  }
}

/** Mercado Pago read the request and said no (a 4xx), so nothing was charged. */
export function isMpRefusal(error: unknown): boolean {
  const status = (error as { statusCode?: number; status?: number } | null)?.statusCode
  return (
    typeof status === 'number' && status >= 400 && status < 500 && ![408, 409, 429].includes(status)
  )
}

/** Checkout Pro preference for one order. `url` is where the browser goes to pay. */
export async function createMpPreference(
  order: Pick<AdFreeOrderDoc, '_id' | 'amount' | 'currency' | 'period' | 'founder'>,
  opts: { email: string | null; siteUrl: string }
): Promise<{ id: string; url: string }> {
  const back = `${opts.siteUrl}/cuenta/sin-publicidad?orden=${encodeURIComponent(order._id)}`
  const res = await $fetch<{ id: string; init_point: string }>(`${API}/checkout/preferences`, {
    method: 'POST',
    // The order id is the idempotency key: a retried request never creates a second preference.
    headers: headers({ 'X-Idempotency-Key': `adfree-${order._id}` }),
    body: {
      items: [{ ...mpItem(order), currency_id: order.currency }],
      ...(opts.email ? { payer: { email: opts.email } } : {}),
      external_reference: order._id,
      metadata: { order_id: order._id },
      back_urls: { success: back, pending: back, failure: back },
      auto_return: 'approved',
      // The founder offer closes for everybody: a page opened before cannot be paid after.
      ...(order.founder && {
        expires: true,
        expiration_date_from: new Date().toISOString().replace('Z', '+00:00'),
        expiration_date_to: AD_FREE_FOUNDER.endsAt.replace('Z', '+00:00'),
      }),
      notification_url: mpNotificationUrl(opts.siteUrl),
      statement_descriptor: 'CAMBIOURUGUAY',
      payment_methods: { installments: 1 },
    },
    timeout: 15_000,
  })
  if (!res?.id || !res.init_point) throw new Error('Mercado Pago did not return a preference')
  return { id: res.id, url: res.init_point }
}

export function getMpPayment(id: string): Promise<Record<string, any>> {
  return $fetch(`${API}/v1/payments/${encodeURIComponent(id)}`, {
    headers: headers(),
    timeout: 15_000,
  })
}

/** Every payment Mercado Pago holds for one order, newest first. */
export async function searchMpPayments(orderId: string): Promise<Record<string, any>[]> {
  const res = await $fetch<{ results?: Record<string, any>[] }>(`${API}/v1/payments/search`, {
    headers: headers(),
    query: { external_reference: orderId, sort: 'date_created', criteria: 'desc', limit: 20 },
    timeout: 15_000,
  })
  return Array.isArray(res?.results) ? res.results : []
}

// ── Subscriptions (monthly donations) ─────────────────────────────────────────────────────────

const PLAN_LABEL: Record<AdFreePlan, string> = {
  lector: 'Lector',
  completo: 'Completo',
  empresa: 'Empresa',
}

/**
 * A monthly plan made for ONE order: the subscriptions made from it are that order's, with no
 * reference to carry (a preapproval keeps its plan's id). `url` is the hosted subscription page.
 */
export async function createMpSubscriptionPlan(
  order: Pick<AdFreeOrderDoc, '_id' | 'amount' | 'currency'> & {
    plan: AdFreePlan
    founder?: boolean
  },
  opts: { siteUrl: string }
): Promise<{ id: string; url: string }> {
  const back = `${opts.siteUrl}/cuenta/sin-publicidad?orden=${encodeURIComponent(order._id)}`
  const res = await $fetch<{ id: string; init_point: string }>(`${API}/preapproval_plan`, {
    method: 'POST',
    headers: headers({ 'X-Idempotency-Key': `adfree-plan-${order._id}` }),
    body: {
      reason: `Aporte mensual a Cambio Uruguay: plan ${PLAN_LABEL[order.plan]}${order.founder ? ' (socio fundador)' : ''}`,
      auto_recurring: {
        frequency: 1,
        frequency_type: 'months',
        transaction_amount: order.amount,
        currency_id: order.currency,
      },
      back_url: back,
    },
    timeout: 15_000,
  })
  if (!res?.id || !res.init_point) throw new Error('Mercado Pago did not return a plan')
  return { id: res.id, url: res.init_point }
}

/** The subscriptions made from one plan (filtered here too: the search may ignore the filter). */
export async function searchMpPreapprovals(planId: string): Promise<Record<string, any>[]> {
  const res = await $fetch<{ results?: Record<string, any>[] }>(`${API}/preapproval/search`, {
    headers: headers(),
    query: { preapproval_plan_id: planId, limit: 10 },
    timeout: 15_000,
  })
  const found = Array.isArray(res?.results) ? res.results : []
  return found.filter(p => p?.preapproval_plan_id === planId)
}

export function getMpPreapproval(id: string): Promise<Record<string, any>> {
  return $fetch(`${API}/preapproval/${encodeURIComponent(id)}`, {
    headers: headers(),
    timeout: 15_000,
  })
}

export function getMpAuthorizedPayment(id: string): Promise<Record<string, any>> {
  return $fetch(`${API}/authorized_payments/${encodeURIComponent(id)}`, {
    headers: headers(),
    timeout: 15_000,
  })
}

/** The charges of one subscription, newest first: each points to its payment, once there is one. */
export async function searchMpAuthorizedPayments(
  preapprovalId: string
): Promise<Record<string, any>[]> {
  const res = await $fetch<{ results?: Record<string, any>[] }>(
    `${API}/authorized_payments/search`,
    {
      headers: headers(),
      query: { preapproval_id: preapprovalId, limit: 50 },
      timeout: 15_000,
    }
  )
  const found = Array.isArray(res?.results) ? res.results : []
  return found.filter(p => p?.preapproval_id === preapprovalId)
}

export async function cancelMpPreapproval(id: string): Promise<void> {
  await $fetch(`${API}/preapproval/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: headers(),
    body: { status: 'cancelled' },
    timeout: 15_000,
  })
}
