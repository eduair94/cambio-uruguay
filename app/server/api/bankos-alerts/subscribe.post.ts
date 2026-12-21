// Avisos de descuentos nuevos sin cuenta, paso 1 de la doble confirmación
// (server/utils/bankosGuestAlerts.ts).
//
// Manda un correo a una dirección que escribió un desconocido: las mismas guardas que la alerta de
// cotización sin cuenta (server/api/alerts/subscribe.post.ts), de la más barata a la más cara:
//   1. campo trampa (`website`): lo completan los bots que llenan todo; se finge éxito;
//   2. límite por IP (5 por minuto, por instancia);
//   3. prueba de trabajo firmada, con edad mínima y de un solo uso (utils/proofOfWork.ts);
//   4. un correo de confirmación cada 2 minutos por dirección;
//   5. tope diario global de correos de confirmación (300): el techo de cualquier ataque.
// Contesta { ok: true } a todo pedido válido, haya o no mandado el correo: no dice si una
// dirección ya tenía avisos. Lo pedido queda pendiente hasta que se toca el enlace (confirm.ts): un
// pedido nuevo con la dirección de otro no le cambia las tarjetas.
import { randomBytes } from 'node:crypto'
import { BankosUserCardsModel } from '../../models/BankosUserCards'
import { requireProofOfWork } from '../../utils/botCheck'
import { connectDb } from '../../utils/db'
import { guestUid } from '../../utils/guestAlerts'
import { createIpRateLimit } from '../../utils/ipRateLimit'
import { isMailerConfigured, sendMail } from '../../utils/mailer'
import { isValidEmail, normalizeEmail } from '../../utils/newsletter'
import { retryUpsertRace } from '../../utils/upsertRace'
import {
  BANKOS_GUEST_LIMITS,
  bankosGuestConfirmEmail,
  parseBankosGuestRequest,
} from '../../utils/bankosGuestAlerts'

const rateOk = createIpRateLimit({ max: 5, windowMs: 60_000 })

const sameList = (a: readonly string[] | undefined, b: readonly string[]) =>
  (a ?? []).length === b.length && b.every(item => (a ?? []).includes(item))

export default defineEventHandler(async event => {
  setResponseHeader(event, 'cache-control', 'no-store, max-age=0')
  const body = await readBody<Record<string, unknown>>(event)
  if (body?.website) return { ok: true }

  const request = parseBankosGuestRequest(body)
  if (!request) throw createError({ statusCode: 400, statusMessage: 'invalid alert' })
  const email = normalizeEmail(String(body?.email ?? ''))
  if (!isValidEmail(email)) throw createError({ statusCode: 400, statusMessage: 'Invalid email' })
  if (!isMailerConfigured())
    throw createError({ statusCode: 503, statusMessage: 'Alerts temporarily unavailable' })

  const now = Date.now()
  const ip = getRequestIP(event, { xForwardedFor: true }) || 'unknown'
  if (!rateOk(ip, now)) throw createError({ statusCode: 429, statusMessage: 'Too many requests' })

  // 403 con el motivo: el formulario pide un desafío nuevo y reintenta una vez.
  await requireProofOfWork(body?.pow, now)

  await connectDb()
  const uid = guestUid(email)
  const doc = await BankosUserCardsModel.findOne({ uid })
    .select('cards alertDepartments notifyEmail confirmSentAt confirmedAt')
    .lean()
  // Ya recibe exactamente esto: nada que confirmar.
  if (
    doc?.notifyEmail &&
    sameList(doc.cards, request.cards) &&
    sameList(doc.alertDepartments, request.alertDepartments)
  )
    return { ok: true }
  if (doc?.confirmSentAt && now - +doc.confirmSentAt < BANKOS_GUEST_LIMITS.resendAfterMs)
    return { ok: true }

  const sentToday = await BankosUserCardsModel.countDocuments({
    uid: /^email:/,
    confirmSentAt: { $gte: new Date(now - 24 * 60 * 60_000) },
  })
  if (sentToday >= BANKOS_GUEST_LIMITS.confirmationsPerDay) {
    console.warn('[bankos-alerts/subscribe] daily confirmation cap reached')
    throw createError({ statusCode: 503, statusMessage: 'Alerts temporarily unavailable' })
  }

  const confirmToken = randomBytes(24).toString('hex')
  const expires = new Date(now + BANKOS_GUEST_LIMITS.pendingTtlMs)
  await retryUpsertRace(() =>
    BankosUserCardsModel.updateOne(
      { uid },
      {
        $set: {
          guestEmail: email,
          pendingCards: request.cards,
          pendingDepartments: request.alertDepartments,
          confirmToken,
          confirmSentAt: new Date(now),
          pendingExpiresAt: expires,
          // Un pedido que nunca se confirmó se borra solo; uno confirmado no vence.
          ...(doc?.confirmedAt ? {} : { expireAt: expires }),
        },
        $setOnInsert: { uid, cards: [], notify: false, notifyEmail: false, notifyPush: false },
      },
      { upsert: true }
    )
  )

  // El enlace sale de la URL configurada, nunca del pedido: el Host lo elige quien llama.
  const config = useRuntimeConfig()
  const origin = String(config.public.siteUrl || 'https://cambio-uruguay.com').replace(/\/+$/, '')
  const built = bankosGuestConfirmEmail(
    `${origin}/api/bankos-alerts/confirm?token=${confirmToken}`,
    request
  )
  try {
    await sendMail({ to: email, subject: built.subject, html: built.html, text: built.text })
  } catch (err) {
    console.error('[bankos-alerts/subscribe] confirmation send failed:', (err as Error)?.message)
    throw createError({ statusCode: 502, statusMessage: 'Could not send confirmation email' })
  }
  return { ok: true }
})
