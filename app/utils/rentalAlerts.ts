import { RENTAL_ADVERT_CLAIMS } from './advertFacts'
import {
  RENTAL_DEFAULT_SORT,
  normalizeRentalQuery,
  rentalQueryToParams,
  RENTAL_GUARANTEE_PUBLISHED,
  RENTAL_SOURCE_LABEL,
  isRentalTypeFilter,
} from './rentals'
import { normalizeOpportunityQuery } from './propertyOpportunityQuery'
import { MUTUALISTA_SEDES } from './mutualistaSedes'
import { isRentalAmenity } from './rentalAmenities'
import { RentalAlertValidationError } from './alertErrors'
import { LOCALE_PREFIX_RE } from './locales'
import {
  isListingAlertKind,
  LISTING_ALERT_KINDS,
  listingAlertOfPath,
  listingAlertPath,
  listingAlertUrlFilters,
  normalizeListingAlertFilters,
  type ListingAlertKind,
} from './listingAlerts'
import {
  LISTING_WATCH_FEEDS,
  LISTING_WATCH_LIMIT,
  normalizeListingWatchFilters,
  type ListingWatchState,
} from './listingWatch'
import { LEAD_ALERT_LIMITS, leadAlertSearchUrl, normalizeLeadAlertFilters } from './leadAlerts'

/**
 * Every saved-search kind. The engine started with rentals, hence the names. `listing-watch` is not
 * a search but one Facebook advert someone follows («Avisarme si se vende», utils/listingWatch.ts).
 * `lead-search` is a lead desk's saved search, for donors only (utils/leadAlerts.ts).
 */
export type RentalAlertKind =
  'rental-search' | 'rental-opportunity' | ListingAlertKind | 'listing-watch' | 'lead-search'
export const RENTAL_ALERT_KINDS: readonly RentalAlertKind[] = [
  'rental-search',
  'rental-opportunity',
  ...LISTING_ALERT_KINDS,
  'listing-watch',
  'lead-search',
]
export type RentalAlertFrequency = 'hourly' | 'daily'
export type RentalAlertLocale = 'es' | 'en' | 'pt'
export type RentalAlertFilters = Record<string, string>
export interface RentalAlertChannels {
  push: boolean
  email: boolean
}
/**
 * Saved searches per account, all search kinds together. Watches have their own limit, and so do
 * lead searches (the most an Empresa account gets; the server applies the account's own).
 */
export const RENTAL_ALERT_LIMIT = 20
export function rentalAlertLimit(kind: RentalAlertKind): number {
  if (kind === 'listing-watch') return LISTING_WATCH_LIMIT
  return kind === 'lead-search' ? LEAD_ALERT_LIMITS.empresa : RENTAL_ALERT_LIMIT
}
/** Kinds that count against their own limit, not the shared one of the searches. */
export const RENTAL_ALERT_OWN_LIMIT: readonly RentalAlertKind[] = ['listing-watch', 'lead-search']
export interface RentalAlertMoney {
  amount: number
  currency: 'UYU' | 'USD'
}

export interface RentalAlertSubscription {
  id: string
  kind: RentalAlertKind
  name: string
  filters: RentalAlertFilters
  channels: RentalAlertChannels
  frequency: RentalAlertFrequency
  /** Also notify when an advert that matches the search lowers its price. */
  priceDrops: boolean
  /** A stored filter the directory no longer reads the same way: the alert sends nothing. */
  filtersOutdated: boolean
  active: boolean
  locale: RentalAlertLocale
  createdAt: string
  updatedAt: string
  lastNotifiedAt: string | null
  searchUrl: string
}

export interface RentalAlertCapabilities {
  accountEligible: boolean
  emailAvailable: boolean
  emailVerified: boolean
  email: string | null
  pushAvailable: boolean
  pushRegistered: boolean
}

export interface RentalAlertsResponse {
  items: RentalAlertSubscription[]
  capabilities: RentalAlertCapabilities
  limit: number
}

