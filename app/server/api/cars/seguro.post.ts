// «¿Cuánto pagás de seguro?» (components/cars/InsuranceAnswer.vue). Anónimo como el buzón del sitio:
// trampa para bots, límite por IP en memoria (no se guarda ninguna), listas cerradas en cada campo y,
// al final, la prueba de trabajo de la alerta sin cuenta (server/utils/botCheck.ts), que es la guarda
// cara: una por envío. Repetir la respuesta desde el mismo navegador la corrige, no suma otra. Nunca se
// guarda nada de la persona: `carInsuranceAnswerOf` arma la respuesta campo por campo.
import { carInsuranceAnswerOf } from '../../../utils/carOwnership'
import { CAR_DEPARTMENTS } from '../../../utils/cars'
import { CarInsuranceAnswerModel } from '../../models/CarInsuranceAnswer'
import { carContactRateOk } from '../../utils/carContacts'
import { requireProofOfWork } from '../../utils/botCheck'
import { visitorIp } from '../../utils/ipRateLimit'

const perMinute = new Map<string, { count: number; resetAt: number }>()
const perDay = new Map<string, { count: number; resetAt: number }>()

export default defineEventHandler(async event => {
  setResponseHeaders(event, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' })
  const body = (await readBody<Record<string, unknown>>(event)) ?? {}
  if (body.website) return { ok: true }

  const ip = visitorIp(event)
  if (!carContactRateOk(perMinute, ip, 4, 60_000) || !carContactRateOk(perDay, ip, 15, 86_400_000))
    throw createError({ statusCode: 429, statusMessage: 'Too many answers' })

  const answer = carInsuranceAnswerOf(body, CAR_DEPARTMENTS, new Date().getUTCFullYear())
  if ('error' in answer)
    throw createError({ statusCode: 400, statusMessage: `Invalid answer: ${answer.error}` })

  // 403 `bot-check:<motivo>`: el formulario pide otra prueba y reintenta una vez. Deja la base conectada.
  await requireProofOfWork(body.pow)
  await CarInsuranceAnswerModel.updateOne(
    { clientId: answer.clientId, marketSlug: answer.marketSlug, cover: answer.cover },
    { $set: answer },
    { upsert: true }
  )
  return { ok: true }
})
