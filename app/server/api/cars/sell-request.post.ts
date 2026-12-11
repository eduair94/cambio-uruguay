// «Quiero que automotoras me hagan una oferta» (utils/carSellRequest.ts), from the appraiser.
//
// TODAY IT IS ONLY STORED: no dealer receives anything until the owner has talked to each one
// (decision of 11/12/2026), and the form says so. The record keeps the dealer offer the person saw,
// recomputed here from the same snapshots (a number sent by the browser proves nothing).
//
// Anonymous form, so the same guards as the suggestion box and the detailed review: a honeypot, a
// per-IP limit kept in memory (no IP is stored), the proof of work of the guest alerts and a cap on
// owner notices. A repeat of the same phone, model and year within a day updates nothing and answers
// ok, so a double tap does not create two leads.
import { CarSellRequestModel } from '../../models/CarSellRequest'
import { spendPow } from '../../models/PowSpend'
import { carDealerOfferFor } from '../../utils/carDealerOffer'
import { carContactRateOk } from '../../utils/carContacts'
import { loadCarMarket } from '../../utils/cars'
import { connectDb } from '../../utils/db'
import { isMailerConfigured, sendMail } from '../../utils/mailer'
import { powKey, powSecretFrom, verifySolution } from '../../utils/proofOfWork'
import { escapeTelegramMarkdown, sendTelegram } from '../../utils/telegram'
import { carAppraisalVersionRow } from '../../../utils/carAppraisal'
import { carSellRequestOf } from '../../../utils/carSellRequest'

const perMinute = new Map<string, { count: number; resetAt: number }>()
const perDay = new Map<string, { count: number; resetAt: number }>()
const notices = new Map<string, { count: number; resetAt: number }>()

const usd = (value: number | null | undefined): string =>
  typeof value === 'number' ? `US$ ${value.toLocaleString('es-UY')}` : '—'

export default defineEventHandler(async event => {
  setResponseHeaders(event, {
    'cache-control': 'no-store',
    'x-robots-tag': 'noindex',
    'referrer-policy': 'no-referrer',
  })
  const ip =
    String(getRequestHeader(event, 'cf-connecting-ip') || '').trim() ||
    getRequestIP(event, { xForwardedFor: true }) ||
    'unknown'
  if (!carContactRateOk(perMinute, ip, 3, 60_000) || !carContactRateOk(perDay, ip, 10, 86_400_000))
    throw createError({ statusCode: 429, statusMessage: 'Too many requests' })

  const body = (await readBody(event).catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw createError({ statusCode: 400, statusMessage: 'Invalid request' })
  // Honeypot: a person never sees the field.
  if (body.website) return { ok: true }

  const key = powKey(powSecretFrom(useRuntimeConfig()))
  if (!key) throw createError({ statusCode: 503, statusMessage: 'Bot check unavailable' })
  const pow = body.pow as { signature?: string } | undefined
  const verdict = verifySolution(key, pow)
  if (verdict !== 'ok')
    throw createError({ statusCode: 403, statusMessage: `bot-check:${verdict}` })

  const result = carSellRequestOf(body)
  if ('error' in result)
    throw createError({ statusCode: 400, statusMessage: `invalid:${result.error}` })
  const request = result.request

  const market = await loadCarMarket(request.marketSlug).catch(() => null)
  if (!market) throw createError({ statusCode: 400, statusMessage: 'invalid:model' })

  await connectDb()
  if (!(await spendPow(String(pow?.signature))))
    throw createError({ statusCode: 403, statusMessage: 'bot-check:reused' })

  const repeated = await CarSellRequestModel.exists({
    phone: request.phone,
    marketSlug: request.marketSlug,
    year: request.year,
    createdAt: { $gte: new Date(Date.now() - 86_400_000) },
  })
  if (repeated) return { ok: true }

  const version = carAppraisalVersionRow(market, request.year, request.version)
  const dealerOffer = await carDealerOfferFor(market, {
    year: request.year,
    km: request.km,
    trim: version?.trim ?? null,
    engine: version?.engine ?? null,
    transmission: version?.transmission ?? null,
    priceUsd: request.expectedUsd,
  }).catch(() => null)

  const created = await CarSellRequestModel.create({
    ...request,
    brand: market.brand,
    model: market.model,
    dealerOffer,
    status: 'nuevo',
    notified: false,
  })

  if (carContactRateOk(notices, 'owner', 20, 3_600_000)) {
    const config = useRuntimeConfig()
    const car = `${market.brand} ${market.model} ${request.year}${
      request.km !== null ? `, ${request.km.toLocaleString('es-UY')} km` : ''
    }`
    const offer = dealerOffer
      ? `${usd(dealerOffer.low)} a ${usd(dealerOffer.high)}`
      : 'sin estimación'
    const to = String((config.feedback as { to?: string } | undefined)?.to || '')
    if (to && isMailerConfigured()) {
      sendMail({
        to,
        subject: `Pedido de venta a automotoras: ${car}`,
        text: [
          `Auto: ${car}${request.version ? ` (${request.version})` : ''}`,
          `Espera: ${usd(request.expectedUsd)}`,
          `Pagaría una automotora (estimado): ${offer}`,
          `Departamento: ${request.department}`,
          `Nombre: ${request.name}`,
          `Teléfono: ${request.phone}`,
          request.email ? `Correo: ${request.email}` : '',
          request.notes ? `\nNotas: ${request.notes}` : '',
          '\nTodavía no se le manda a ninguna automotora.',
        ]
          .filter(Boolean)
          .join('\n'),
        ...(request.email ? { replyTo: request.email } : {}),
      })
        .then(() => CarSellRequestModel.updateOne({ _id: created._id }, { notified: true }))
        .catch(error => console.error('[sell-request] email failed', error))
    }
    const chatId = String(config.telegram?.adminChatId || '')
    if (chatId) {
      // No phone in Telegram: the full contact goes only to the owner's inbox.
      void sendTelegram(
        chatId,
        escapeTelegramMarkdown(
          `Pedido de venta a automotoras: ${car}, ${request.department}. Espera ${usd(
            request.expectedUsd
          )}; automotora estimada ${offer}.`
        )
      )
    }
  }

  return { ok: true }
})
