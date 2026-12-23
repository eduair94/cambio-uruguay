// Arma la consulta de la vista de leads: misma tubería para la tabla y para el CSV, así lo que se
// descarga es exactamente lo filtrado. Fuente: `propertycontacts` (privada) y los alquileres de
// Marketplace de `advertcontacts` (facebookLeads.ts).
import { getQuery, type H3Event } from 'h3'
import { escapeRegex, type WaFilter } from '../../utils/propertyLeads'
import { facebookLeadUnion } from './facebookLeads'
import { waFilterFrom, withWhatsapp } from './leadWhatsapp'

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

type RawQuery = Record<string, unknown>

const text = (source: RawQuery, name: string, max = 80): string | null => {
  const raw = source[name]
  const value = typeof raw === 'string' ? raw.trim() : ''
  return value ? value.slice(0, max) : null
}

const int = (source: RawQuery, name: string): number | null => {
  const value = Number(source[name])
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : null
}

export function parseLeadQuery(event: H3Event): LeadQuery {
  return leadQueryFrom(getQuery(event))
}

/** La misma lectura sobre un objeto suelto: `/api/leads/summary` arma sus conteos con ella. */
export function leadQueryFrom(source: RawQuery): LeadQuery {
  const sortRaw = text(source, 'sort', 20)
  const orderRaw = text(source, 'order', 6)
  return {
    q: text(source, 'q', 80),
    operation:
      text(source, 'operation', 8) === 'sale'
        ? 'sale'
        : text(source, 'operation') === 'rent'
          ? 'rent'
          : null,
    department: text(source, 'department', 40),
    neighborhood: text(source, 'neighborhood', 60),
    propertyType: text(source, 'propertyType', 30),
    bedrooms: int(source, 'bedrooms'),
    priceMin: int(source, 'priceMin'),
    priceMax: int(source, 'priceMax'),
    currency: text(source, 'currency', 3)?.toUpperCase() ?? null,
    agency: text(source, 'agency', 60),
    sellerType: text(source, 'sellerType', 20),
    origin: text(source, 'origin', 20),
    days: int(source, 'days'),
    whatsapp: waFilterFrom(source.wa),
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

/**
 * La tubería común. `skip`/`limit` en `null` para el CSV (sin paginar). `only` la acota a esos
 * avisos: el aviso diario de una búsqueda guardada (server/utils/leadAlertSource.ts).
 */
export function leadPipeline(
  query: LeadQuery,
  skip: number | null,
  limit: number | null,
  only?: string[]
): Record<string, unknown>[] {
  const base: Record<string, unknown> = {}
  if (only) base.listingId = { $in: only }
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
    // Marketplace sólo trae alquileres.
    ...(query.operation === 'sale'
      ? []
      : facebookLeadUnion('alquileres', { ...query, observedAt: base.observedAt, only })),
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
          // `listing`: lo que un contacto de Marketplace recuerda de un aviso que ya salió del directorio.
          $ifNull: [{ $first: '$rent' }, { $ifNull: [{ $first: '$sale.listing' }, '$listing'] }],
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
