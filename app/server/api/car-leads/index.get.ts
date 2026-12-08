// Lista de contactos de AUTOS para leads B2B. Pública: el teléfono viaja censurado salvo aporte
// sin anuncios, igual que la mesa de viviendas.
import { carContactRateOk } from '../../utils/carContacts'
import { connectDb } from '../../utils/db'
import { leadAccess } from '../../utils/propertyLeadAccess'
import { carLeadPipeline, parseCarLeadQuery } from '../../utils/carLeadQuery'
import { CAR_LEAD_PAGE_MAX, maskPhone, type CarLeadRow } from '../../../utils/propertyLeads'
import { CarContactModel } from '../../models/CarContact'

const bucket = new Map<string, { count: number; resetAt: number }>()

export default defineEventHandler(async event => {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'anon'
  if (!carContactRateOk(bucket, ip, 120, 60_000)) {
    throw createError({
      statusCode: 429,
      statusMessage: 'Demasiadas consultas; probá en un minuto.',
    })
  }
  const query = parseCarLeadQuery(event)
  const page = Math.max(1, Number(getQuery(event).page) || 1)
  const perPage = Math.min(CAR_LEAD_PAGE_MAX, Math.max(5, Number(getQuery(event).perPage) || 25))
  const access = await leadAccess(event)

  await connectDb()
  const [result] = await CarContactModel.aggregate<{ rows: CarLeadRow[]; total: { n: number }[] }>(
    carLeadPipeline(query, (page - 1) * perPage, perPage)
  ).exec()
  const rows = (result?.rows ?? []).map(row =>
    access.full ? { ...row, masked: false } : { ...row, phone: maskPhone(row.phone), masked: true }
  )
  const total = result?.total?.[0]?.n ?? 0

  setResponseHeader(event, 'cache-control', 'private, no-store')
  return {
    rows,
    total,
    page,
    perPage,
    pages: Math.max(1, Math.ceil(total / perPage)),
    access,
    generatedAt: new Date().toISOString(),
  }
})
