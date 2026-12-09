// CSV de los leads de autos filtrados: sin aporte baja censurado.
import { carContactRateOk } from '../../utils/carContacts'
import { connectDb } from '../../utils/db'
import { leadAccess } from '../../utils/propertyLeadAccess'
import { carLeadPipeline, parseCarLeadQuery } from '../../utils/carLeadQuery'
import { CAR_LEAD_EXPORT_MAX, maskPhone, type CarLeadRow } from '../../../utils/propertyLeads'
import { CarContactModel } from '../../models/CarContact'
import { whatsappCell } from '../../utils/leadWhatsapp'

const downloads = new Map<string, { count: number; resetAt: number }>()
const cell = (value: unknown): string => {
  const text = value === null || value === undefined ? '' : String(value)
  return `"${text.replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`
}
const ORIGIN_LABEL = {
  advert_text: 'texto del aviso',
  dealer_site: 'página de la automotora',
  ml_session: 'Mercado Libre',
} as const

export default defineEventHandler(async event => {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'anon'
  if (!carContactRateOk(downloads, ip, 10, 3_600_000)) {
    throw createError({
      statusCode: 429,
      statusMessage: 'Demasiadas descargas; probá en una hora.',
    })
  }
  const query = parseCarLeadQuery(event)
  const access = await leadAccess(event)
  await connectDb()
  const [result] = await CarContactModel.aggregate<{ rows: CarLeadRow[] }>(
    carLeadPipeline(query, null, CAR_LEAD_EXPORT_MAX)
  ).exec()
  const rows = result?.rows ?? []

  const header = [
    'marca',
    'modelo',
    'anio',
    'km',
    'precio',
    'moneda',
    'combustible',
    'carroceria',
    'vendedor',
    'automotora',
    'departamento',
    'barrio',
    'telefono',
    'censurado',
    'whatsapp',
    'origen',
    'fuente',
    'leido',
    'url',
  ]
  const lines = [header.join(';')]
  for (const row of rows) {
    lines.push(
      [
        cell(row.brand),
        cell(row.model),
        cell(row.year),
        cell(row.km),
        cell(row.price),
        cell(row.currency),
        cell(row.fuel),
        cell(row.bodyType),
        cell(row.sellerType),
        cell(row.dealerName),
        cell(row.department),
        cell(row.neighborhood),
        cell(access.full ? row.phone : maskPhone(row.phone)),
        cell(access.full ? 'no' : 'si'),
        cell(whatsappCell(row.whatsapp)),
        ORIGIN_LABEL[row.origin] ?? row.origin,
        cell(row.sourceName),
        cell(row.observedAt),
        cell(row.url),
      ].join(';')
    )
  }

  const day = new Date().toISOString().slice(0, 10)
  setResponseHeader(event, 'cache-control', 'private, no-store')
  setResponseHeader(event, 'content-type', 'text/csv; charset=utf-8')
  setResponseHeader(
    event,
    'content-disposition',
    `attachment; filename="contactos-autos-${day}.csv"`
  )
  return '\uFEFF' + lines.join('\r\n') + '\r\n'
})
