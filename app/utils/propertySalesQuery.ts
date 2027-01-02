import { advertFactsMatch } from './advertFacts'
import { advertiserExpression } from './propertyAdvertiser'
import { PRESALE_FAR_BELOW_PCT } from './presale'
import { propertyDealRank } from './propertyDealRank'
import { propertyMacroZone } from './propertyMacroZones'
import {
  PROPERTY_SALES_FRESH_DAYS,
  propertySaleRentSort,
  type PropertySalesQuery,
  type PropertySaleAmenity,
} from './propertySales'

type SaleStage = Record<string, any>
/** Where each rent keeps its estimate: its share of the asking price and its amount in dollars. */
const RENT_FIELDS = {
  annual: { pct: 'rentability.annual.grossPct', income: 'rentability.annual.rentUsd' },
  season: { pct: 'rentability.season.januaryPct', income: 'rentability.season.januaryUsd' },
} as const
const escaped = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const amenityExpressions: Record<PropertySaleAmenity, string> = {
  pool: '^(piscina|piscina climatizada|piscina abierta|piscina cerrada|pool)$',
  gym: '^(gimnasio|gym)$',
  terrace: '^(terraza|balc[oó]n|balc[oó]n\\s*(?:/\\s*)?terraza|terraza lavadero)$',
  garden: '^(jard[ií]n|patio|jard[ií]n\\s*/\\s*patio|[aá]reas verdes|zona de parque)$',
  barbecue:
    '^(barbacoa(?: com[uú]n)?|parrillero(?: individual|(?: abierto)? com[uú]n)?|parrillero\\s*/\\s*barbacoa)$',
  elevator: '^(ascensor|ascensores)$',
  security:
    '^(seguridad|seguridad 24 ?h(?:oras)?|porter[ií]a|portero|vigilancia|c[aá]maras de seguridad|sistema de alarma)$',
}

/** Mongo text regex is escaped and accent tolerant; caller cannot supply regex operators. */
export function propertySaleSearchPattern(value: string): string {
  return escaped(value.normalize('NFD').replace(/[\u0300-\u036F]/g, ''))
    .replace(/[aá]/gi, '[aáàäâ]')
    .replace(/[eé]/gi, '[eéèëê]')
    .replace(/[ií]/gi, '[iíìïî]')
    .replace(/[oó]/gi, '[oóòöô]')
    .replace(/[uú]/gi, '[uúùüû]')
    .replace(/n/gi, '[nñ]')
}
export function propertySalesVisibleFilter(now = Date.now()): Record<string, unknown> {
  return {
    operation: 'sale',
    source: { $in: ['infocasas', 'casasweb'] },
    propertyType: { $in: ['casa', 'apartamento'] },
    lastSeen: {
      $gte: new Date(now - PROPERTY_SALES_FRESH_DAYS * 86_400_000).toISOString(),
      $lte: new Date(now + 300_000).toISOString(),
    },
    'price.amount': { $type: 'number', $gt: 0, $lte: 1_000_000_000_000 },
    'price.currency': { $in: ['USD', 'UYU'] },
  }
}
/** The asking price in the currency of the search; null without a rate to convert it. */
const displayPrice = (query: PropertySalesQuery, usdUyu: number) =>
  query.currency === 'USD'
    ? {
        $cond: [
          { $eq: ['$price.currency', 'USD'] },
          '$price.amount',
          Number.isFinite(usdUyu) && usdUyu > 0 ? { $divide: ['$price.amount', usdUyu] } : null,
        ],
      }
    : {
        $cond: [
          { $eq: ['$price.currency', 'UYU'] },
          '$price.amount',
          Number.isFinite(usdUyu) && usdUyu > 0 ? { $multiply: ['$price.amount', usdUyu] } : null,
        ],
      }
