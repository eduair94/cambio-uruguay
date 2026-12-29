// Charges a card order (POST /api/me/ad-free/checkout with `method: 'card'`) with the token the form
// on the page made. Signed in, the order must be the account's; a guest shows the claim token its
// tab got with the order. The amount is the order's: the body only says how it is paid.
//
// The answer is the provider's, applied through the same ledger as every other payment
// (applyProviderPayment). When Mercado Pago does not answer, the status is `unknown` and the page
// asks again with the order: it never says "it failed" about a charge that may exist.
import { AdFreeOrderModel, type AdFreeOrderDoc } from '../../../models/AdFreeOrder'
import { optionalUser } from '../../../utils/auth'
import {
  cardRejectionText,
  isCardOrder,
  isPaidOrOnItsWay,
  parseCardPayment,
  releaseCardAttempt,
  takeCardAttempt,
} from '../../../utils/adFreeCard'
import { adFreeOrderInfo } from '../../../utils/adFreeCheckout'
import { founderStatus } from '../../../utils/adFreeFounders'
import { guestOrderOr404 } from '../../../utils/adFreeGuest'
import { mapMpPayment } from '../../../utils/adFreeMapping'
import { chargedStatus } from '../../../utils/adFreeReconcile'
import { applyProviderPayment } from '../../../utils/adFreeStore'
import { readBoundedJsonBody } from '../../../utils/boundedJsonBody'
import { connectDb } from '../../../utils/db'
import { createIpRateLimit, visitorIp } from '../../../utils/ipRateLimit'
import { createMpCardPayment, isMpRefusal, mpConfigured } from '../../../utils/mercadoPago'

// Card testers try hundreds of stolen cards against small amounts. Per address, and for everybody
// together in this worker, on top of the five attempts an order admits.
const withinAddress = createIpRateLimit({ max: 10, windowMs: 3_600_000 })
const withinWorker = createIpRateLimit({ max: 60, windowMs: 3_600_000 })

const fail = (statusCode: number, statusMessage: string) =>
  createError({ statusCode, statusMessage })
const noAnswer = () => fail(502, 'Mercado Pago no respondió. Probá de nuevo en un rato.')

export default defineEventHandler(async event => {
  setResponseHeader(event, 'cache-control', 'private, no-store')
  const site = getRequestHeader(event, 'sec-fetch-site')
  if (site && site !== 'same-origin') throw fail(403, 'Pedido no permitido.')
  if (!mpConfigured()) throw fail(503, 'Ese medio de pago no está disponible ahora.')
  const body = (await readBoundedJsonBody(event, {
    maxBytes: 4096,
    fail: () => fail(400, 'Datos inválidos.'),
  })) as Record<string, unknown> | null

  const order = await ownOrder(event, body)
  if (!isCardOrder(order)) throw fail(404, 'No encontramos ese aporte.')
  const card = parseCardPayment(body?.card)
  if (!card) throw fail(400, 'Revisá los datos de la tarjeta.')

  const now = Date.now()
  if (!withinAddress(visitorIp(event), now) || !withinWorker('all', now)) {
    throw fail(429, 'Demasiados intentos seguidos. Probá de nuevo en una hora o con otro medio.')
  }
  const turn = await takeCardAttempt(order._id)
  if (turn.ok === false) {
    if (turn.reason === 'busy') return { status: 'unknown' as const, order: adFreeOrderInfo(order) }
    throw fail(429, 'Esta tarjeta no pasó varias veces. Recargá la página o probá con otro medio.')
  }

  const answer = <T extends string>(status: T, message?: string) => ({
    status,
    order: adFreeOrderInfo(order),
    ...(message ? { message } : {}),
  })

  // A second attempt may follow a charge whose answer was lost: ask before charging.
  if (turn.attempt > 1) {
    try {
      const known = await chargedStatus(order)
      if (isPaidOrOnItsWay(known)) {
        await releaseCardAttempt(order._id, turn.attempt)
        return answer(known)
      }
    } catch (error) {
      console.warn('[ad-free] card precheck failed', error instanceof Error ? error.message : error)
      await releaseCardAttempt(order._id, turn.attempt)
      throw noAnswer()
    }
  }
  // After that question, never before: the payment that closed the offer may be this one.
  let open: boolean
  try {
    open = !order.founder || (await founderStatus({ fresh: true })).open
  } catch {
    await releaseCardAttempt(order._id, turn.attempt)
    throw noAnswer()
  }
  if (!open) {
    await releaseCardAttempt(order._id, turn.attempt)
    throw fail(409, 'La oferta de socio fundador ya cerró. Volvé a elegir tu aporte.')
  }

  const siteUrl = String(useRuntimeConfig(event).public.siteUrl || 'https://cambio-uruguay.com')
  let raw: Record<string, any>
  try {
    raw = await createMpCardPayment(order, card, { siteUrl, attempt: turn.attempt })
  } catch (error) {
    // Only the kind of failure: the request carries the card token and the payer's document.
    const status = (error as { statusCode?: number })?.statusCode
    console.warn('[ad-free] card payment', status ?? 'lost')
    if (!isMpRefusal(error)) return answer('unknown')
    await releaseCardAttempt(order._id, turn.attempt)
    // Our credentials, not the person's card.
    if (status === 401 || status === 403) throw noAnswer()
    return answer('rejected', cardRejectionText(null))
  }
  const payment = mapMpPayment(raw)
  if (!payment || !(await applyProviderPayment(payment)).matched) return answer('unknown')
  await releaseCardAttempt(order._id, turn.attempt)
  return payment.status === 'rejected' || payment.status === 'cancelled'
    ? answer('rejected', cardRejectionText(payment.statusDetail))
    : answer(payment.status)
})

async function ownOrder(
  event: Parameters<typeof optionalUser>[0],
  body: Record<string, unknown> | null
): Promise<AdFreeOrderDoc> {
  if (body?.token) return guestOrderOr404(body)
  const session = await optionalUser(event)
  const orderId = typeof body?.orderId === 'string' ? body.orderId : ''
  if (!session || session.anonymous || !/^[a-f0-9]{24}$/.test(orderId)) {
    throw fail(404, 'No encontramos ese aporte.')
  }
  await connectDb()
  const order = await AdFreeOrderModel.findById(orderId).lean()
  if (!order || order.uid !== session.uid) throw fail(404, 'No encontramos ese aporte.')
  return order
}
