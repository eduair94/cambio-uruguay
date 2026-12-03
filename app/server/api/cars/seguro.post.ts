// «¿Cuánto pagás de seguro?» (components/cars/InsuranceAnswer.vue). Anónimo como el buzón del sitio:
// trampa para bots, límite por IP en memoria (no se guarda ninguna) y listas cerradas en cada campo.
// Repetir la respuesta desde el mismo navegador la corrige, no suma otra.
import { carInsuranceAnswerOf } from '../../../utils/carOwnership'
import { CAR_DEPARTMENTS } from '../../../utils/cars'
import { CarInsuranceAnswerModel } from '../../models/CarInsuranceAnswer'
import { carContactRateOk } from '../../utils/carContacts'
import { connectDb } from '../../utils/db'

const perMinute = new Map<string, { count: number; resetAt: number }>()
const perDay = new Map<string, { count: number; resetAt: number }>()

export default defineEventHandler(async event => {
  setResponseHeaders(event, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' })
  const body = (await readBody<Record<string, unknown>>(event)) ?? {}
  if (body.website) return { ok: true }

  const ip = getRequestIP(event, { xForwardedFor: true }) || 'unknown'
  if (!carContactRateOk(perMinute, ip, 4, 60_000) || !carContactRateOk(perDay, ip, 15, 86_400_000))
    throw createError({ statusCode: 429, statusMessage: 'Too many answers' })

  const answer = carInsuranceAnswerOf(body, CAR_DEPARTMENTS, new Date().getUTCFullYear())
  if ('error' in answer)
    throw createError({ statusCode: 400, statusMessage: `Invalid answer: ${answer.error}` })

  await connectDb()
  await CarInsuranceAnswerModel.updateOne(
    { clientId: answer.clientId, marketSlug: answer.marketSlug, cover: answer.cover },
    { $set: answer },
    { upsert: true }
  )
  return { ok: true }
})
