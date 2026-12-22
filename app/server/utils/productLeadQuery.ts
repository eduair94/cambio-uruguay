// Consulta de la mesa de leads de PRODUCTOS: misma tubería para la tabla, las descargas y el aviso
// diario. Fuente: `advertcontacts` (privada), donde cada contacto ya lleva copiado lo que su
// directorio dice del aviso, así que no cruza ninguna otra colección salvo WhatsApp.
import { getQuery, type H3Event } from 'h3'
import {
  LEAD_DEPARTMENTS,
  PRODUCT_LEAD_CONDITIONS,
  PRODUCT_LEAD_SELLERS,
  PRODUCT_LEAD_SORTS,
  PRODUCT_LEAD_SOURCES,
  PRODUCT_LEAD_VERTICALS,
  escapeRegex,
  type ProductLeadCategory,
  type WaFilter,
} from '../../utils/propertyLeads'
import { multiFilterLike, multiFilterMatch, multiFilterOf } from '../../utils/multiFilter'
import { waFilterFrom, withWhatsapp } from './leadWhatsapp'

export interface ProductLeadQuery {
  q: string | null
  /** Varias opciones separadas por coma (utils/multiFilter.ts); vacío = sin filtro. */
  category: string
  condition: string
  sellerType: string
  department: string
  source: string
  priceMin: number | null
  priceMax: number | null
  currency: 'UYU' | 'USD' | null
  days: number | null
  whatsapp: WaFilter | null
  sort: string
  order: 1 | -1
}

type RawQuery = Record<string, unknown>

const amount = (value: unknown): number | null => {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  if (String(value).trim() === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : null
}

export function parseProductLeadQuery(event: H3Event): ProductLeadQuery {
  return productLeadQueryFrom(getQuery(event))
}

export function productLeadQueryFrom(source: RawQuery): ProductLeadQuery {
  const q = typeof source.q === 'string' ? source.q.trim().slice(0, 80) : ''
  return {
    q: q || null,
    category: multiFilterLike(source.category, /^[a-z0-9-]{1,40}$/, true),
    condition: multiFilterOf(source.condition, PRODUCT_LEAD_CONDITIONS),
    sellerType: multiFilterOf(source.sellerType, PRODUCT_LEAD_SELLERS),
    department: multiFilterOf(source.department, LEAD_DEPARTMENTS),
    source: multiFilterOf(source.source, PRODUCT_LEAD_SOURCES),
    priceMin: amount(source.priceMin),
    priceMax: amount(source.priceMax),
    currency: source.currency === 'UYU' || source.currency === 'USD' ? source.currency : null,
    days: amount(source.days) || null,
    whatsapp: waFilterFrom(source.wa),
    sort: (PRODUCT_LEAD_SORTS as readonly unknown[]).includes(source.sort)
      ? (source.sort as string)
      : 'observedAt',
    order: source.order === 'asc' ? 1 : -1,
  }
}

/** Un contacto de la mesa: de sus directorios y con número (los avisos pendientes no lo tienen). */
export function productLeadScope(): Record<string, unknown> {
  return { vertical: { $in: [...PRODUCT_LEAD_VERTICALS] }, phone: { $type: 'string' } }
}

export function productLeadPipeline(
  query: ProductLeadQuery,
  skip: number | null,
  limit: number | null,
  /** Sólo esos avisos: el aviso diario de una búsqueda guardada (server/utils/leadAlertSource.ts). */
  only?: string[]
): Record<string, unknown>[] {
  const match: Record<string, unknown> = productLeadScope()
  if (only) match.advertId = { $in: only }
  if (query.source) match.source = multiFilterMatch(query.source)
  if (query.days)
    match.observedAt = { $gte: new Date(Date.now() - query.days * 86_400_000).toISOString() }
  for (const key of ['category', 'condition', 'sellerType', 'department'] as const) {
    if (query[key]) match[`listing.${key}`] = multiFilterMatch(query[key])
  }
  if (query.currency) match['listing.currency'] = query.currency
  if (query.priceMin !== null || query.priceMax !== null) {
    match['listing.price'] = {
      ...(query.priceMin !== null ? { $gte: query.priceMin } : {}),
      ...(query.priceMax !== null ? { $lte: query.priceMax } : {}),
    }
  }
  if (query.q) {
    const rx = new RegExp(escapeRegex(query.q), 'i')
    match.$or = [
      { 'listing.title': rx },
      { 'listing.categoryLabel': rx },
      { 'listing.location': rx },
    ]
  }

  const pipeline: Record<string, unknown>[] = [
    { $match: match },
    { $replaceWith: { $mergeObjects: ['$listing', '$$ROOT', { id: '$advertId' }] } },
  ]

  const sort: Record<string, 1 | -1> = { [query.sort]: query.order }
  if (query.sort !== 'observedAt') sort.observedAt = -1
  sort.id = 1
  const page: Record<string, unknown>[] = [{ $sort: sort }]
  if (skip !== null) page.push({ $skip: skip })
  if (limit !== null) page.push({ $limit: limit })
  const project = {
    $project: {
      _id: 0,
      id: 1,
      phone: 1,
      source: 1,
      category: 1,
      categoryLabel: 1,
      title: 1,
      condition: 1,
      sellerType: 1,
      price: 1,
      currency: 1,
      department: 1,
      location: 1,
      observedAt: 1,
      url: 1,
      whatsapp: 1,
      whatsappCheckedAt: 1,
    },
  }
  const { pipeline: filtered, rows } = withWhatsapp(query.whatsapp, pipeline, page, project)
  filtered.push({ $facet: { rows, total: [{ $count: 'n' }] } })
  return filtered
}

/** Los rubros que hoy tienen contactos, del que más al que menos: las opciones del filtro. */
export function productLeadCategoriesPipeline(): Record<string, unknown>[] {
  return [
    { $match: productLeadScope() },
    {
      $group: {
        _id: '$listing.category',
        label: { $first: '$listing.categoryLabel' },
        count: { $sum: 1 },
      },
    },
    { $sort: { count: -1, _id: 1 } },
  ]
}

export function readProductLeadCategories(
  rows: readonly { _id?: unknown; label?: unknown; count?: unknown }[]
): ProductLeadCategory[] {
  return rows.flatMap(row =>
    typeof row._id === 'string' && row._id
      ? [{ value: row._id, label: String(row.label ?? row._id), count: Number(row.count) || 0 }]
      : []
  )
}
