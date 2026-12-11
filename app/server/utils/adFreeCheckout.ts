// What a checkout request must clear before anything is written or any provider is called.
// Pure, so the rules are tested without a database or a network (tests/unit/adFreeCheckout.test.ts).
import {
  AD_FREE_AMOUNTS,
  AD_FREE_FOUNDER,
  isFounderAmount,
  monthlyPlanForAmount,
  validateAmount,
  type AdFreePeriod,
  type AdFreePlan,
  type AdFreeProvider,
} from '../../utils/adFree'

export interface CheckoutRequest {
  provider: AdFreeProvider
  amount: number
  /** `month`: a subscription to one of the monthly prices (only with an account). */
  period: AdFreePeriod
  /** The plan a monthly amount pays for; null for a one-off payment. */
  plan: AdFreePlan | null
  /** «Avisame si el pago no se completa»: only a literal `true` counts (an unticked box by default). */
  remindIfUnpaid: boolean
  /**
   * A «socio fundador» subscription (AD_FREE_FOUNDER): the founder price for the Lector plan. Whether
   * the offer is still open is the route's call: it needs the spot count from the database.
   */
  founder: boolean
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
        },
      }
    }
    const plan = Number.isFinite(amount) ? monthlyPlanForAmount(amount, currency) : null
    if (!plan) return { ok: false, status: 400, message: 'Elegí uno de los planes mensuales.' }
    return {
      ok: true,
      value: { provider, amount, period: 'month', plan, remindIfUnpaid, founder: false },
    }
  }
  const amount = validateAmount(provider, b.amount)
  if (!amount.ok) return { ok: false, status: 400, message: amount.error }
  return {
    ok: true,
    value: {
      provider,
      amount: amount.amount,
      period: 'once',
      plan: null,
      remindIfUnpaid,
      founder: false,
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
