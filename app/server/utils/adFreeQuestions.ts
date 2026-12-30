// «¿Se acreditó este pago?» asks Mercado Pago or PayPal every time, so one network gets a ceiling
// over the three doors together: guest-confirm, claim and confirm. A return asks up to six times in
// fifteen seconds; sixty leaves room for several, and for the people who share a mobile address.
// The page takes a 429 as «no answer yet», never as «not paid».
import type { H3Event } from 'h3'
import { createIpRateLimit, visitorIp } from './ipRateLimit'

const withinLimit = createIpRateLimit({ max: 60, windowMs: 10 * 60_000 })

export function limitOrderQuestions(event: H3Event) {
  if (withinLimit(visitorIp(event), Date.now())) return
  throw createError({
    statusCode: 429,
    statusMessage: 'Demasiadas consultas seguidas. Probá de nuevo en 10 minutos.',
  })
}