/** Most often a mistake of the advert: after the rest, before those without a figure. */
const PRESALE_FAR_BELOW = {
  $and: [
    { $isNumber: '$presale.finished.gapPct' },
    { $lte: ['$presale.finished.gapPct', -PRESALE_FAR_BELOW_PCT] },
  ],
}
export function propertySalesStages(
  query: PropertySalesQuery,
  usdUyu: number,
  now = Date.now(),
  /** false on the copies of closed adverts: their evidence was fresh when they were published. */
  onSale = true
): SaleStage[] {
  const match: Record<string, unknown> = propertySalesVisibleFilter(now)
  for (const field of ['department', 'locality', 'neighborhood'] as const)
    if (query[field]) match[field] = query[field]
  // The collation of the aggregate compares without accents or case, `$in` included.
  const zone = propertyMacroZone(query.zone)
  if (zone) match.neighborhood = { $in: [...zone.neighborhoods] }
  if (query.type !== 'all') match.propertyType = query.type
  if (query.source !== 'all') match.source = query.source
  if (query.bedrooms !== '') match.bedrooms = query.bedrooms === 8 ? { $gte: 8 } : query.bedrooms
  if (query.bathrooms !== '') match.bathrooms = { $gte: query.bathrooms }
  if (query.parking) match.parkingSpaces = { $gte: 1 }
  if (query.furnished) match.furnished = true
  if (query.photos) match.image = { $type: 'string', $regex: '^https?://' }
  if (query.seller) match.sellerName = query.seller
  if (query.agency) match['agency.key'] = query.agency
  if (query.owner) match['ownerDirect.declared'] = true
  if (query.keys.length) match.key = { $in: query.keys }
  // The rent lens lists only what has an estimate for that rent: the rest would rank as "worst"
  // and its card would have nothing to show.
  if (query.rent)
    match[RENT_FIELDS[query.rent].pct] =
      query.minYield !== null ? { $gte: query.minYield } : { $type: 'number' }
  if (query.rentDeal) match['rentability.deal.score'] = { $type: 'number' }
  if (query.presale) match['presale.totalUsd'] = { $type: 'number' }
  if (query.amenity) match.amenities = { $regex: amenityExpressions[query.amenity], $options: 'i' }
  if (query.recent !== 'all')
    match.lastSeen = {
      $gte: new Date(now - Number(query.recent) * 86_400_000).toISOString(),
      $lte: new Date(now + 300_000).toISOString(),
    }
  const and: Array<Record<string, unknown>> = advertFactsMatch(query.dice, query.entregaMax)
  if (query.q) {
    const terms = query.q.split(/\s+/).filter(Boolean).slice(0, 8)
    and.push(
      ...terms.map(term => ({
        $or: ['title', 'description', 'department', 'locality', 'neighborhood', 'sellerName'].map(
          field => ({
            [field]: { $regex: propertySaleSearchPattern(term), $options: 'i' },
          })
        ),
      }))
    )
  }
  if (and.length) match.$and = and
  const amount = displayPrice(query, usdUyu)
  const range: Record<string, unknown> = {}
  if (query.minPrice !== null || query.maxPrice !== null || query.sort.startsWith('price_'))
    range._displayPrice = {
      $type: 'number',
      ...(query.minPrice !== null ? { $gte: query.minPrice } : {}),
      ...(query.maxPrice !== null ? { $lte: query.maxPrice } : {}),
    }
  if (query.minArea !== null || query.maxArea !== null)
    range._area = {
      $type: 'number',
      ...(query.minArea !== null ? { $gte: query.minArea } : {}),
      ...(query.maxArea !== null ? { $lte: query.maxArea } : {}),
    }
  return [
    { $match: match },
    ...(onSale && (query.agency || query.owner)
      ? [{ $match: { $expr: advertiserExpression(query, '$', now) } }]
      : []),
    {
      $addFields: {
        _displayPrice: amount,
        _area: `$areas.${query.areaBasis}`,
        _freshAt: { $ifNull: ['$publishedAt', { $ifNull: ['$firstSeen', ''] }] },
        // Missing sorts first going up: what has no figure goes last.
        ...(query.presale && {
          _presaleGap: {
            $cond: [PRESALE_FAR_BELOW, 500, { $ifNull: ['$presale.finished.gapPct', 1_000] }],
          },
          _presaleNet: { $cond: [PRESALE_FAR_BELOW, -1, '$presale.rent.decadePct'] },
          // An old promise doesn't establish delivery. Rank it with undated adverts.
          _presaleOn: {
            $cond: [
              {
                $gte: [
                  '$presale.deliveryOn',
                  new Date(now)
                    .toLocaleDateString('sv-SE', { timeZone: 'America/Montevideo' })
                    .slice(0, 7),
                ],
              },
              '$presale.deliveryOn',
              '9999',
            ],
          },
        }),
      },
    },
    ...(Object.keys(range).length ? [{ $match: range }] : []),
  ]
}
/**
 * What a page of closed adverts does not offer: the rent lens, its opportunities and the homes not
 * built yet (the estimates are of today's market) and «read in the last N days».
 */