export interface RentalAlertCreateInput {
  kind: RentalAlertKind
  name?: string
  filters: Record<string, unknown>
  channels: RentalAlertChannels
  frequency: RentalAlertFrequency
  priceDrops?: boolean
  locale: RentalAlertLocale
}

export interface RentalAlertCandidate {
  id: string
  propertyKey: string
  title: string
  url: string
  price: RentalAlertMoney
  expenses: RentalAlertMoney | null
  department: string
  neighborhood: string
  bedrooms: number | null
  image: string | null
  opportunityGapPct?: number
  /** Listing kinds: one short line of facts (year · km · department, rooms · m² · zone…). */
  facts?: string[]
  /** Set only on a price-drop candidate: the price the advert had before. */
  previousPrice?: RentalAlertMoney
  /** External advert, when the directory has no page of its own for it (motos). */
  link?: string
  /** An advert that was already there: what makes it match became known later. */
  late?: true
  /** Set only on a `listing-watch` candidate: what happened to the followed advert. */
  watchState?: ListingWatchState
  /** Set only on a `lead-search` candidate: the full number and who publishes. */
  lead?: { phone: string; advertiser: string | null; whatsapp: boolean | null }
}

// The recency window (`dias`) is not a criterion of an alert: it only ever sends new adverts.
const presentation = new Set([
  'page',
  'perPage',
  'sort',
  'view',
  'refLat',
  'refLng',
  'refLabel',
  'dias',
  'sinceDays',
])
const searchKeys = new Set([
  'availability',
  'q',
  'department',
  'neighborhood',
  'neighborhoods',
  'type',
  'types',
  'source',
  'bedrooms',
  'bedroomsExact',
  'bathrooms',
  'areaMin',
  'areaMax',
  'currency',
  'priceMin',
  'priceMax',
  'monthlyMax',
  'expensesMax',
  'multi',
  'pets',
  'parking',
  'furnished',
  'sinMuebles',
  'unfurnished',
  'plazo',
  'term',
  'garantia',
  'guarantees',
  'gc',
  'withExpenses',
  'dueno',
  'owner',
  'agency',
  'sedes',
  'radio',
  'radioKm',
  'comodidades',
  'dice',
  // The normalized query's name for `comodidades`; the directory's alert button sends that shape.
  'amenities',
  // Exclusions, under their URL name and the normalized query's name.
  'sinBarrios',
  'excludeNeighborhoods',
  'sinTipos',
  'excludeTypes',
  'sinPortales',
  'excludeSources',
  'sinPalabras',
  'excludeWords',
  'residencias',
  'sharedLiving',
  'sinNoche',
  'hideStayPrices',
])
const opportunityKeys = new Set([
  'availability',
  'operation',
  'department',
  'neighborhood',
  'type',
  'bedrooms',
  'maxPrice',
  'confidence',
  'evidence',
  'signal',
])
const arrayKeys = new Set([
  'types',
  'neighborhoods',
  'garantia',
  'guarantees',
  'sedes',
  'comodidades',
  'amenities',
  'dice',
  'sinBarrios',
  'excludeNeighborhoods',
  'sinTipos',
  'excludeTypes',
  'sinPortales',
  'excludeSources',
  'sinPalabras',
  'excludeWords',
])
const searchBooleans = new Set([
  'bedroomsExact',
  'multi',
  'pets',
  'parking',
  'furnished',
  'sinMuebles',
  'unfurnished',
  'gc',
  'withExpenses',
  'dueno',
  'owner',
  'sinNoche',
  'hideStayPrices',
])
const searchNumbers = new Set([
  'bedrooms',
  'bathrooms',
  'areaMin',
  'areaMax',
  'priceMin',
  'priceMax',
  'monthlyMax',
  'expensesMax',
  'radio',
  'radioKm',
])
const knownSedes = new Set(MUTUALISTA_SEDES.map(sede => sede.osmId))

export function rentalAlertRecord(input: unknown): input is Record<string, unknown> {
  return input !== null && typeof input === 'object' && !Array.isArray(input)
}

