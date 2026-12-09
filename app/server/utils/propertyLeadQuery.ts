// Arma la consulta de la vista de leads: misma tubería para la tabla y para el CSV, así lo que se
// descarga es exactamente lo filtrado.
import { getQuery, type H3Event } from 'h3'
import { escapeRegex, type WaFilter } from '../../utils/propertyLeads'
import { parseWaFilter, withWhatsapp } from './leadWhatsapp'

export interface LeadQuery {
  q: string | null
  operation: 'rent' | 'sale' | null
  department: string | null
  neighborhood: string | null
  propertyType: string | null
  bedrooms: number | null
  priceMin: number | null
  priceMax: number | null
  currency: string | null
  agency: string | null
  sellerType: string | null
  origin: string | null
  days: number | null
  whatsapp: WaFilter | null
  sort: string
  order: 1 | -1
}

const text = (event: H3Event, name: string, max = 80): string | null => {
  const raw = getQuery(event)[name]
  const value = typeof raw === 'string' ? raw.trim() : ''
  return value ? value.slice(0, max) : null
}

const int = (event: H3Event, name: string): number | null => {
  const value = Number(getQuery(event)[name])
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : null
}

export function parseLeadQuery(event: H3Event): LeadQuery {
  const sortRaw = text(event, 'sort', 20)
  const orderRaw = text(event, 'order', 6)
  return {
    q: text(event, 'q', 80),
    operation:
      text(event, 'operation', 8) === 'sale'
        ? 'sale'
        : text(event, 'operation') === 'rent'
          ? 'rent'
          : null,
    department: text(event, 'department', 40),
    neighborhood: text(event, 'neighborhood', 60),
    propertyType: text(event, 'propertyType', 30),
    bedrooms: int(event, 'bedrooms'),
    priceMin: int(event, 'priceMin'),
    priceMax: int(event, 'priceMax'),
    currency: text(event, 'currency', 3)?.toUpperCase() ?? null,
    agency: text(event, 'agency', 60),
    sellerType: text(event, 'sellerType', 20),
    origin: text(event, 'origin', 20),
    days: int(event, 'days'),
    whatsapp: parseWaFilter(event),
    sort: ['observedAt', 'price', 'agency', 'department'].includes(sortRaw ?? '')
      ? (sortRaw as string)
      : 'observedAt',
    order: orderRaw === 'asc' ? 1 : -1,
  }
}

const PROPERTY_FIELDS = {
  title: 1,
  department: 1,
  neighborhood: 1,
  propertyType: 1,
  bedrooms: 1,
  price: 1,
  currency: 1,
} as const

/** La tubería común. `skip`/`limit` en `null` para el CSV (sin paginar). */
export function leadPipeline(
  query: LeadQuery,
  skip: number | null,
  limit: number | null
): Record<string, unknown>[] {
  const base: Record<string, unknown> = {}
  if (query.operation) base.operation = query.operation
  if (query.origin) base.origin = query.origin
  if (query.sellerType) base.sellerType = query.sellerType
  if (query.agency) base.agency = new RegExp(escapeRegex(query.agency), 'i')
  if (query.days)
    base.observedAt = { $gte: new Date(Date.now() - query.days * 86_400_000).toISOString() }

  // El aviso puede ser de alquiler o de venta: se busca en la colección que corresponde a la
  // operación del contacto y se toma el primero que exista.
  const pipeline: Record<string, unknown>[] = [
    { $match: base },
    // El Mongo del VPS no acepta `localField`/`foreignField` junto con `pipeline`: va `let`+`$expr`.
    {
      $lookup: {
        from: 'rentallistings',
        let: { propertyKey: '$propertyKey' },
        as: 'rent',
        pipeline: [
          { $match: { $expr: { $eq: ['$key', '$$propertyKey'] } } },
          { $project: PROPERTY_FIELDS },
          { $limit: 1 },
        ],
      },
    },
    {
      $lookup: {
        from: 'propertysalelistings',
        let: { propertyKey: '$propertyKey' },
        as: 'sale',
        pipeline: [
          { $match: { $expr: { $eq: ['$id', '$$propertyKey'] } } },
          { $project: { listing: PROPERTY_FIELDS } },
          { $limit: 1 },
        ],
      },
    },
    {
      $set: {
        property: {
          $ifNull: [{ $first: '$rent' }, { $first: '$sale.listing' }],
        },
      },
    },
    {
      $set: {
        title: '$property.title',
        department: '$property.department',
        neighborhood: '$property.neighborhood',
        propertyType: '$property.propertyType',
        bedrooms: '$property.bedrooms',
        // Alquiler guarda precio y moneda sueltos; venta los guarda como `{amount, currency}`.
        price: {
          $cond: [
            { $eq: [{ $type: '$property.price' }, 'object'] },
            '$property.price.amount',
            '$property.price',
          ],
        },
        currency: {
          $cond: [
            { $eq: [{ $type: '$property.price' }, 'object'] },
            '$property.price.currency',
            '$property.currency',
          ],
        },
      },
    },
  ]

  const prop: Record<string, unknown> = {}
  if (query.department) prop.department = query.department
  if (query.neighborhood) prop.neighborhood = query.neighborhood
  if (query.propertyType) prop.propertyType = query.propertyType
  if (query.bedrooms !== null) prop.bedrooms = query.bedrooms
  if (query.currency) prop.currency = query.currency
  if (query.priceMin !== null || query.priceMax !== null) {
    prop.price = {
      ...(query.priceMin !== null ? { $gte: query.priceMin } : {}),
      ...(query.priceMax !== null ? { $lte: query.priceMax } : {}),
    }
  }
  if (query.q) {
    const rx = new RegExp(escapeRegex(query.q), 'i')
    prop.$or = [{ title: rx }, { agency: rx }, { neighborhood: rx }]
  }
  if (Object.keys(prop).length) pipeline.push({ $match: prop })

  const sort: Record<string, 1 | -1> = { [query.sort]: query.order }
  if (query.sort !== 'observedAt') sort.observedAt = -1

  const page: Record<string, unknown>[] = [{ $sort: sort }]
  if (skip !== null) page.push({ $skip: skip })
  if (limit !== null) page.push({ $limit: limit })
  const project = {
    $project: {
      _id: 0,
      listingId: 1,
      phone: 1,
      origin: 1,
      operation: 1,
      sellerType: 1,
      agency: 1,
      title: 1,
      department: 1,
      neighborhood: 1,
      propertyType: 1,
      bedrooms: 1,
      price: 1,
      currency: 1,
      observedAt: 1,
      url: 1,
      propertyKey: 1,
      whatsapp: 1,
      whatsappCheckedAt: 1,
    },
  }

  const { pipeline: filtered, rows } = withWhatsapp(query.whatsapp, pipeline, page, project)
  filtered.push({
    $facet: {
      rows,
      total: [{ $count: 'n' }],
    },
  })
  return filtered
}
