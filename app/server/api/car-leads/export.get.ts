// Descargas de los leads de autos filtrados: CSV por aviso (por defecto), CSV por anunciante
// (`format=advertisers`) y libreta para el celular (`format=vcf`, sólo con aporte). Sin aporte los
// CSV bajan censurados. Ver server/utils/leadExport.ts.
import { carContactRateOk } from '../../utils/carContacts'
import { connectDb } from '../../utils/db'
import { leadAccess } from '../../utils/propertyLeadAccess'
import { carLeadPipeline, parseCarLeadQuery } from '../../utils/carLeadQuery'
import {
  advertiserCsv,
  advertiserVcf,
  csvDocument,
  exportFormat,
  groupAdvertisers,
  sendFile,
} from '../../utils/leadExport'
import { leadExportLimits, maskPhone, type CarLeadRow } from '../../../utils/propertyLeads'
import { CarContactModel } from '../../models/CarContact'
import { whatsappCell } from '../../utils/leadWhatsapp'

const downloads = new Map<string, { count: number; resetAt: number }>()
const ORIGIN_LABEL: Record<string, string> = {
  advert_text: 'texto del aviso',
  dealer_site: 'página de la automotora',
  ml_session: 'Mercado Libre',
}

const HEADER = [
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
  'pagaria_automotora_usd',
  'distancia_automotora',
  'dice_negociable',
  'origen',
  'fuente',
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
  const query = parseCarLeadQuery(event)
  await connectDb()
  const [result] = await CarContactModel.aggregate<{ rows: CarLeadRow[] }>(
    carLeadPipeline(query, null, limits.rows)
  ).exec()
  const rows = result?.rows ?? []
  const day = new Date().toISOString().slice(0, 10)

  if (format !== 'csv') {
    const advertisers = groupAdvertisers(
      rows.map(row => ({
        phone: row.phone,
        name: row.dealerName,
        sellerType: row.sellerType,
        topic: row.brand || null,
        department: row.department,
        price: row.price,
        currency: row.currency,
        observedAt: row.observedAt,
        url: row.url,
        title: row.title || [row.brand, row.model, row.year].filter(Boolean).join(' ') || null,
        whatsapp: row.whatsapp,
      }))
    )
    if (format === 'vcf') {
      return sendFile(
        event,
        advertiserVcf(advertisers, 'Autos'),
        'text/vcard; charset=utf-8',
        `contactos-autos-${day}.vcf`
      )
    }
    return sendFile(
      event,
      advertiserCsv(advertisers, access.full),
      'text/csv; charset=utf-8',
      `anunciantes-autos-${day}.csv`
    )
  }

  const body = csvDocument(
    HEADER,
    rows.map(row => [
      row.brand,
      row.model,
      row.year,
      row.km,
      row.price,
      row.currency,
      row.fuel,
      row.bodyType,
      row.sellerType,
      row.dealerName,
      row.department,
      row.neighborhood,
      access.full ? row.phone : maskPhone(row.phone),
      access.full ? 'no' : 'si',
      whatsappCell(row.whatsapp),
      row.dealerMid ?? '',
      row.dealerGap ?? '',
      row.saysNegotiable ? 'si' : 'no',
      ORIGIN_LABEL[row.origin] ?? row.origin,
      row.sourceName,
      row.observedAt,
      row.url,
    ])
  )
  return sendFile(event, body, 'text/csv; charset=utf-8', `contactos-autos-${day}.csv`)
})
