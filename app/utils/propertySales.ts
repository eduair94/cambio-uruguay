import {
  SALE_ADVERT_CLAIMS,
  advertClaimsOf,
  advertEntryOf,
  advertFilterList,
  type AdvertClaim,
  type AdvertFacts,
} from './advertFacts'
import { closedPage } from './closedPages'
import type { ClosedFacets, MaybeClosed } from './closedScope'
import type { PriceHistorySeries } from './priceHistory'
import { directoryPage } from './pageWithinResults'
import { orderedRange } from './orderedRange'
import { searchLandingDirectory } from './searchLandings/core'
import { propertyMacroZone } from './propertyMacroZones'
/** Public sale adverts. Separate from rentals and the private opportunity-analysis inputs. */
import { PROPERTY_SALES_SEO_PILOT_KEYS } from './propertySalesSeo'
import { agencyKey, type AdvertiserMetadata } from './propertyAdvertiser'
import type { PropertyDealMark } from './propertyDealRank'
import type { PropertySaleRentability, RentBasis, RentComparable } from './propertyRentability'
import type { PublicPresale } from './presale'
export type PropertySaleCurrency = 'USD' | 'UYU'
export type PropertySaleSource = 'infocasas' | 'casasweb'
export type PropertySaleAreaBasis = 'built' | 'total' | 'land' | 'reported'
export type PropertySaleCondition =
  | 'occupied'
  | 'needs_renovation'
  | 'project'
  | 'extra_purchase_costs'
  | 'special_layout'
  | 'optional_parking'
export interface PropertySaleMoney {
  amount: number
  currency: PropertySaleCurrency
}
export interface PropertySaleListing extends AdvertiserMetadata {
  key: string
  id: string
  operation: 'sale'
  source: PropertySaleSource
  listingId: string
  url: string
  title: string
  description: string
  images: string[]
  image: string | null
  sellerName: string
  department: string
  locality: string
  neighborhood: string
  propertyType: 'casa' | 'apartamento'
  bedrooms: number | null
  bathrooms: number | null
  parkingSpaces: number | null
  price: PropertySaleMoney
  /** Published in pesos, read as dollars (classes/propertysales/currency.ts). */
  currencyInferred?: true
  expenses: PropertySaleMoney | null
  areas: Record<PropertySaleAreaBasis | 'terrace', number | null>
  amenities: string[]
  furnished: true | null
  conditions: PropertySaleCondition[]
  geo: { lat: number; lng: number; precision: 'exact' | 'approximate' } | null
  lastSeen: string
  publishedAt: string | null
  firstSeen: string | null
  /** Estimated rent and gross yield from comparable asking rents; null when no cohort describes it. */
  rentability?: PropertySaleRentability | null
  /** Only a home sold before it is built. */
  presale?: PublicPresale | null
  /** What the text of the advert says: how it is paid and the rest (utils/advertFacts.ts). */
  advert?: AdvertFacts | null
  /** How far below comparable adverts it asks; absent without a current verdict. */
  deal?: PropertyDealMark
}
/** Con `closed`, una vivienda que ya no se ofrece (docs/app/AVISOS_VENDIDOS.md). */
export type PropertySaleSummary = MaybeClosed &
  Omit<PropertySaleListing, 'description' | 'images' | 'amenities'>
export interface PropertySaleSourceCoverage {
  key: PropertySaleSource
  listings: number
  lastSeen: string | null
}
export interface PropertySalesMeta {
  key: 'uy-sales'
  version: 1
  generatedAt: string
  lastSourceReadAt: string | null
  usdUyu: number
  total: number
  freshDays: 21
  sourceCoverage: 'partial'
  sources: Array<PropertySaleSourceCoverage & { complete: false }>
}
export interface PropertySaleFacet {
  value: string
  count: number
}
export const PROPERTY_SALES_PATH = '/venta-viviendas-uruguay'

