// Paying an order with the card form on the page (Mercado Pago's Card Payment Brick). The card
// itself never reaches this server: the form gives the browser a single-use token, and that token is
// what is charged. The rules live here, away from the route, so they are tested without a network.
import type { DonationStatus } from '../../utils/adFree'
import { AdFreeOrderModel, type AdFreeOrderDoc } from '../models/AdFreeOrder'
import { emailOf } from './adFreeMapping'

export interface CardPaymentInput {
  token: string
  paymentMethodId: string
  issuerId: string | null
  email: string
  identification: { type: string; number: string } | null
}

const text = (raw: unknown, pattern: RegExp): string | null => {
  const value = typeof raw === 'number' ? String(raw) : typeof raw === 'string' ? raw.trim() : ''
  return pattern.test(value) ? value : null
}

/** What the form sends, or null if any piece is not what Mercado Pago's form produces. */
export function parseCardPayment(raw: unknown): CardPaymentInput | null {
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>
  const token = text(b.token, /^[\w-]{16,80}$/)
  const paymentMethodId = text(b.payment_method_id, /^[a-z0-9_]{2,30}$/)
  const email = emailOf(b.payer?.email)
  if (!token || !paymentMethodId || !email) return null
  const type = text(b.payer?.identification?.type, /^[a-z]{2,12}$/i)
  const number = text(b.payer?.identification?.number, /^[a-z0-9.-]{4,24}$/i)
  return {
    token,
    paymentMethodId,
    issuerId: text(b.issuer_id, /^\d{1,12}$/),
    email,
    identification: type && number ? { type, number } : null,
  }
}

/** Charges one order admits: a stolen-card tester needs many, a person rarely needs three. */
export const CARD_ATTEMPTS_PER_ORDER = 5
/**
 * How long an unanswered charge holds its order. Far longer than the requests a charge takes, so two
 * never overlap, and long enough for Mercado Pago's search and webhook to know about a payment whose
 * answer was lost: only then is it safe to charge that order again.
 */
export const CARD_LOCK_MS = 10 * 60_000

/**
 * Takes the order for one charge. Conditional and atomic: two taps, two tabs or two workers cannot
 * charge the same order at once. Returns the attempt's number, or why it cannot be charged.
 */
export async function takeCardAttempt(
  orderId: string,
  now = new Date()
): Promise<{ ok: true; attempt: number } | { ok: false; reason: 'busy' | 'exhausted' }> {
  const taken = await AdFreeOrderModel.findOneAndUpdate(
    {
      _id: orderId,
      method: 'card',
      cardAttempts: { $lt: CARD_ATTEMPTS_PER_ORDER },
      $or: [{ cardLockedUntil: null }, { cardLockedUntil: { $lte: now } }],
    },
    {
      $inc: { cardAttempts: 1 },
      $set: { cardLockedUntil: new Date(now.getTime() + CARD_LOCK_MS) },
    },
    { returnDocument: 'after', projection: { cardAttempts: 1 } }
  ).lean()
  if (taken) return { ok: true, attempt: taken.cardAttempts }
  const order = await AdFreeOrderModel.findById(orderId, { cardAttempts: 1 }).lean()
  return {
    ok: false,
    reason: (order?.cardAttempts ?? 0) >= CARD_ATTEMPTS_PER_ORDER ? 'exhausted' : 'busy',
  }
}

/** Only after a definite answer, already in the ledger. An unanswered charge keeps the lock until it
 * runs out, and an attempt never frees a later one's. */
export async function releaseCardAttempt(orderId: string, attempt: number): Promise<void> {
  await AdFreeOrderModel.updateOne(
    { _id: orderId, cardAttempts: attempt },
    { $set: { cardLockedUntil: null } }
  )
}

/** The order can be charged with the form: ours, one-off, in pesos, made for it. */
export function isCardOrder(
  order: Pick<AdFreeOrderDoc, 'provider' | 'period' | 'method'> | null | undefined
): boolean {
  return Boolean(
    order && order.provider === 'mercadopago' && order.method === 'card' && order.period !== 'month'
  )
}

/** Money already in or on its way: charging again would be charging twice. */
export const isPaidOrOnItsWay = (status: DonationStatus | 'none'): boolean =>
  status === 'approved' || status === 'pending'

const REJECTION: Record<string, string> = {
  cc_rejected_bad_filled_card_number: 'Revisá el número de la tarjeta.',
  cc_rejected_bad_filled_date: 'Revisá la fecha de vencimiento.',
  cc_rejected_bad_filled_security_code: 'Revisá el código de seguridad.',
  cc_rejected_bad_filled_other: 'Revisá los datos de la tarjeta.',
  cc_rejected_insufficient_amount: 'La tarjeta no tiene saldo suficiente.',
  cc_rejected_call_for_authorize:
    'Tu banco pide que autorices el pago. Llamalo y probá de nuevo, o usá otra tarjeta.',
  cc_rejected_card_disabled: 'La tarjeta no está activa. Llamá a tu banco o usá otra.',
  cc_rejected_duplicated_payment: 'Ya hiciste un pago igual hace un momento. Usá otra tarjeta.',
  cc_rejected_max_attempts: 'La tarjeta llegó al límite de intentos. Usá otra.',
  cc_rejected_high_risk: 'Mercado Pago no aceptó este pago. Probá con otra tarjeta o medio.',
}

/** Why a card was refused, in words the person can act on. Never the provider's code. */
export function cardRejectionText(detail: string | null | undefined): string {
  return REJECTION[detail ?? ''] ?? 'La tarjeta no aceptó el pago. Probá con otra o con otro medio.'
}
