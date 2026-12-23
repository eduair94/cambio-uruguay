// Consulta de la mesa de leads de AUTOS: misma tubería para la tabla y el CSV.
// Fuente: `carcontacts` (privada) y los avisos de Marketplace de `advertcontacts` (facebookLeads.ts),
// cruzados con el catálogo vigente por `key`.
import { getQuery, type H3Event } from 'h3'
import {
  CAR_CONTACT_FRESH_DAYS,
  CAR_LEAD_SORTS,
  escapeRegex,
  type WaFilter,
} from '../../utils/propertyLeads'
import { facebookLeadUnion } from './facebookLeads'
import { waFilterFrom, withWhatsapp } from './leadWhatsapp'

/** Qué valores de `dealerOffer.fit` entran con cada filtro: cada escalón incluye a los de abajo. */
const FIT_UP_TO: Record<'debajo' | 'cerca' | 'negociable', string[]> = {
  debajo: ['debajo'],
  cerca: ['debajo', 'cerca'],
  negociable: ['debajo', 'cerca', 'negociable'],
}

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
  /** Hasta qué distancia de lo que pagaría una automotora: 'cerca' incluye 'debajo', y así. */
  fit: 'debajo' | 'cerca' | 'negociable' | null
  /** Sólo los avisos que dicen que el precio se negocia. */
  negotiable: boolean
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

export function parseCarLeadQuery(event: H3Event): CarLeadQuery {
  return carLeadQueryFrom(getQuery(event))
}

/** La misma lectura sobre un objeto suelto: `/api/leads/summary` arma sus conteos con ella. */
export function carLeadQueryFrom(source: RawQuery): CarLeadQuery {
  const sortRaw = text(source, 'sort', 20)
  const orderRaw = text(source, 'order', 6)
  return {
    q: text(source, 'q', 80),
    brand: text(source, 'brand', 40),
    model: text(source, 'model', 40),
    yearMin: int(source, 'yearMin'),
    yearMax: int(source, 'yearMax'),
    kmMax: int(source, 'kmMax'),
    priceMin: int(source, 'priceMin'),
    priceMax: int(source, 'priceMax'),
    currency: text(source, 'currency', 3)?.toUpperCase() ?? null,
    fuel: text(source, 'fuel', 20),
    bodyType: text(source, 'bodyType', 20),
    sellerType: text(source, 'sellerType', 20),
    agency: text(source, 'agency', 60),
    origin: text(source, 'origin', 20),
    department: text(source, 'department', 40),
    days: int(source, 'days'),
    whatsapp: waFilterFrom(source.wa),
    fit: (['debajo', 'cerca', 'negociable'] as const).find(value => value === source.fit) ?? null,
    negotiable: source.negotiable === '1' || source.negotiable === 'true',
    sort: (CAR_LEAD_SORTS as readonly string[]).includes(sortRaw ?? '')
      ? (sortRaw as string)
      : 'observedAt',
    order: orderRaw === 'asc' ? 1 : -1,
  }
}

/** La línea de una sucursal se consulta sólo en la ficha, donde se revalidan las bajas. */
export function carLeadOriginFilter(origin?: string | null) {
  return { $ne: 'dealer_branch', ...(origin ? { $eq: origin } : {}) }
}

export function carLeadPipeline(
  query: CarLeadQuery,
  skip: number | null,
  limit: number | null,
  /** Sólo esos avisos: el aviso diario de una búsqueda guardada (server/utils/leadAlertSource.ts). */
  only?: string[]
): Record<string, unknown>[] {
  const freshCutoff = new Date(Date.now() - CAR_CONTACT_FRESH_DAYS * 86_400_000).toISOString()
  const base: Record<string, unknown> = {
    observedAt: { $gte: freshCutoff },
    origin: carLeadOriginFilter(query.origin),
  }
  if (only) base.key = { $in: only }
  if (query.sellerType) base.sellerType = query.sellerType
  if (query.agency) base.dealerName = new RegExp(escapeRegex(query.agency), 'i')
  if (query.days)
    base.observedAt = { $gte: new Date(Date.now() - query.days * 86_400_000).toISOString() }

  const pipeline: Record<string, unknown>[] = [
    { $match: base },
    ...facebookLeadUnion('autos', { ...query, observedAt: base.observedAt, only }),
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
              'dealerOffer.mid': 1,
              'dealerOffer.gap': 1,
              'dealerOffer.fit': 1,
              'dealerOffer.saysNegotiable': 1,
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
        dealerMid: { $ifNull: ['$car.dealerOffer.mid', null] },
        dealerGap: { $ifNull: ['$car.dealerOffer.gap', null] },
        dealerFit: { $ifNull: ['$car.dealerOffer.fit', null] },
        saysNegotiable: { $eq: ['$car.dealerOffer.saysNegotiable', true] },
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
  if (query.fit) car.dealerFit = { $in: FIT_UP_TO[query.fit] }
  if (query.negotiable) car.saysNegotiable = true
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

  // Ordenar por cercanía deja al final los avisos sin estimación (un null ordena primero en Mongo).
  if (query.sort === 'dealerGap') pipeline.push({ $match: { dealerGap: { $type: 'number' } } })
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
      dealerMid: 1,
      dealerGap: 1,
      dealerFit: 1,
      saysNegotiable: 1,
    },
  }
  const { pipeline: filtered, rows } = withWhatsapp(query.whatsapp, pipeline, page, project)
  filtered.push({ $facet: { rows, total: [{ $count: 'n' }] } })
  return filtered
}