export function propertySalesClosedRaw(raw: Record<string, unknown>): Record<string, unknown> {
  const {
    rent: _rent,
    minYield: _minYield,
    rentDeal: _deal,
    presale: _presale,
    recent: _recent,
    sort,
    ...rest
  } = raw
  const kept = ['recent', 'price_asc', 'price_desc', 'area_desc'].includes(String(sort))
  return { ...rest, ...(kept && { sort }) }
}
/** The whole search as ONE condition, to count the closed adverts it finds without its stages. */
export function propertySalesClosedMatch(
  query: PropertySalesQuery,
  usdUyu: number,
  now = Date.now()
): Record<string, unknown> {
  const { $match } = propertySalesStages(query, usdUyu, now, false)[0]!
  const amount = displayPrice(query, usdUyu)
  const price = [
    ...(query.minPrice !== null ? [{ $gte: [amount, query.minPrice] }] : []),
    ...(query.maxPrice !== null ? [{ $lte: [amount, query.maxPrice] }] : []),
  ]
  const area = {
    ...(query.minArea !== null && { $gte: query.minArea }),
    ...(query.maxArea !== null && { $lte: query.maxArea }),
  }
  return {
    ...$match,
    // Null sorts below every number: without a rate, «up to» would let every price in.
    ...(price.length && { $expr: { $and: [{ $ne: [amount, null] }, ...price] } }),
    ...(Object.keys(area).length && {
      [`areas.${query.areaBasis}`]: { $type: 'number', ...area },
    }),
  }
}
/**
 * What the default order needs before its `$sort`: the place of each advert among the ones with an
 * opportunity verdict (`dealIds`, best first: server/utils/propertyDeals.ts). Nothing for the rest.
 */
export function propertySalesDealStages(
  query: Pick<PropertySalesQuery, 'sort'>,
  dealIds: readonly string[]
) {
  return query.sort === 'opportunity'
    ? [{ $addFields: { _deal: propertyDealRank('$id', dealIds) } }]
    : []
}
export function propertySalesSort(query: PropertySalesQuery): Record<string, 1 | -1> {
  if (query.sort === 'price_asc') return { _displayPrice: 1, key: 1 }
  if (query.sort === 'price_desc') return { _displayPrice: -1, key: 1 }
  if (query.sort === 'rent_deal') return { 'rentability.deal.score': -1, key: 1 }
  if (query.sort === 'presale_gap') return { _presaleGap: 1, key: 1 }
  if (query.sort === 'presale_net') return { _presaleNet: -1, key: 1 }
  if (query.sort === 'presale_soon') return { _presaleOn: 1, _presaleGap: 1, key: 1 }
  if (query.sort === 'area_desc') return { _area: -1, key: 1 }
  const ranked = propertySaleRentSort(query.sort)
  if (ranked) {
    const fields = RENT_FIELDS[query.rent || ranked.basis]
    // Homes of one zone share the estimated rent: among equals, the one asking less comes first.
    return ranked.kind === 'pct'
      ? { [fields.pct]: -1, key: 1 }
      : { [fields.income]: -1, [fields.pct]: -1, key: 1 }
  }
  if (query.sort === 'opportunity') return { _deal: -1, _freshAt: -1, key: 1 }
  return { _freshAt: -1, key: 1 }
}
export function propertySalesLocatedFilter(): Record<string, unknown> {
  return {
    'geo.lat': { $type: 'number', $gte: -35.5, $lte: -30 },
    'geo.lng': { $type: 'number', $gte: -58.6, $lte: -53 },
    'geo.precision': { $in: ['exact', 'approximate'] },
  }
}
