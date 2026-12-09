// Consulta de la mesa de leads de AUTOS: misma tubería para la tabla y el CSV.
// Fuente: `carcontacts` (privada) cruzada con el catálogo vigente por `key`.
import { getQuery, type H3Event } from 'h3'
import { CAR_CONTACT_FRESH_DAYS, escapeRegex, type WaFilter } from '../../utils/propertyLeads'
import { parseWaFilter, withWhatsapp } from './leadWhatsapp'

export interface CarLeadQuery {
  q: string | null
  brand: string | null
  model: string | null
  yearMin: number | null
  yearMax: number | null
  kmMax: number | null
  priceMin: number | null
  priceMax: number | null
  currency: string | null
  fuel: string | null
  bodyType: string | null
  sellerType: string | null
  agency: string | null
  origin: string | null
  department: string | null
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

export function parseCarLeadQuery(event: H3Event): CarLeadQuery {
  const sortRaw = text(event, 'sort', 20)
  const orderRaw = text(event, 'order', 6)
  return {
    q: text(event, 'q', 80),
    brand: text(event, 'brand', 40),
    model: text(event, 'model', 40),
    yearMin: int(event, 'yearMin'),
    yearMax: int(event, 'yearMax'),
    kmMax: int(event, 'kmMax'),
    priceMin: int(event, 'priceMin'),
    priceMax: int(event, 'priceMax'),
    currency: text(event, 'currency', 3)?.toUpperCase() ?? null,
    fuel: text(event, 'fuel', 20),
    bodyType: text(event, 'bodyType', 20),
    sellerType: text(event, 'sellerType', 20),
    agency: text(event, 'agency', 60),
    origin: text(event, 'origin', 20),
    department: text(event, 'department', 40),
    days: int(event, 'days'),
    whatsapp: parseWaFilter(event),
    sort: ['observedAt', 'price', 'year', 'km', 'brand'].includes(sortRaw ?? '')
      ? (sortRaw as string)
      : 'observedAt',
    order: orderRaw === 'asc' ? 1 : -1,
  }
}

export function carLeadPipeline(
  query: CarLeadQuery,
  skip: number | null,
  limit: number | null
): Record<string, unknown>[] {
  const freshCutoff = new Date(Date.now() - CAR_CONTACT_FRESH_DAYS * 86_400_000).toISOString()
  const base: Record<string, unknown> = { observedAt: { $gte: freshCutoff } }
  if (query.origin) base.origin = query.origin
  if (query.sellerType) base.sellerType = query.sellerType
  if (query.agency) base.dealerName = new RegExp(escapeRegex(query.agency), 'i')
  if (query.days)
    base.observedAt = { $gte: new Date(Date.now() - query.days * 86_400_000).toISOString() }

  const pipeline: Record<string, unknown>[] = [
    { $match: base },
    {
      $lookup: {
        from: 'carcatalog',
        let: { listingKey: '$key' },
        as: 'car',
        pipeline: [
          { $match: { $expr: { $eq: ['$key', '$$listingKey'] } } },
          {
            $project: {
              source: 1,
              sourceName: 1,
              brand: 1,
              model: 1,
              title: 1,
              year: 1,
              km: 1,
              price: 1,
              currency: 1,
              fuel: 1,
              body: 1,
              department: 1,
              neighborhood: 1,
              permalink: 1,
              lastSeen: 1,
            },
          },
          { $limit: 1 },
        ],
      },
    },
    { $set: { car: { $first: '$car' }, phone: { $first: '$phones.value' } } },
    // Sólo avisos que siguen publicados y con, al menos, un teléfono.
    { $match: { car: { $ne: null }, phone: { $ne: null } } },
    {
      $set: {
        title: '$car.title',
        brand: '$car.brand',
        model: '$car.model',
        year: '$car.year',
        km: '$car.km',
        price: '$car.price',
        currency: '$car.currency',
        fuel: '$car.fuel',
        bodyType: '$car.body.type',
        department: '$car.department',
        neighborhood: '$car.neighborhood',
        sourceName: '$car.sourceName',
        url: '$car.permalink',
      },
    },
  ]

  const car: Record<string, unknown> = {}
  if (query.brand) car.brand = new RegExp(`^${escapeRegex(query.brand)}$`, 'i')
  if (query.model) car.model = new RegExp(escapeRegex(query.model), 'i')
  if (query.fuel) car.fuel = query.fuel
  if (query.bodyType) car.bodyType = query.bodyType
  if (query.department) car.department = query.department
  if (query.currency) car.currency = query.currency
  if (query.yearMin !== null || query.yearMax !== null) {
    car.year = {
      ...(query.yearMin !== null ? { $gte: query.yearMin } : {}),
      ...(query.yearMax !== null ? { $lte: query.yearMax } : {}),
    }
  }
  if (query.kmMax !== null) car.km = { $lte: query.kmMax }
  if (query.priceMin !== null || query.priceMax !== null) {
    car.price = {
      ...(query.priceMin !== null ? { $gte: query.priceMin } : {}),
      ...(query.priceMax !== null ? { $lte: query.priceMax } : {}),
    }
  }
  if (query.q) {
    const rx = new RegExp(escapeRegex(query.q), 'i')
    car.$or = [{ title: rx }, { dealerName: rx }, { brand: rx }, { model: rx }]
  }
  if (Object.keys(car).length) pipeline.push({ $match: car })

  const sort: Record<string, 1 | -1> = { [query.sort]: query.order }
  if (query.sort !== 'observedAt') sort.observedAt = -1

  const page: Record<string, unknown>[] = [{ $sort: sort }]
  if (skip !== null) page.push({ $skip: skip })
  if (limit !== null) page.push({ $limit: limit })
  const project = {
    $project: {
      _id: 0,
      key: 1,
      phone: 1,
      origin: 1,
      sellerType: 1,
      dealerName: 1,
      source: 1,
      sourceName: 1,
      brand: 1,
      model: 1,
      title: 1,
      year: 1,
      km: 1,
      price: 1,
      currency: 1,
      fuel: 1,
      bodyType: 1,
      department: 1,
      neighborhood: 1,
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
