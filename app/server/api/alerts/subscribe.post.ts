// Alerta de cotización sin cuenta, paso 1 de la doble confirmación (server/utils/guestAlerts.ts).
//
// Manda un correo a una dirección que escribió un desconocido, así que es exactamente lo que un
// bot querría usar para llenar la casilla de un tercero desde nuestro dominio. Las guardas, de la
// más barata a la más cara:
//   1. campo trampa (`website`): lo completan los bots que llenan todo; se finge éxito;
//   2. límite por IP (5 por minuto, por instancia);
//   3. prueba de trabajo firmada, con edad mínima y de un solo uso (utils/proofOfWork.ts);
//   4. tope por dirección: 5 alertas y un correo de confirmación cada 2 minutos;
//   5. tope diario global de correos de confirmación (300): el techo de cualquier ataque.
// Contesta { ok: true } a todo pedido válido, haya o no mandado el correo: no dice si una
// dirección ya tenía alertas.
import { randomBytes } from 'node:crypto'
import { connectDb } from '../../utils/db'
import { AlertModel } from '../../models/Alert'
import { spendPow } from '../../models/PowSpend'
import { isMailerConfigured, sendMail } from '../../utils/mailer'
import { isValidEmail, normalizeEmail } from '../../utils/newsletter'
import { powKey, powSecretFrom, verifySolution } from '../../utils/proofOfWork'
import {
  GUEST_ALERT_LIMITS,
  buildGuestAlertConfirmEmail,
  guestAlertRule,
  guestAlertWhat,
  guestUid,
  normalizeGuestLang,
  parseGuestAlert,
} from '../../utils/guestAlerts'

const hits = new Map<string, { count: number; resetAt: number }>()
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 5

function rateOk(ip: string, now: number): boolean {
  const rec = hits.get(ip)
  if (!rec || now > rec.resetAt) {
    if (hits.size > 10_000) hits.clear()
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS })
    return true
  }
  rec.count += 1
  return rec.count <= MAX_PER_WINDOW
}

export default defineEventHandler(async event => {
  setResponseHeader(event, 'cache-control', 'no-store, max-age=0')
  const body = await readBody<Record<string, unknown>>(event)
  if (body?.website) return { ok: true }

  const input = parseGuestAlert(body)
  if (!input) throw createError({ statusCode: 400, statusMessage: 'invalid alert' })
  const email = normalizeEmail(String(body?.email ?? ''))
  if (!isValidEmail(email)) throw createError({ statusCode: 400, statusMessage: 'Invalid email' })
  if (!isMailerConfigured())
    throw createError({ statusCode: 503, statusMessage: 'Alerts temporarily unavailable' })

  const now = Date.now()
  const ip = getRequestIP(event, { xForwardedFor: true }) || 'unknown'
  if (!rateOk(ip, now)) throw createError({ statusCode: 429, statusMessage: 'Too many requests' })

  const config = useRuntimeConfig()
  const key = powKey(powSecretFrom(config))
  if (!key) throw createError({ statusCode: 503, statusMessage: 'Bot check unavailable' })
  const pow = body?.pow as { signature?: string } | undefined
  const verdict = verifySolution(key, pow, now)
  // 403 con el motivo: el formulario pide un desafío nuevo y reintenta una vez.
  if (verdict !== 'ok')
    throw createError({ statusCode: 403, statusMessage: `bot-check:${verdict}` })

  await connectDb()
  if (!(await spendPow(String(pow?.signature))))
    throw createError({ statusCode: 403, statusMessage: 'bot-check:reused' })

  const lang = normalizeGuestLang(body?.locale)
  const uid = guestUid(email)
  const rule = guestAlertRule(input.intent)
  const mine = await AlertModel.find({ uid })
    .select('currency kind op target active confirmSentAt +confirmToken')
    .lean()
  const same = mine.find(
    a =>
      a.currency === input.currency &&
      a.kind === rule.kind &&
      a.op === rule.op &&
      a.target === input.target
  )
  // Ya activa: nada que confirmar.
  if (same?.active) return { ok: true }
  const lastSent = Math.max(0, ...mine.map(a => (a.confirmSentAt ? +a.confirmSentAt : 0)))
  if (now - lastSent < GUEST_ALERT_LIMITS.resendAfterMs) return { ok: true }
  if (!same && mine.length >= GUEST_ALERT_LIMITS.perAddress) return { ok: true }

  const sentToday = await AlertModel.countDocuments({
    uid: /^email:/,
    confirmSentAt: { $gte: new Date(now - 24 * 60 * 60_000) },
  })
  if (sentToday >= GUEST_ALERT_LIMITS.confirmationsPerDay) {
    console.warn('[alerts/subscribe] daily confirmation cap reached')
    throw createError({ statusCode: 503, statusMessage: 'Alerts temporarily unavailable' })
  }

  const confirmToken = same?.confirmToken || randomBytes(24).toString('hex')
  const pendingExpiresAt = new Date(now + GUEST_ALERT_LIMITS.pendingTtlMs)
  const sentAt = new Date(now)
  if (same) {
    await AlertModel.updateOne(
      { _id: same._id, active: false },
      { $set: { confirmSentAt: sentAt, pendingExpiresAt, language: lang } }
    )
  } else {
    await AlertModel.create({
      uid,
      guestEmail: email,
      currency: input.currency,
      origin: 'any',
      kind: rule.kind,
      op: rule.op,
      target: input.target,
      // Sólo correo: push y Telegram necesitan una cuenta.
      channels: { push: false, email: true, telegram: false },
      active: false,
      armed: true,
      lastFiredAt: null,
      confirmToken,
      pendingExpiresAt,
      confirmSentAt: sentAt,
      language: lang,
    })
  }

  // El enlace sale de la URL configurada, nunca del pedido: el Host lo elige quien llama.
  const origin = String(config.public.siteUrl || 'https://cambio-uruguay.com').replace(/\/+$/, '')
  const what = guestAlertWhat(
    { currency: input.currency, kind: rule.kind, target: input.target },
    lang
  )
  const built = buildGuestAlertConfirmEmail(
    lang,
    `${origin}/api/alerts/confirm?token=${confirmToken}`,
    what
  )
  try {
    await sendMail({ to: email, subject: built.subject, html: built.html, text: built.text })
  } catch (err) {
    console.error('[alerts/subscribe] confirmation send failed:', (err as Error)?.message)
    throw createError({ statusCode: 502, statusMessage: 'Could not send confirmation email' })
  }
  return { ok: true }
})
