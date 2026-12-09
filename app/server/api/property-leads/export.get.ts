// Descargas de los leads filtrados: CSV por aviso (por defecto), CSV por anunciante
// (`format=advertisers`, una fila por teléfono) y libreta para el celular (`format=vcf`, sólo con
// aporte). Sin aporte los CSV bajan con los teléfonos censurados. Misma tubería que la tabla: lo que
// se descarga es lo que se está mirando. Ver server/utils/leadExport.ts.
import { connectDb } from '../../utils/db'
import { carContactRateOk } from '../../utils/carContacts'
import { leadAccess } from '../../utils/propertyLeadAccess'
import { leadPipeline, parseLeadQuery } from '../../utils/propertyLeadQuery'
import {
  advertiserCsv,
  advertiserVcf,
  csvDocument,
  exportFormat,
  groupAdvertisers,
  sendFile,
} from '../../utils/leadExport'
import { leadExportLimits, maskPhone, type LeadRow } from '../../../utils/propertyLeads'
import { PropertyContactModel } from '../../models/PropertyContact'
import { whatsappCell } from '../../utils/leadWhatsapp'

const downloads = new Map<string, { count: number; resetAt: number }>()

const SALE_OR_RENT = { rent: 'alquiler', sale: 'venta' } as const
const ORIGIN_LABEL: Record<string, string> = {
  ui_whatsapp: 'whatsapp del aviso',
  ui_call: 'teléfono del aviso',
  page_json: 'respaldo del aviso',
  ml_session: 'Mercado Libre',
}

const HEADER = [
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
] as const

export default defineEventHandler(async event => {
  const format = exportFormat(getQuery(event).format)
  const access = await leadAccess(event)
  if (format === 'vcf' && !access.full) {
    throw createError({
      statusCode: 403,
      statusMessage: 'La libreta de contactos se descarga con el aporte sin anuncios.',
    })
  }
  const limits = leadExportLimits(access.tier)
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'anon'
  // Separate counters per tier: a donor who reaches Empresa mid-hour starts on the bigger budget.
  if (!carContactRateOk(downloads, `${access.tier}:${ip}`, limits.perHour, 3_600_000)) {
    throw createError({
      statusCode: 429,
      statusMessage: 'Demasiadas descargas; probá en una hora.',
    })
  }

  const query = parseLeadQuery(event)
  await connectDb()
  const [result] = await PropertyContactModel.aggregate<{ rows: LeadRow[] }>(
    leadPipeline(query, null, limits.rows)
  ).exec()
  const rows = result?.rows ?? []
  const day = new Date().toISOString().slice(0, 10)

  if (format !== 'csv') {
    const advertisers = groupAdvertisers(
      rows.map(row => ({
        phone: row.phone,
        name: row.agency,
        sellerType: row.sellerType,
        topic: SALE_OR_RENT[row.operation] ?? row.operation,
        department: row.department,
        price: row.price,
        currency: row.currency,
        observedAt: row.observedAt,
        url: row.url,
        title: row.title,
        whatsapp: row.whatsapp,
      }))
    )
    if (format === 'vcf') {
      return sendFile(
        event,
        advertiserVcf(advertisers, 'Inmobiliaria'),
        'text/vcard; charset=utf-8',
        `contactos-inmobiliarios-${day}.vcf`
      )
    }
    return sendFile(
      event,
      advertiserCsv(advertisers, access.full),
      'text/csv; charset=utf-8',
      `anunciantes-inmobiliarios-${day}.csv`
    )
  }

  const body = csvDocument(
    HEADER,
    rows.map(row => [
      SALE_OR_RENT[row.operation] ?? row.operation,
      access.full ? row.phone : maskPhone(row.phone),
      access.full ? 'no' : 'si',
      whatsappCell(row.whatsapp),
      ORIGIN_LABEL[row.origin] ?? row.origin,
      row.agency,
      row.sellerType,
      row.title,
      row.department,
      row.neighborhood,
      row.propertyType,
      row.bedrooms,
      row.price,
      row.currency,
      row.observedAt,
      row.url,
    ])
  )
  return sendFile(event, body, 'text/csv; charset=utf-8', `contactos-inmobiliarios-${day}.csv`)
})
