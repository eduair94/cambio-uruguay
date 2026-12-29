// What a checkout request must clear before anything is written or any provider is called.
// Pure, so the rules are tested without a database or a network (tests/unit/adFreeCheckout.test.ts).
import {
  AD_FREE_AMOUNTS,
  AD_FREE_FOUNDER,
  AD_FREE_PLAN_MIN,
  AD_FREE_PLAN_ORDER,
  isFounderAmount,
  isFounderOnceAmount,
  monthlyPlanForAmount,
  orderMonths,
  validateAmount,
  type AdFreePeriod,
  type AdFreePlan,
  type AdFreeProvider,
} from '../../utils/adFree'
import { apoyoArm, apoyoOrigin, type ApoyoArm, type ApoyoOrigin } from '../../utils/apoyo'
import type { AdFreeOrderDoc } from '../models/AdFreeOrder'

/** Only the fields used on the return page. Never expose account, provider or claim identifiers. */
export function adFreeOrderInfo(
  order: Pick<
    AdFreeOrderDoc,
    'amount' | 'currency' | 'provider' | 'period' | 'plan' | 'founder' | 'oneTimeChoice'
  >
) {
  const monthly = order.period === 'month'
  return {
    amount: order.amount,
    currency: order.currency,
    provider: order.provider,
    period: order.period ?? 'once',
    plan: monthly ? order.plan : (order.oneTimeChoice ?? null),
    founder: order.founder === true,
    months: orderMonths(order),
  }
}

export interface CheckoutRequest {
  oneTimeChoice?: AdFreeOrderDoc['oneTimeChoice']
  provider: AdFreeProvider
  amount: number
  /** `month`: a subscription to one of the monthly prices (only with an account). */
  period: AdFreePeriod
  /** The plan a monthly amount pays for; null for a one-off payment. */
  plan: AdFreePlan | null
  /** «Avisame si el pago no se completa»: only a literal `true` counts (an unticked box by default). */
  remindIfUnpaid: boolean
  /**
   * «Socio fundador» (AD_FREE_FOUNDER monthly, AD_FREE_FOUNDER_ONCE paid once). Whether the offer is
   * still open is the route's call: it needs the spot count from the database.
   */
  founder: boolean
  /** `card`: paid with the form on the page (api/me/ad-free/card.post.ts), no hosted page. */
  method: 'hosted' | 'card'
  /** What the reader saw and where they came from (utils/apoyo.ts). Measurement only. */
  arm: ApoyoArm | null
  origin: ApoyoOrigin | null
}

/**
 * Who pays is not checked here: a signed-in person or nobody (a guest order, claimed after the
 * payment; a guest Firebase session counts as nobody, since it is a browser and not a person).
 */
export function parseCheckoutRequest(
  body: unknown,
  configured: Record<AdFreeProvider, boolean>
): { ok: true; value: CheckoutRequest } | { ok: false; status: number; message: string } {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const provider = b.provider
  if (provider !== 'mercadopago' && provider !== 'paypal') {
    return { ok: false, status: 400, message: 'Medio de pago desconocido.' }
  }
  if (!configured[provider]) {
    return { ok: false, status: 503, message: 'Ese medio de pago no está disponible ahora.' }
  }
  const remindIfUnpaid = b.remindIfUnpaid === true
  const measured = { arm: apoyoArm(b.arm), origin: apoyoOrigin(b.origin) }
  if (b.method === 'card' && (provider !== 'mercadopago' || b.period === 'month')) {
    return { ok: false, status: 400, message: 'Ese aporte no se puede pagar con este formulario.' }
  }
  if (b.period === 'month') {
    // A subscription is a fixed plan: only the monthly prices, never a free amount.
    const amount = typeof b.amount === 'number' ? b.amount : Number.NaN
    const currency = AD_FREE_AMOUNTS[provider].currency
    if (b.founder === true) {
      if (!Number.isFinite(amount) || !isFounderAmount(amount, currency)) {
        return { ok: false, status: 400, message: 'Ese no es el precio de socio fundador.' }
      }
      return {
        ok: true,
        value: {
          provider,
          amount,
          period: 'month',
          plan: AD_FREE_FOUNDER.plan,
          remindIfUnpaid,
          founder: true,
          method: 'hosted',
          ...measured,
        },
      }
    }
    const plan = Number.isFinite(amount) ? monthlyPlanForAmount(amount, currency) : null
    if (!plan) return { ok: false, status: 400, message: 'Elegí uno de los planes mensuales.' }
    return {
      ok: true,
      value: {
        provider,
        amount,
        period: 'month',
        plan,
        remindIfUnpaid,
        founder: false,
        method: 'hosted',
        ...measured,
      },
    }
  }
  const amount = validateAmount(provider, b.amount)
  if (!amount.ok) return { ok: false, status: 400, message: amount.error }
  // A free amount can equal a plan price. Keep the explicit selection, never infer it.
  const currency = AD_FREE_AMOUNTS[provider].currency
  const oneTimeChoice =
    b.oneTimeChoice === 'otro'
      ? 'otro'
      : AD_FREE_PLAN_ORDER.find(
          p => p === b.oneTimeChoice && amount.amount === AD_FREE_PLAN_MIN[p][currency]
        )
  // Only the Lector range is the founder's: with any other amount the flag means nothing.
  const founder = b.founder === true && isFounderOnceAmount(amount.amount, currency)
  return {
    ok: true,
    value: {
      ...(oneTimeChoice && { oneTimeChoice }),
      provider,
      amount: amount.amount,
      period: 'once',
      plan: null,
      remindIfUnpaid,
      founder,
      method: b.method === 'card' ? 'card' : 'hosted',
      ...measured,
    },
  }
}

/** The status and message to answer with, or null when the request may go ahead. */
export function checkoutRequestError(
  body: unknown,
  configured: Record<AdFreeProvider, boolean>
): { status: number; message: string } | null {
  const parsed = parseCheckoutRequest(body, configured)
  return parsed.ok ? null : { status: parsed.status, message: parsed.message }
}