function populated(value: unknown): boolean {
  return (
    value !== undefined &&
    value !== null &&
    value !== '' &&
    !(Array.isArray(value) && value.length === 0)
  )
}

/** Reject unsupported criteria instead of turning a narrow subscription into a broad one. */
export function normalizeRentalAlertFilters(
  kind: RentalAlertKind,
  input: unknown
): RentalAlertFilters {
  if (kind === 'listing-watch') return { ...normalizeListingWatchFilters(input) }
  if (kind === 'lead-search') return normalizeLeadAlertFilters(input)
  if (isListingAlertKind(kind)) return normalizeListingAlertFilters(kind, input)
  if (!rentalAlertRecord(input) || Object.keys(input).length > 50)
    throw new RentalAlertValidationError('invalid_alert')
  const allowed = kind === 'rental-search' ? searchKeys : opportunityKeys
  for (const [key, value] of Object.entries(input)) {
    if (presentation.has(key) || !populated(value)) continue
    // "Bajó de precio" is about adverts already published; an alert only sends new ones, so the
    // criterion cannot be honoured. Off (as the normalized query always carries it) is no criterion.
    if (key === 'bajo' || key === 'priceDropped') {
      if ([true, '1', 1, 'true'].includes(value as string | number | boolean))
        throw new RentalAlertValidationError('unsupported_filter')
      continue
    }
    if (!allowed.has(key)) throw new RentalAlertValidationError('unsupported_filter')
    const values = Array.isArray(value) ? value : [value]
    if (Array.isArray(value) && (!arrayKeys.has(key) || value.length > 20))
      throw new RentalAlertValidationError('unsupported_filter')
    if (
      values.some(
        v => !['string', 'number', 'boolean'].includes(typeof v) || String(v).length > 1600
      )
    )
      throw new RentalAlertValidationError('invalid_alert')
    if (
      kind === 'rental-search' &&
      searchBooleans.has(key) &&
      ![true, false, '1', '0', 1, 0].includes(value as string | number | boolean)
    )
      throw new RentalAlertValidationError('unsupported_filter')
    const numeric =
      kind === 'rental-search' ? searchNumbers.has(key) : ['bedrooms', 'maxPrice'].includes(key)
    if (numeric && (!/^\d+(?:\.\d+)?$/.test(String(value)) || !Number.isFinite(Number(value))))
      throw new RentalAlertValidationError('unsupported_filter')
  }
  let params: RentalAlertFilters
  if (
    populated(input.availability) &&
    !['all', 'hide_multiple', 'hide_any'].includes(String(input.availability))
  )
    throw new RentalAlertValidationError('unsupported_filter')
  if (kind === 'rental-search') {
    for (const field of ['type', 'types', 'sinTipos', 'excludeTypes']) {
      if (!populated(input[field])) continue
      const value = input[field]
      const types = (Array.isArray(value) ? value : [value])
        .flatMap(type =>
          String(type)
            .split(',')
            .map(part => part.trim())
        )
        .filter(Boolean)
      if (types.some(type => !isRentalTypeFilter(type)))
        throw new RentalAlertValidationError('unsupported_filter')
    }
    if (populated(input.source) && !Object.hasOwn(RENTAL_SOURCE_LABEL, String(input.source)))
      throw new RentalAlertValidationError('unsupported_filter')
    const hidden = input.sinPortales ?? input.excludeSources
    if (
      (Array.isArray(hidden) ? hidden : [hidden])
        .flatMap(v => String(v ?? '').split(','))
        .map(v => v.trim())
        .some(v => v && !Object.hasOwn(RENTAL_SOURCE_LABEL, v))
    )
      throw new RentalAlertValidationError('unsupported_filter')
    const shared = input.residencias ?? input.sharedLiving
    if (populated(shared) && !['ocultar', 'solo'].includes(String(shared)))
      throw new RentalAlertValidationError('unsupported_filter')
    if (populated(input.currency) && !['UYU', 'USD'].includes(String(input.currency).toUpperCase()))
      throw new RentalAlertValidationError('unsupported_filter')
    const guarantee = input.garantia ?? input.guarantees
    const guarantees = (Array.isArray(guarantee) ? guarantee : [guarantee])
      .flatMap(v => String(v ?? '').split(','))
      .filter(Boolean)
    if (guarantees.some(v => !RENTAL_GUARANTEE_PUBLISHED.includes(v as never)))
      throw new RentalAlertValidationError('unsupported_filter')
    // An amenity the directory cannot filter would be dropped by normalisation: a wider alert.
    const amenity = input.comodidades ?? input.amenities
    const amenities = (Array.isArray(amenity) ? amenity : [amenity])
      .flatMap(v => String(v ?? '').split(','))
      .map(v => v.trim())
      .filter(Boolean)
    if (amenities.some(v => !isRentalAmenity(v)))
      throw new RentalAlertValidationError('unsupported_filter')
    const claims = (Array.isArray(input.dice) ? input.dice : String(input.dice ?? '').split(','))
      .map(v => String(v).trim())
      .filter(Boolean)
    if (claims.some(v => !(RENTAL_ADVERT_CLAIMS as readonly string[]).includes(v)))
      throw new RentalAlertValidationError('unsupported_filter')
    const query = normalizeRentalQuery(input)
    for (const field of [
      'bedrooms',
      'bathrooms',
      'areaMin',
      'areaMax',
      'priceMin',
      'priceMax',
      'monthlyMax',
      'expensesMax',
    ] as const) {
      if (populated(input[field]) && query[field] === null)
        throw new RentalAlertValidationError('unsupported_filter')
    }
    if (populated(input.sedes)) {
      const raw = (Array.isArray(input.sedes) ? input.sedes : [input.sedes])
        .flatMap(v => String(v).split(','))
        .filter(Boolean)
      if (
        raw.some(
          v => !/^\d+$/.test(v) || !query.sedes.includes(Number(v)) || !knownSedes.has(Number(v))
        )
      )
        throw new RentalAlertValidationError('unsupported_filter')
    }
    if (populated(input.agency) && !query.agency)
      throw new RentalAlertValidationError('unsupported_filter')
    // A word the parser drops (one letter, the eleventh) would widen the alert without saying so.
    if (populated(input.sinPalabras ?? input.excludeWords) && !query.excludeWords?.length)
      throw new RentalAlertValidationError('unsupported_filter')
    query.neighborhoods.sort((a, b) => a.localeCompare(b, 'es'))
    query.excludeNeighborhoods?.sort((a, b) => a.localeCompare(b, 'es'))
    query.guarantees.sort()
    query.sedes.sort((a, b) => a - b)
    params = rentalQueryToParams({
      ...query,
      page: 1,
      perPage: 24,
      // The default order never travels, so an alert's identity does not depend on it.
      sort: RENTAL_DEFAULT_SORT,
      sinceDays: null,
      refLat: null,
      refLng: null,
      refLabel: '',
    })
    if (!query.sedes.length) delete params.radio
  } else {
    if (populated(input.operation) && input.operation !== 'rent')
      throw new RentalAlertValidationError('unsupported_filter')
    for (const [key, values] of Object.entries({
      type: ['all', 'casa', 'apartamento'],
      confidence: ['all', 'supported', 'limited'],
      evidence: ['all', 'standard', 'exploratory'],
      signal: ['all', 'total_price', 'price_per_m2'],
    })) {
      if (populated(input[key]) && !values.includes(String(input[key])))
        throw new RentalAlertValidationError('unsupported_filter')
    }
    const query = normalizeOpportunityQuery({ ...input, operation: 'rent' })
    if (populated(input.bedrooms) && query.bedrooms === '')
      throw new RentalAlertValidationError('unsupported_filter')
    if (populated(input.maxPrice) && query.maxPrice === null)
      throw new RentalAlertValidationError('unsupported_filter')
    params = {}
    for (const field of [
      'department',
      'neighborhood',
      'type',
      'bedrooms',
      'maxPrice',
      'confidence',
      'evidence',
      'signal',
      'availability',
    ] as const) {
      const value = query[field]
      if (value !== '' && value !== null && value !== 'all') params[field] = String(value)
    }
  }
  return Object.fromEntries(Object.entries(params).sort(([a], [b]) => a.localeCompare(b)))
}

