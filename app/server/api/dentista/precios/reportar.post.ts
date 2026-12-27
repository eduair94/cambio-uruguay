// POST /api/dentista/precios/reportar — «Contá cuánto pagaste» (components/dentist/PaidReport.vue).
//
// Anónimo, con las guardas de los otros formularios del sitio: trampa, límite por conexión en memoria,
// listas cerradas en cada campo y la prueba de trabajo al final, que es la cara. Nunca se guarda la IP:
// sólo un HMAC, para que la misma persona corrija su dato en vez de sumar otro.
import { createHmac } from 'node:crypto'
import { uruguayToday } from '../../../../utils/bankosTerms'
import { dentalReportsOf } from '../../../../utils/dentalPrices'
import { EMPRENDIMIENTO_DEPARTAMENTOS } from '../../../../utils/emprendimientos'
import { DentalPriceReportModel } from '../../../models/DentalPriceReport'
import { requireProofOfWork } from '../../../utils/botCheck'
import { carContactRateOk } from '../../../utils/carContacts'
import { clientNetwork } from '../../../utils/clientNetwork'
import { powKey, powSecretFrom } from '../../../utils/proofOfWork'

const DEPARTMENTS = EMPRENDIMIENTO_DEPARTAMENTOS.map(({ slug }) => slug)
const perMinute = new Map<string, { count: number; resetAt: number }>()
const perDay = new Map<string, { count: number; resetAt: number }>()

export default defineEventHandler(async event => {
  setResponseHeaders(event, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' })
  const network = clientNetwork(
    String(getRequestHeader(event, 'cf-connecting-ip') || '').trim() ||
      getRequestIP(event, { xForwardedFor: true }) ||
      'unknown'
  )
  if (
    !carContactRateOk(perMinute, network, 4, 60_000) ||
    !carContactRateOk(perDay, network, 15, 86_400_000)
  )
    throw createError({ statusCode: 429, statusMessage: 'Too many reports' })

  const body = (await readBody(event).catch(() => null)) as Record<string, unknown> | null
  // Trampa: una persona no ve el campo.
  if (body?.website) return { ok: true }
  const parsed = dentalReportsOf(body, DEPARTMENTS, uruguayToday())
  if ('errors' in parsed)
    throw createError({ statusCode: 400, statusMessage: `invalid:${parsed.errors.join(',')}` })

  // 403 `bot-check:<motivo>`: el formulario pide otra prueba y reintenta. Deja la base conectada.
  await requireProofOfWork(body?.pow)
  const key = powKey(powSecretFrom(useRuntimeConfig()))!
  const person = createHmac('sha256', key).update(`dental-price:${network}`).digest('hex')
  await DentalPriceReportModel.bulkWrite(
    parsed.reports.map(report => ({
      updateOne: {
        filter: { person, treatment: report.treatment, month: report.month },
        update: { $set: { ...report, person } },
        upsert: true,
      },
    })),
    { ordered: false }
  )
  return { ok: true }
})
