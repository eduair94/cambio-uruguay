// CSV de los leads filtrados. Sin aporte baja con los teléfonos censurados; con aporte, completos.
// Misma tubería que la tabla: lo que se descarga es lo que se está mirando.
import { connectDb } from '../../utils/db'
import { carContactRateOk } from '../../utils/carContacts'
import { leadAccess } from '../../utils/propertyLeadAccess'
import { leadPipeline, parseLeadQuery } from '../../utils/propertyLeadQuery'
import { LEAD_EXPORT_MAX, maskPhone, type LeadRow } from '../../../utils/propertyLeads'
import { PropertyContactModel } from '../../models/PropertyContact'
import { whatsappCell } from '../../utils/leadWhatsapp'

const downloads = new Map<string, { count: number; resetAt: number }>()

const cell = (value: unknown): string => {
  const text = value === null || value === undefined ? '' : String(value)
  return `"${text.replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`
}

const SALE_OR_RENT = { rent: 'alquiler', sale: 'venta' } as const
const ORIGIN_LABEL = {
  ui_whatsapp: 'whatsapp del aviso',
  ui_call: 'teléfono del aviso',
  page_json: 'respaldo del aviso',
} as const

export default defineEventHandler(async event => {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'anon'
  if (!carContactRateOk(downloads, ip, 10, 3_600_000)) {
    throw createError({
      statusCode: 429,
      statusMessage: 'Demasiadas descargas; probá en una hora.',
    })
  }

  const query = parseLeadQuery(event)
  const access = await leadAccess(event)
  await connectDb()
  const [result] = await PropertyContactModel.aggregate<{ rows: LeadRow[] }>(
    leadPipeline(query, null, LEAD_EXPORT_MAX)
  ).exec()
  const rows = result?.rows ?? []

  const header = [
    'operacion',
    'telefono',
    'censurado',
    'whatsapp',
    'origen',
    'agencia',
    'anunciante',
    'titulo',
    'departamento',
    'barrio',
    'tipo',
    'dormitorios',
    'precio',
    'moneda',
    'leido',
    'url',
  ]
  const lines = [header.join(';')]
  for (const row of rows) {
    lines.push(
      [
        SALE_OR_RENT[row.operation] ?? row.operation,
        cell(access.full ? row.phone : maskPhone(row.phone)),
        cell(access.full ? 'no' : 'si'),
        whatsappCell(row.whatsapp),
        ORIGIN_LABEL[row.origin] ?? row.origin,
        cell(row.agency),
        cell(row.sellerType),
        cell(row.title),
        cell(row.department),
        cell(row.neighborhood),
        cell(row.propertyType),
        cell(row.bedrooms),
        cell(row.price),
        cell(row.currency),
        cell(row.observedAt),
        cell(row.url),
      ]
        .map(value => (String(value).startsWith('"') ? value : cell(value)))
        .join(';')
    )
  }

  const day = new Date().toISOString().slice(0, 10)
  setResponseHeader(event, 'cache-control', 'private, no-store')
  setResponseHeader(event, 'content-type', 'text/csv; charset=utf-8')
  setResponseHeader(
    event,
    'content-disposition',
    `attachment; filename="contactos-inmobiliarios-${day}.csv"`
  )
  // BOM: Excel en español abre el archivo en UTF-8 sin romper las tildes.
  return '\uFEFF' + lines.join('\r\n') + '\r\n'
})