export function rentalAlertSearchUrl(alert: {
  kind: RentalAlertKind
  filters: RentalAlertFilters
  locale?: string
}): string {
  const prefix = alert.locale === 'en' || alert.locale === 'pt' ? `/${alert.locale}` : ''
  // A watch is not a search: its filters describe the advert and never travel in the URL.
  if (alert.kind === 'listing-watch')
    return `${prefix}${LISTING_WATCH_FEEDS[alert.filters.feed ?? ''] ?? '/'}`
  // The desks exist only in Spanish.
  if (alert.kind === 'lead-search') return leadAlertSearchUrl(alert.filters)
  const listing = isListingAlertKind(alert.kind) ? alert.kind : null
  const params = new URLSearchParams(
    listing ? listingAlertUrlFilters(listing, alert.filters) : alert.filters
  )
  const path = listing
    ? listingAlertPath(listing, alert.filters)
    : alert.kind === 'rental-opportunity'
      ? '/oportunidades-inmobiliarias-uruguay'
      : '/alquileres-uruguay'
  if (alert.kind === 'rental-opportunity') params.set('operation', 'rent')
  const query = params.toString()
  return `${prefix}${path}${query ? `?${query}` : ''}`
}

/** What an alert would follow, from the address of a page with its filters on: the way back of the above. */
export function rentalAlertOfUrl(
  raw: unknown
): { kind: RentalAlertKind; filters: RentalAlertFilters } | null {
  if (typeof raw !== 'string' || raw.length > 4_000) return null
  let url: URL
  try {
    url = new URL(raw, 'https://cambio-uruguay.com')
  } catch {
    return null
  }
  if (!/^(?:www\.)?cambio-uruguay\.com$/.test(url.hostname)) return null
  const path = url.pathname.replace(LOCALE_PREFIX_RE, '').replace(/\/$/, '')
  const asked = Object.fromEntries(url.searchParams)
  // The same filter twice: keeping one of them would follow another search.
  if (Object.keys(asked).length !== [...url.searchParams].length) return null
  if (path === '/alquileres-uruguay') return { kind: 'rental-search', filters: asked }
  if (path === '/oportunidades-inmobiliarias-uruguay')
    return asked.operation === 'sale' ? null : { kind: 'rental-opportunity', filters: asked }
  const listing = listingAlertOfPath(path)
  return listing && { kind: listing.kind, filters: { ...asked, ...listing.filters } }
}

/**
 * Do the stored filters still mean what they meant at creation? A directory that renames or drops
 * an option would otherwise silently widen the alert. Keys the normaliser adds are fine (they can
 * only narrow); a stored key it drops or rewrites is not.
 */
export function rentalAlertFiltersCurrent(kind: RentalAlertKind, stored: unknown): boolean {
  // An unfiltered alert saved before `minimize: false` has no `filters` field at all.
  const filters = stored === undefined || stored === null ? {} : stored
  if (!rentalAlertRecord(filters)) return false
  try {
    const normalized = normalizeRentalAlertFilters(kind, filters)
    return Object.entries(filters).every(([key, value]) => normalized[key] === value)
  } catch {
    return false
  }
}

export function rentalAlertSignature(kind: RentalAlertKind, filters: RentalAlertFilters): string {
  // One watch per advert: the title or price the page showed that day does not make another one.
  const identity = kind === 'listing-watch' ? { item: filters.item ?? '' } : filters
  return JSON.stringify([kind, Object.entries(identity).sort(([a], [b]) => a.localeCompare(b))])
}
