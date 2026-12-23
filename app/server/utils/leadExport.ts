// Las descargas de las mesas de contactos (viviendas, autos y productos), en un solo lugar: el CSV por
// aviso, el CSV por anunciante (una fila por teléfono) y la libreta de contactos (.vcf) que se
// importa en el celular o en Google Contacts. Los tres salen de las MISMAS filas filtradas que la
// tabla (`propertyLeadQuery.ts`, `carLeadQuery.ts`, `productLeadQuery.ts`). Ver docs/app/PROPERTY_LEADS.md, «Descargas».
import type { H3Event } from 'h3'
import { maskPhone, type LeadExportFormat } from '../../utils/propertyLeads'
import { whatsappCell } from './leadWhatsapp'

/** Una celda de CSV con `;`: comillas siempre, saltos de línea aplanados. */
export function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value)
  return `"${text.replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`
}

/** BOM: Excel en español abre el archivo en UTF-8 sin romper las tildes. */
export function csvDocument(header: readonly string[], rows: readonly unknown[][]): string {
  const lines = [header.join(';'), ...rows.map(row => row.map(csvCell).join(';'))]
  return '\uFEFF' + lines.join('\r\n') + '\r\n'
}

/** Lo que cada mesa sabe de un aviso, reducido a lo que agrupa un anunciante. */
export interface AdvertiserInput {
  phone: string
  name: string | null
  sellerType: string | null
  /** «alquiler», «venta», «Toyota»… lo que se resume en la columna `que_publica`. */
  topic: string | null
  department: string | null
  price: number | null
  currency: string | null
  observedAt: string
  url: string
  title: string | null
  whatsapp: boolean | null
}

export interface Advertiser {
  phone: string
  names: string[]
  sellerType: string | null
  adverts: number
  topics: string[]
  departments: string[]
  priceMin: number | null
  priceMax: number | null
  currency: string | null
  lastObservedAt: string
  url: string
  titles: string[]
  whatsapp: boolean | null
}

const pushUnique = (list: string[], value: string | null, max: number) => {
  if (value && !list.includes(value) && list.length < max) list.push(value)
}

/**
 * Una fila por TELÉFONO, del que más avisos publica al que menos (desempate: el leído más
 * reciente). El rango de precios se arma en la moneda que más usa ese anunciante: mezclar pesos y
 * dólares en un mínimo y un máximo no describe nada.
 */
export function groupAdvertisers(rows: readonly AdvertiserInput[]): Advertiser[] {
  const byPhone = new Map<string, { advertiser: Advertiser; prices: Map<string, number[]> }>()
  for (const row of rows) {
    const key = row.phone.replace(/\D/g, '')
    if (!key) continue
    let entry = byPhone.get(key)
    if (!entry) {
      entry = {
        advertiser: {
          phone: row.phone,
          names: [],
          sellerType: row.sellerType,
          adverts: 0,
          topics: [],
          departments: [],
          priceMin: null,
          priceMax: null,
          currency: null,
          lastObservedAt: row.observedAt,
          url: row.url,
          titles: [],
          whatsapp: row.whatsapp,
        },
        prices: new Map(),
      }
      byPhone.set(key, entry)
    }
    const { advertiser, prices } = entry
    advertiser.adverts++
    pushUnique(advertiser.names, row.name, 3)
    pushUnique(advertiser.topics, row.topic, 6)
    pushUnique(advertiser.departments, row.department, 6)
    pushUnique(advertiser.titles, row.title, 3)
    if (advertiser.whatsapp === null && row.whatsapp !== null) advertiser.whatsapp = row.whatsapp
    if (!advertiser.sellerType && row.sellerType) advertiser.sellerType = row.sellerType
    if (row.observedAt > advertiser.lastObservedAt) {
      advertiser.lastObservedAt = row.observedAt
      advertiser.url = row.url
    }
    if (row.price && row.price > 0 && row.currency) {
      const list = prices.get(row.currency) ?? []
      list.push(row.price)
      prices.set(row.currency, list)
    }
  }
  const result: Advertiser[] = []
  for (const { advertiser, prices } of byPhone.values()) {
    let best: [string, number[]] | null = null
    for (const entry of prices) if (!best || entry[1].length > best[1].length) best = entry
    if (best) {
      advertiser.currency = best[0]
      advertiser.priceMin = Math.min(...best[1])
      advertiser.priceMax = Math.max(...best[1])
    }
    result.push(advertiser)
  }
  return result.sort(
    (a, b) => b.adverts - a.adverts || b.lastObservedAt.localeCompare(a.lastObservedAt)
  )
}

