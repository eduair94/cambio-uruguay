// Lista de contactos inmobiliarios para leads B2B. Pública y compartible: el teléfono viaja
// censurado salvo que la sesión tenga el aporte sin anuncios (utils/propertyLeadAccess.ts).
import { connectDb } from '../../utils/db'
import { carContactRateOk } from '../../utils/carContacts'
import { leadAccess } from '../../utils/propertyLeadAccess'
import { leadPipeline, parseLeadQuery } from '../../utils/propertyLeadQuery'
import { LEAD_PAGE_MAX, maskPhone, type LeadRow } from '../../../utils/propertyLeads'
import { PropertyContactModel } from '../../models/PropertyContact'

const bucket = new Map<string, { count: number; resetAt: number }>()

export default defineEventHandler(async event => {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'anon'
  if (!carContactRateOk(bucket, ip, 120, 60_000)) {
    throw createError({
      statusCode: 429,
      statusMessage: 'Demasiadas consultas; probá en un minuto.',
    })
  }

  const query = parseLeadQuery(event)
  const page = Math.max(1, Number(getQuery(event).page) || 1)
  const perPage = Math.min(LEAD_PAGE_MAX, Math.max(5, Number(getQuery(event).perPage) || 25))
  const access = await leadAccess(event)

  await connectDb()
  const [result] = await PropertyContactModel.aggregate<{
    rows: LeadRow[]
    total: { n: number }[]
  }>(leadPipeline(query, (page - 1) * perPage, perPage)).exec()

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