/** A stored address the advert's «Volver» can go back to: the directory, one of its search pages or what already sold. */
export function isPropertySalesSearch(url: string): boolean {
  const path = url.split(/[?#]/, 1)[0]!.replace(/^\/(?:en|pt)(?=\/)/, '')
  return (
    path === closedPage('viviendas').path || searchLandingDirectory(path) === PROPERTY_SALES_PATH
  )
}
export const PROPERTY_SALES_FRESH_DAYS = 21
export const PROPERTY_SALES_COLLATION = { locale: 'es', strength: 1 } as const
export const PROPERTY_SALES_AMENITIES = [
  'pool',
  'gym',
  'terrace',
  'garden',
  'barbecue',
  'elevator',
  'security',
] as const
export type PropertySaleAmenity = (typeof PROPERTY_SALES_AMENITIES)[number]
/**
 * The orders that rank by the estimated rent, per rent: by its share of the asking price (`pct`) or
 * by its amount in dollars (`income`). `yield_desc` and `season_desc` predate the lens and stay.
 */
export const PROPERTY_SALE_RENT_SORTS = {
  annual: { pct: 'yield_desc', income: 'rent_desc' },
  season: { pct: 'season_desc', income: 'january_desc' },
} as const
/** The orders of the homes sold before they are built; each one asks for them. */
export const PROPERTY_SALE_PRESALE_SORTS = ['presale_gap', 'presale_net', 'presale_soon'] as const
export type PropertySalePresaleSort = (typeof PROPERTY_SALE_PRESALE_SORTS)[number]
export type PropertySaleSort =
  | 'opportunity'
  | 'recent'
  | 'price_asc'
  | 'price_desc'
  | 'area_desc'
  | 'rent_deal'
  | PropertySalePresaleSort
  | (typeof PROPERTY_SALE_RENT_SORTS)[RentBasis]['pct' | 'income']
/**
 * The order the directory opens with (owner, 2026-12-23): the adverts with an opportunity verdict,
 * best first, then the newest. It filters nothing and is the only order left out of the URL.
 */
export const PROPERTY_SALE_DEFAULT_SORT: PropertySaleSort = 'opportunity'
/** The page of the opportunities to rent out: this directory with their filter set. */
export const RENT_DEALS_PATH = '/oportunidades-compra-para-alquilar-uruguay'
/** Best to buy and rent out: it only exists over those opportunities, and is their own first order. */
export const PROPERTY_SALE_RENT_DEAL_SORT: PropertySaleSort = 'rent_deal'
/** Every order of the «Ordenar» menu, the default included. */
export const PROPERTY_SALES_TRACKED_SORTS: readonly PropertySaleSort[] = [
  'opportunity',
  'recent',
  'price_asc',
  'price_desc',
  'area_desc',
  'rent_deal',
  ...PROPERTY_SALE_PRESALE_SORTS,
  ...Object.values(PROPERTY_SALE_RENT_SORTS).flatMap(sorts => Object.values(sorts)),
]
/**
 * The floors the rent lens offers for each rent. A year of rent is about 4–8 % of the asking price;
 * one January, 2–6 %. Higher usually means a comparison that does not fit the advert.
 */
export const PROPERTY_SALE_RENT_FLOORS: Record<RentBasis, readonly number[]> = {
  annual: [4, 5, 6, 7, 8],
  season: [2, 3, 4, 5, 6],
}
/**
 * What the directory's analytics may say besides the name of a filter: only options of its own
 * menus (`utils/directoryFilterTracking.ts`). The rest of the filters travel without a value.
 */
export const PROPERTY_SALES_TRACKED_VALUES = {
  dice: advertFilterList(SALE_ADVERT_CLAIMS),
  rent: ['annual', 'season'],
  minYield: [...new Set(Object.values(PROPERTY_SALE_RENT_FLOORS).flat())].map(String),
} as const
/** Which rent an order looks at, and whether by percentage or by amount; null for the others. */
export function propertySaleRentSort(
  sort: PropertySaleSort
): { basis: RentBasis; kind: 'pct' | 'income' } | null {
  for (const basis of ['annual', 'season'] as const)
    for (const kind of ['pct', 'income'] as const)
      if (PROPERTY_SALE_RENT_SORTS[basis][kind] === sort) return { basis, kind }
  return null
}
export interface PropertySalesQuery {
  q: string
  department: string
  locality: string
  neighborhood: string
  /** A set of neighbourhoods people search by one name (utils/propertyMacroZones.ts). */
  zone: string
  type: 'all' | 'casa' | 'apartamento'
  source: 'all' | PropertySaleSource
  bedrooms: '' | number
  bathrooms: '' | number
  minPrice: number | null
  maxPrice: number | null
  currency: PropertySaleCurrency
  minArea: number | null
  maxArea: number | null
  areaBasis: PropertySaleAreaBasis
  parking: boolean
  furnished: boolean
  amenity: '' | PropertySaleAmenity
  /** What the text of the advert says, ALL of it at once (utils/advertFacts.ts). */
  dice: AdvertClaim[]
  /** The down payment, up to so many dollars. */
  entregaMax: number | null
  seller: string
  agency: string
  owner: boolean
  photos: boolean
  recent: 'all' | '1' | '3' | '7'
  /**
   * The «Rentabilidad por alquiler» lens: which rent the estimate is read with. On, the list holds
   * only adverts with that estimate, and `minYield` and the rent orders apply to it. '' = off.
   */
  rent: '' | RentBasis
  /** Floor for the lens, percent of the asking price: gross per year, or one January. */
  minYield: number | null
  /** Only the opportunities to buy and rent out (classes/propertyyield/deals.ts). */
  rentDeal: boolean
  /** Only homes sold before they are built (classes/propertyyield/presale.ts). */
  presale: boolean
  sort: PropertySaleSort
  page: number
  perPage: number
  view: 'lista' | 'mapa'
  keys: string[]
}
export interface PropertySalesResponse {
  items: PropertySaleSummary[]
  total: number
  page: number
  pages: number
  perPage: number
  usdUyu: number
  query: PropertySalesQuery
  facets: Record<
    'departments' | 'localities' | 'neighborhoods' | 'types' | 'sellers' | 'sources',
    PropertySaleFacet[]
  > & { claims?: PropertySaleFacet[] }
  coverage: { listings: number; sources: PropertySaleSourceCoverage[]; computedAt: string }
  meta: PropertySalesMeta | null
  /** Sólo en la página de lo que ya no se ofrece (server/utils/closedDirectory.ts). */
  closed?: ClosedFacets
}
/**
 * One pin of the sale map. Only what a pin draws and announces: the price, where it is and what it
 * is. Photo, title and the rest are asked for when the visitor opens the advert or the list of what
 * is on screen, so three thousand pins weigh a fraction of what four hundred whole adverts did.
 */
export interface PropertySaleMapPoint {
  key: string
  lat: number
  lng: number
  precision: 'exact' | 'approximate'
  price: PropertySaleMoney
  currencyInferred?: true
  propertyType: PropertySaleListing['propertyType']
  bedrooms: number | null
  neighborhood: string
  locality: string
  department: string
}
export interface PropertySalesMapResponse {
  points: PropertySaleMapPoint[]
  zones: Array<{
    department: string
    neighborhood: string
    lat: number
    lng: number
    count: number
  }>
  /** Adverts that match the filters, with or without a published location. */
  total: number
  /** Of those, the ones with a published location (anywhere). */
  located: number
  /** Of those, the ones inside the requested box; `null` when no box was sent. */
  inArea: number | null
  shown: number
  limit: number
}
export interface PropertySaleDetailResponse {
  property: PropertySaleListing & MaybeClosed
  usdUyu: number
  indexable: boolean
  similar: PropertySaleSummary[]
  /** Cómo cambió el precio pedido de ESTE aviso desde que lo medimos (`marketpricelogs`, un punto
   * sólo cuando cambia). `null` mientras no tengamos historia suya. */
  priceHistory: PriceHistorySeries | null
  /** The rental adverts behind the estimated rent that are still published; empty without them. */
  rentComparables?: RentComparable[]
  /** ¿Hay un teléfono del anunciante para revelar con un clic? Sólo el booleano, nunca el número. */
  hasContact?: boolean
}

const text = (value: unknown, max = 90) =>
  typeof value === 'string'
    ? value
        .trim()
        // eslint-disable-next-line no-control-regex
        .replace(/[\u0000-\u001F]/g, '')
        .slice(0, max)
    : ''
const number = (value: unknown, max: number) => {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  if (value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? Math.min(parsed, max) : null
}
const checked = (value: unknown) => value === true || value === '1' || value === 'true'
const integer = (value: unknown, fallback: number, max: number) => {
  const parsed = number(value, max)
  return parsed !== null && Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}
export function propertySaleValidKey(value: unknown): value is string {
  return typeof value === 'string' && /^(?:infocasas|casasweb)-\d{1,20}$/.test(value)
}
/** The order a search opens with, and the one its address does not write. */
const propertySaleFirstSort = ({
  rentDeal,
  presale,
}: Pick<PropertySalesQuery, 'rentDeal' | 'presale'>): PropertySaleSort =>
  presale
    ? PROPERTY_SALE_PRESALE_SORTS[0]
    : rentDeal
      ? PROPERTY_SALE_RENT_DEAL_SORT
      : PROPERTY_SALE_DEFAULT_SORT
const isPresaleSort = (sort: PropertySaleSort | undefined): boolean =>
  (PROPERTY_SALE_PRESALE_SORTS as readonly unknown[]).includes(sort)
export function normalizePropertySalesQuery(input: Record<string, unknown>): PropertySalesQuery {
  const beds = number(input.bedrooms, 8)
  const baths = number(input.bathrooms, 8)
  const rawKeys = Array.isArray(input.keys)
    ? input.keys
    : typeof input.keys === 'string'
      ? input.keys.split(',')
      : []
  const minYield = number(input.minYield, 20) || null
  const chosen = PROPERTY_SALES_TRACKED_SORTS.find(value => value === input.sort)
  // The order only ranks opportunities, so choosing it asks for them, like a yield order and its lens.
  const presale = checked(input.presale) || isPresaleSort(chosen)
  // No home that does not exist yet is an opportunity to rent out: together they would list nothing.
  const rentDeal = !presale && (checked(input.rentDeal) || chosen === PROPERTY_SALE_RENT_DEAL_SORT)
  // Measured on finished homes: on the others they would order nothing.
  const finishedOnly =
    chosen === PROPERTY_SALE_RENT_DEAL_SORT ||
    chosen === PROPERTY_SALE_DEFAULT_SORT ||
    propertySaleRentSort(chosen) !== null
  let sort =
    (presale && finishedOnly ? undefined : chosen) || propertySaleFirstSort({ rentDeal, presale })
  // An order or a floor on the estimate only means something through one of the two rents. Links
  // from before the lens (`sort=yield_desc`, `minYield=6`) carry no `rent` and keep their meaning.
  const ranked = propertySaleRentSort(sort)
  const rent: PropertySalesQuery['rent'] = presale
    ? ''
    : input.rent === 'annual' || input.rent === 'season'
      ? input.rent
      : ranked?.basis || (minYield !== null ? 'annual' : '')
  if (rent && ranked && ranked.basis !== rent) sort = PROPERTY_SALE_RENT_SORTS[rent][ranked.kind]
  const [minPrice, maxPrice] = orderedRange(
    number(input.minPrice, 1_000_000_000),
    number(input.maxPrice, 1_000_000_000)
  )
  const [minArea, maxArea] = orderedRange(
    number(input.minArea, 1_000_000),
    number(input.maxArea, 1_000_000)
  )
  const locality = text(input.locality)
  const neighborhood = text(input.neighborhood)
  // A zone («Punta del Este») is a set of neighbourhoods of one department. Choosing a locality or a
  // neighbourhood is narrower, and another department contradicts it: either one drops it.
  const wanted = locality || neighborhood ? null : propertyMacroZone(input.zone)
  const department = text(input.department) || wanted?.department || ''
  const zone = wanted && wanted.department === department ? wanted : null
  return {
    q: text(input.q, 100),
    department,
    locality,
    neighborhood,
    zone: zone?.id ?? '',
    type: input.type === 'casa' || input.type === 'apartamento' ? input.type : 'all',
    source: input.source === 'infocasas' || input.source === 'casasweb' ? input.source : 'all',
    bedrooms: beds !== null && Number.isInteger(beds) ? beds : '',
    bathrooms: baths !== null && Number.isInteger(baths) && baths >= 1 ? baths : '',
    minPrice,
    maxPrice,
    currency: input.currency === 'UYU' ? 'UYU' : 'USD',
    minArea,
    maxArea,
    areaBasis: ['total', 'land', 'reported'].includes(String(input.areaBasis))
      ? (input.areaBasis as PropertySaleAreaBasis)
      : 'built',
    parking: checked(input.parking),
    furnished: checked(input.furnished),
    amenity: PROPERTY_SALES_AMENITIES.includes(input.amenity as PropertySaleAmenity)
      ? (input.amenity as PropertySaleAmenity)
      : '',
    dice: advertClaimsOf(input.dice, advertFilterList(SALE_ADVERT_CLAIMS)),
    entregaMax: advertEntryOf(input.entregaMax),
    seller: text(input.seller),
    agency: agencyKey(input.agency),
    owner: input.dueno === '1' || input.owner === '1' || input.owner === true,
    photos: checked(input.photos),
    recent: ['1', '3', '7'].includes(String(input.recent))
      ? (String(input.recent) as PropertySalesQuery['recent'])
      : 'all',
    rent,
    minYield: presale ? null : minYield,
    rentDeal,
    presale,
    sort,
    page: directoryPage(input.page),
    perPage: integer(input.perPage, 24, 48),
    view: input.view === 'mapa' ? 'mapa' : 'lista',
    keys: [...new Set(rawKeys.filter(propertySaleValidKey))].slice(0, 48),
  }
}
export function propertySalesQueryToParams(query: PropertySalesQuery): Record<string, string> {
  const defaults = {
    ...normalizePropertySalesQuery({}),
    sort: propertySaleFirstSort(query),
  }
  const params: Record<string, string> = {}
  for (const key of Object.keys(defaults) as Array<keyof PropertySalesQuery>) {
    const value = query[key]
    if (key === 'keys') {
      if (query.keys.length) params.keys = query.keys.join(',')
      continue
    }
    if (key === 'dice') {
      if (query.dice.length) params.dice = query.dice.join(',')
      continue
    }
    if (value !== defaults[key] && value !== null && value !== '')
      params[key] = typeof value === 'boolean' ? (value ? '1' : '0') : String(value)
  }
  return params
}
/**
 * The same search through another rent, or with the lens off. Turning it on ranks by yield unless
 * the reader had picked an order; between rents the kind of order stays; and the floor is dropped,
 * because 6 % a year and 6 % in one January are not the same filter. Off, nothing is left that
 * would turn it back on (`normalizePropertySalesQuery` reads a rent order or a floor as the lens).
 */
export function propertySalesWithRent(
  query: PropertySalesQuery,
  rent: PropertySalesQuery['rent']
): PropertySalesQuery {
  if (rent === query.rent) return query
  if (rent && query.presale)
    return propertySalesWithRent(propertySalesWithPresale(query, false), rent)
  const ranked = propertySaleRentSort(query.sort)
  const sort: PropertySaleSort = rent
    ? ranked
      ? PROPERTY_SALE_RENT_SORTS[rent][ranked.kind]
      : query.sort === PROPERTY_SALE_DEFAULT_SORT && !query.rentDeal
        ? PROPERTY_SALE_RENT_SORTS[rent].pct
        : query.sort
    : ranked
      ? PROPERTY_SALE_DEFAULT_SORT
      : query.sort
  return { ...query, rent, sort, minYield: null, page: 1 }
}
/** The same search with only the opportunities to rent out, best first, or without that filter. */
export function propertySalesWithRentDeal(
  query: PropertySalesQuery,
  rentDeal: boolean
): PropertySalesQuery {
  if (rentDeal === query.rentDeal) return query
  if (rentDeal && query.presale)
    return propertySalesWithRentDeal(propertySalesWithPresale(query, false), true)
  const sort = rentDeal
    ? PROPERTY_SALE_RENT_DEAL_SORT
    : query.sort === PROPERTY_SALE_RENT_DEAL_SORT
      ? PROPERTY_SALE_DEFAULT_SORT
      : query.sort
  return { ...query, rentDeal, sort, page: 1 }
}
/** The same search with only the homes sold before they are built, or without that filter. */
export function propertySalesWithPresale(
  query: PropertySalesQuery,
  presale: boolean
): PropertySalesQuery {
  if (presale === query.presale) return query
  const sort = presale
    ? PROPERTY_SALE_PRESALE_SORTS[0]
    : isPresaleSort(query.sort)
      ? PROPERTY_SALE_DEFAULT_SORT
      : query.sort
  // The rent lens reads finished homes only.
  return { ...query, presale, rentDeal: false, rent: '', minYield: null, sort, page: 1 }
}
export function propertySalePath(key: string): string {
  return `${PROPERTY_SALES_PATH}/${encodeURIComponent(key)}`
}
export function propertySalesFiltered(input: Record<string, unknown>): boolean {
  const query = normalizePropertySalesQuery(input)
  return Object.keys(propertySalesQueryToParams(query)).some(key => key !== 'view')
}
export function propertySaleHasGeo(geo: PropertySaleListing['geo']): boolean {
  return (
    !!geo &&
    Number.isFinite(geo.lat) &&
    Number.isFinite(geo.lng) &&
    geo.lat >= -35.5 &&
    geo.lat <= -30 &&
    geo.lng >= -58.6 &&
    geo.lng <= -53
  )
}
export function propertySaleIndexable(property: PropertySaleListing, now = Date.now()): boolean {
  return (
    PROPERTY_SALES_SEO_PILOT_KEYS.includes(property.key) &&
    propertySaleHasPageQuality(property, now)
  )
}
export function propertySaleHasPageQuality(
  property: PropertySaleListing,
  now = Date.now()
): boolean {
  const seen = Date.parse(property.lastSeen)
  return (
    propertySaleValidKey(property.key) &&
    Number.isFinite(seen) &&
    seen <= now + 300_000 &&
    seen >= now - PROPERTY_SALES_FRESH_DAYS * 86_400_000 &&
    property.title.length >= 15 &&
    property.description.length >= 180 &&
    !!property.image &&
    !!property.department &&
    !!(property.locality || property.neighborhood) &&
    property.price.amount > 0 &&
    property.bedrooms !== null &&
    property.bathrooms !== null &&
    Object.values(property.areas).some(value => value !== null && value > 0)
  )
}
/**
 * The Intl tag for a site locale. Spanish has to say Uruguay: plain `es` does not group four
 * digits, so the map read «3000 de 5294 avisos» next to «10.631».
 */
export function propertySaleLocaleTag(locale: string): string {
  return locale === 'en' ? 'en-US' : locale === 'pt' ? 'pt-BR' : 'es-UY'
}

/** A count or a whole amount, grouped the way the reader writes it: «3.000», «14.357». */
export function propertySaleNumber(value: number, locale = 'es'): string {
  return new Intl.NumberFormat(propertySaleLocaleTag(locale), { maximumFractionDigits: 0 }).format(
    value
  )
}

export function propertySaleMoney(
  amount: number,
  currency: PropertySaleCurrency = 'USD',
  locale = 'es'
): string {
  return `${currency === 'USD' ? 'US$' : '$'} ${propertySaleNumber(amount, locale)}`
}
