// Starts one ad-free donation: validates, writes the order, asks the provider for a hosted payment
// page and returns its URL. The owner comes from the SESSION, never from the body. Without a session
// (or with a guest Firebase session, which is a browser and not a person) the order is a GUEST
// order: it belongs to nobody yet, and the claim token returned once moves it to the account the
// buyer signs in with afterwards (POST /api/me/ad-free/claim). Asking for an account before showing
// the payment page lost most buyers (docs/superpowers/specs/2026-12-09-aporte-conversion-design.md).
// A monthly donation (`period: 'month'`) is the exception: a subscription needs an account to be
// seen and cancelled from, so it is refused without one.
import { randomBytes } from 'node:crypto'
import { AdFreeOrderModel } from '../../../models/AdFreeOrder'
import { AD_FREE_AMOUNTS } from '../../../../utils/adFree'
import { optionalUser } from '../../../utils/auth'
import { newClaimToken } from '../../../utils/adFreeStore'
import { carContactRateOk } from '../../../utils/carContacts'
import { parseCheckoutRequest } from '../../../utils/adFreeCheckout'
import { founderStatus } from '../../../utils/adFreeFounders'
import { connectDb } from '../../../utils/db'
import {
  createMpPreference,
  createMpSubscriptionPlan,
  mpConfigured,
} from '../../../utils/mercadoPago'
import { createPpOrder, createPpSubscription, ppConfigured } from '../../../utils/paypal'
import { visitorIp } from '../../../utils/ipRateLimit'

const MAX_ORDERS_PER_HOUR = 10
// Guest orders are counted per IP in this worker (two workers: twice this at most).
const guestOrders = new Map<string, { count: number; resetAt: number }>()

export default defineEventHandler(async event => {
  const session = await optionalUser(event)
  const user = session && !session.anonymous ? session : null
  setResponseHeader(event, 'cache-control', 'private, no-store')
  const parsed = parseCheckoutRequest(await readBody(event).catch(() => null), {
    mercadopago: mpConfigured(),
    paypal: ppConfigured(),
  })
  if (parsed.ok === false) {
    throw createError({ statusCode: parsed.status, statusMessage: parsed.message })
  }
  const { provider, amount, remindIfUnpaid, period, plan, founder, method } = parsed.value
  if (period === 'month' && !user) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Para aportar todos los meses, iniciá sesión: así lo ves y lo cancelás acá.',
    })
  }

  await connectDb()
  if (founder) {
    // The limits the page announces are the server's: no founder price after the close or once
    // the spots are gone, whatever the page still shows.
    const offer = await founderStatus({ fresh: true })
    if (!offer.open) {
      throw createError({
        statusCode: 409,
        statusMessage:
          offer.left === 0
            ? 'Los lugares de socio fundador ya se completaron. Podés aportar al precio normal.'
            : 'La oferta de socio fundador ya cerró. Podés aportar al precio normal.',
      })
    }
  }
  const ip = visitorIp(event)
  const tooMany = user
    ? (await AdFreeOrderModel.countDocuments({
        uid: user.uid,
        createdAt: { $gte: new Date(Date.now() - 3_600_000) },
      })) >= MAX_ORDERS_PER_HOUR
    : !carContactRateOk(guestOrders, ip, MAX_ORDERS_PER_HOUR, 3_600_000)
  if (tooMany) {
    throw createError({
      statusCode: 429,
      statusMessage: 'Demasiados intentos seguidos. Probá de nuevo en una hora.',
    })
  }

  const claim = user ? null : newClaimToken()
  const order = await AdFreeOrderModel.create({
    _id: randomBytes(12).toString('hex'),
    uid: user?.uid ?? null,
    claimHash: claim?.hash ?? null,
    provider,
    amount,
    currency: AD_FREE_AMOUNTS[provider].currency,
    period,
    plan,
    founder,
    method,
    arm: parsed.value.arm,
    origin: parsed.value.origin,
    oneTimeChoice: parsed.value.oneTimeChoice,
    providerRef: null,
    // A guest order has nobody to write to: the box only shows with an account, and only an account
    // with an address can ask for it.
    remindIfUnpaid: Boolean(user?.email) && remindIfUnpaid,
  })
  // Paid with the form on the page (card.post.ts): there is no provider page to open.
  if (method === 'card') {
    return { orderId: order._id, ...(claim ? { claimToken: claim.token } : {}) }
  }
  const siteUrl = String(
    useRuntimeConfig(event).public.siteUrl || 'https://cambio-uruguay.com'
  ).replace(/\/$/, '')

  try {
    const created =
      period === 'month' && plan
        ? provider === 'mercadopago'
          ? await createMpSubscriptionPlan(
              { _id: order._id, amount: order.amount, currency: order.currency, plan, founder },
              { siteUrl }
            )
          : await createPpSubscription(order, { siteUrl })
        : provider === 'mercadopago'
          ? await createMpPreference(order, { email: user?.email ?? null, siteUrl })
          : await createPpOrder(order, { siteUrl })
    await AdFreeOrderModel.updateOne({ _id: order._id }, { $set: { providerRef: created.id } })
    // The token is answered once and never stored in clear: the tab keeps it for the claim.
    return { orderId: order._id, url: created.url, ...(claim ? { claimToken: claim.token } : {}) }
  } catch (error) {
    console.error(
      `[ad-free] ${provider} checkout failed`,
      error instanceof Error ? error.message : error
    )
    throw createError({
      statusCode: 502,
      statusMessage:
        provider === 'mercadopago'
          ? 'Mercado Pago no respondió. Probá de nuevo en un rato.'
          : 'PayPal no respondió. Probá de nuevo en un rato.',
    })
  }
})