export const ADVERTISER_HEADER = [
  'telefono',
  'censurado',
  'whatsapp',
  'nombre',
  'tipo',
  'avisos',
  'que_publica',
  'departamentos',
  'precio_min',
  'precio_max',
  'moneda',
  'ultimo_leido',
  'aviso_mas_reciente',
] as const

export function advertiserCsv(advertisers: readonly Advertiser[], full: boolean): string {
  return csvDocument(
    ADVERTISER_HEADER,
    advertisers.map(a => [
      full ? a.phone : maskPhone(a.phone),
      full ? 'no' : 'si',
      whatsappCell(a.whatsapp),
      a.names.join(' / '),
      a.sellerType,
      a.adverts,
      a.topics.join(', '),
      a.departments.join(', '),
      a.priceMin,
      a.priceMax,
      a.currency,
      a.lastObservedAt,
      a.url,
    ])
  )
}

/** RFC 6350 §3.4: barra, coma, punto y coma y saltos de línea se escapan en los valores. */
export function vcardText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
}

/**
 * Una tarjeta por anunciante, vCard 3.0 (la que importan iOS, Android y Google Contacts sin
 * preguntar). El nombre lleva la etiqueta de la mesa para que en la libreta se distinga de los
 * contactos propios, y la nota dice qué publica y dónde se leyó el número.
 */
export function advertiserVcf(advertisers: readonly Advertiser[], label: string): string {
  const cards = advertisers.map(a => {
    const name =
      a.names[0] ??
      (a.sellerType === 'private' || a.sellerType === 'particular' ? 'Particular' : 'Anunciante')
    const note = [
      `${a.adverts} ${a.adverts === 1 ? 'aviso' : 'avisos'}`,
      a.topics.length ? a.topics.join(', ') : null,
      a.departments.length ? a.departments.join(', ') : null,
      a.titles[0] ?? null,
      `Leído el ${a.lastObservedAt.slice(0, 10)} en cambio-uruguay.com`,
    ]
      .filter(Boolean)
      .join(' · ')
    const tel = `+${a.phone.replace(/\D/g, '')}`
    return [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${vcardText(`${name} (${label})`)}`,
      `N:${vcardText(`${name} (${label})`)};;;;`,
      a.names[0] ? `ORG:${vcardText(a.names[0])}` : null,
      `TEL;TYPE=CELL:${tel}`,
      `CATEGORIES:${vcardText(label)}`,
      `NOTE:${vcardText(note)}`,
      `URL:${a.url}`,
      'END:VCARD',
    ]
      .filter(Boolean)
      .join('\r\n')
  })
  return cards.join('\r\n') + '\r\n'
}

/** El teléfono de una celda y su columna `censurado`, según el permiso. */
export function exportPhone(phone: string, full: boolean): { phone: string; masked: string } {
  return full ? { phone, masked: 'no' } : { phone: maskPhone(phone), masked: 'si' }
}

/** `format` de la descarga: CSV por aviso si no dice otra cosa. */
export function exportFormat(raw: unknown): LeadExportFormat {
  return raw === 'advertisers' || raw === 'vcf' ? raw : 'csv'
}

/** Cabeceras de un archivo descargado. Los números completos nunca van a una caché compartida. */
export function sendFile(event: H3Event, body: string, type: string, filename: string): string {
  setResponseHeader(event, 'cache-control', 'private, no-store')
  setResponseHeader(event, 'content-type', type)
  setResponseHeader(event, 'content-disposition', `attachment; filename="${filename}"`)
  return body
}
