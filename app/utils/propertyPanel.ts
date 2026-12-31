// The panel of owners and agencies (/panel-inmobiliario): what an account follows, how much of it
// each plan opens, and what the figures of an advert mean. The figures come from the daily job
// currency-property-panel (docs/app/PROPERTY_PANEL.md); nothing is estimated here.
import { tierAtLeast, type AdFreeTier } from './adFree'
import { multiFilterOf } from './multiFilter'
import { formatNumber, formatUSD, formatUYU } from './format'
import type { PropertyEstimateComparable, PropertyEstimateWeeks } from './propertyEstimate'

export const PROPERTY_PANEL_PATH = '/panel-inmobiliario'
export const propertyPanelReportPath = (id: string): string =>
  `${PROPERTY_PANEL_PATH}/informe/${encodeURIComponent(id)}`

export type PanelPlan = 'gratis' | 'completo' | 'empresa'
export interface PanelLimits {
  properties: number
  agencies: number
  /** Homes of an agency the table shows, the furthest from their estimate first. Null = all. */
  portfolio: number | null
}
export const PANEL_LIMITS: Readonly<Record<PanelPlan, PanelLimits>> = Object.freeze({
  gratis: Object.freeze({ properties: 10, agencies: 1, portfolio: 10 }),
  completo: Object.freeze({ properties: 100, agencies: 5, portfolio: null }),
  empresa: Object.freeze({ properties: 1000, agencies: 30, portfolio: null }),
})
export const panelPlanOf = (tier: AdFreeTier): PanelPlan =>
  tierAtLeast(tier, 'empresa') ? 'empresa' : tierAtLeast(tier, 'completo') ? 'completo' : 'gratis'

/**
 * An advert is above or below its estimate from this distance on. Half of the estimates of adverts
 * whose price is known miss by 12 % in rent and 15 % in sale: closer than that is not a finding.
 */
export const PANEL_GAP_PCT = 15

/**
 * Past these the advert is another kind of home, or its surface is wrong: its estimate says nothing,
 * so it counts neither as above nor as below and goes last. 5 % of the adverts (31/12/2026).
 */
export const PANEL_UNLIKE = Object.freeze({ above: 60, below: -40 })

/** `first`: above its estimate and late, the short list to look at. */
export const PANEL_STATES = ['first', 'above', 'price', 'below', 'late'] as const
export type PanelState = (typeof PANEL_STATES)[number]
export const PANEL_STATE_LABEL: Readonly<Record<PanelState, string>> = Object.freeze({
  first: 'Para revisar primero',
  above: 'Por encima de lo estimado',
  price: 'En precio',
  below: 'Por debajo de lo estimado',
  late: 'Llevan mucho más que su zona',
})
export type PanelPriceState = 'above' | 'price' | 'below' | 'unlike'
export function priceStateOf(gapPct: number): PanelPriceState {
  if (gapPct > PANEL_UNLIKE.above || gapPct < PANEL_UNLIKE.below) return 'unlike'
  return gapPct >= PANEL_GAP_PCT ? 'above' : gapPct <= -PANEL_GAP_PCT ? 'below' : 'price'
}

export type PanelOperation = 'rent' | 'sale'
export const PANEL_OPERATION_LABEL: Readonly<Record<PanelOperation, string>> = Object.freeze({
  rent: 'Alquiler',
  sale: 'Venta',
})

/** An advert somebody pasted. Its id does not say whether it rents or sells: both are looked up. */
export type PanelAdvertLink =
  { listingId: string } | { page: string; operation: PanelOperation } | { id: string }

const PORTAL_LINKS: readonly [host: RegExp, id: RegExp, listing: (id: string) => string][] = [
  [/(?:^|\.)infocasas\.com\.uy$/, /\/(\d{5,})\/?$/, id => `infocasas:${id}`],
  [/(?:^|\.)mercadolibre\.com\.uy$/, /\/MLU-?(\d{6,})(?:-|\/|$)/i, id => `mercadolibre:MLU${id}`],
  [
    /(?:^|\.)casasweb\.com$/,
    /(?:_|\/)([A-Z]{2,4}\d{3,})\/?$/i,
    id => `casasweb:${id.toUpperCase()}`,
  ],
  [
    /^inmuebles\.elpais\.com\.uy$/,
    /\/property\/([a-f\d]{24})\/?$/i,
    id => `elpais:${id.toLowerCase()}`,
  ],
  [/(?:^|\.)facebook\.com$/, /\/marketplace\/item\/(\d{6,})\/?$/, id => `facebook:${id}`],
  [/(?:^|\.)tiktok\.com$/, /\/video\/(\d{6,})\/?$/, id => `tiktok:${id}`],
  [/(?:^|\.)instagram\.com$/, /\/(?:p|reel)\/([\w-]{5,})\/?$/, id => `instagram:${id}`],
]
const OWN_PAGES: readonly [RegExp, PanelOperation][] = [
  [/\/alquileres\/([\w-]{3,200})\/?$/, 'rent'],
  [/\/venta-viviendas-uruguay\/([\w-]{3,200})\/?$/, 'sale'],
]

/** What advert a pasted text points at, or null when it is not a link of a portal we read. */
export function panelAdvertOf(text: unknown): PanelAdvertLink | null {
  const raw = String(text ?? '').trim()
  if (!raw || raw.length > 600 || /\s/.test(raw)) return null
  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
  } catch {
    return null
  }
  const host = url.hostname.toLowerCase()
  if (/(?:^|\.)cambio-uruguay\.com$/.test(host)) {
    const report = url.pathname.match(/\/panel-inmobiliario\/informe\/([^/]+)\/?$/)?.[1]
    if (report) {
      const id = report.replace(/%3a/gi, ':')
      return isPanelRowId(id) ? { id } : null
    }
    for (const [pattern, operation] of OWN_PAGES) {
      const page = url.pathname.match(pattern)?.[1]
      if (page) return { page, operation }
    }
    return null
  }
  for (const [portal, id, listing] of PORTAL_LINKS) {
    if (!portal.test(host)) continue
    const found = url.pathname.match(id)?.[1]
    return found ? { listingId: listing(found) } : null
  }
  return null
}

/**
 * The rows an advert may be stored as: its link does not say whether it rents or sells, and our
 * catalogue of sales keeps the reference of Casasweb without its letters.
 */
export const panelAdvertIds = (listingId: string): string[] => [
  `rent:${listingId}`,
  `sale:${listingId.replace(/^casasweb:[A-Z]+/, 'casasweb:')}`,
]

const ROW_ID = /^(?:rent|sale):[a-z]{3,20}:[\w-]{3,40}$/
export const isPanelRowId = (value: unknown): value is string =>
  typeof value === 'string' && ROW_ID.test(value)
/** The name of an agency on a portal: `infocasas:91`, `mercadolibre:uruhaus`. */
export const isPanelNode = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z]{3,20}:[^\s$]{1,120}$/.test(value)

/** What part of an agency is followed: null = all of it. */
export interface PanelScope {
  operation: PanelOperation | null
  department: string | null
  neighborhood: string | null
}
const placeOf = (value: unknown): string | null => {
  const text = typeof value === 'string' ? value.trim() : ''
  return text && text.length <= 80 ? text : null
}
export function panelScopeOf(input: Record<string, unknown> | null | undefined): PanelScope {
  const department = placeOf(input?.department)
  return {
    operation: input?.operation === 'rent' || input?.operation === 'sale' ? input.operation : null,
    department,
    // A barrio without its department names two places: «Centro» is in half the country.
    neighborhood: department ? placeOf(input?.neighborhood) : null,
  }
}

export const PANEL_SORTS = ['gap', 'gap_asc', 'late', 'price', 'price_desc'] as const
export type PanelSort = (typeof PANEL_SORTS)[number]
export const PANEL_SORT_LABEL: Readonly<Record<PanelSort, string>> = Object.freeze({
  gap: 'Más caras que lo estimado',
  gap_asc: 'Más baratas que lo estimado',
  late: 'Más tiempo publicadas',
  price: 'Menor precio',
  price_desc: 'Mayor precio',
})
export const PANEL_PAGE_SIZE = 25

export interface PanelQuery {
  operation: string
  /** `rent|montevideo|pocitos|apartamento`, several with `;`: a barrio may have a comma. */
  zone: string
  state: string
  agency: string
  sort: PanelSort
  page: number
}
const ZONE_ID = /^(?:rent|sale)\|[^|$]{1,60}\|[^|$]{0,80}\|[a-z]{3,20}$/
export const isPanelZoneId = (value: unknown): value is string =>
  typeof value === 'string' && ZONE_ID.test(value)

export const zoneList = (value: unknown): string[] =>
  typeof value === 'string' ? [...new Set(value.split(';').filter(isPanelZoneId))].slice(0, 40) : []

export function panelQueryOf(query: Record<string, unknown>): PanelQuery {
  const page = Number(query.page)
  return {
    operation: multiFilterOf(query.operation, ['rent', 'sale']),
    zone: zoneList(query.zone).join(';'),
    state: multiFilterOf(query.state, PANEL_STATES),
    // Not `multiFilterParts`: thirty names are longer than the text it reads.
    agency: [
      ...new Set(
        String(query.agency ?? '')
          .slice(0, 4_000)
          .split(',')
      ),
    ]
      .filter(isPanelNode)
      .slice(0, 30)
      .join(','),
    sort: PANEL_SORTS.find(sort => sort === query.sort) ?? 'gap',
    page: Number.isInteger(page) && page > 0 && page <= 400 ? page : 1,
  }
}

/** Weeks a similar advert takes to leave, from today. Null = later than we have measured. */
export interface PanelTime {
  fromWeeks: number | null
  halfWeeks: number | null
  toWeeks: number | null
}
export interface PanelEstimate {
  usd: number
  lowUsd: number
  highUsd: number
  n: number
  gapPct: number
}
export interface PanelHome {
  id: string
  operation: PanelOperation
  /** Its page on this site. */
  path: string
  url: string
  title: string
  department: string
  neighborhood: string
  propertyType: string
  bedrooms: number | null
  areaM2: number | null
  photo: string | null
  price: { amount: number; currency: 'USD' | 'UYU' }
  /** Published in pesos, read as dollars: a mistake its publisher can correct. */
  currencyInferred?: true
  priceUsd: number
  estimate: PanelEstimate | null
  time: PanelTime | null
  /** Days on offer as far as we know, and how many half of its zone has. */
  days: number | null
  zoneDays: number | null
  late: boolean
  /** Its last change of price. A typo put right gives no percentage. */
  lastPct: number | null
  changedOn: string | null
  portals: string[]
  agency: { name: string; deduced: boolean } | null
  /** Followed one by one, not as part of an agency. */
  own: boolean
}

/** What the page of an advert says about its time on offer. */
export type PanelListing = Pick<PanelHome, 'id' | 'days' | 'zoneDays' | 'late' | 'time'>

export interface PanelSummary {
  homes: number
  estimated: number
  first: number
  above: number
  price: number
  below: number
  /** Too far from similar ones to compare. */
  unlike: number
  late: number
}
export const EMPTY_PANEL_SUMMARY: PanelSummary = Object.freeze({
  homes: 0,
  estimated: 0,
  first: 0,
  above: 0,
  price: 0,
  below: 0,
  unlike: 0,
  late: 0,
})

/** A business on Google Maps, and how we know it is the agency. */
export interface PanelBusiness {
  name: string
  address: string
  rating: number | null
  reviews: number
  website: string | null
  mapsUrl: string | null
  hours: string[]
  proof: 'phone' | 'website' | 'name'
}
export interface PanelAgencyFollow extends PanelScope {
  node: string
  name: string
  /** Where it publishes. */
  portals: string[]
  homes: number
  /** Homes given to it because the same advert carries its name on another portal. */
  deduced: number
  business: PanelBusiness | null
  /** No portal shows it any more. */
  gone: boolean
}
export interface PanelPropertyFollow {
  id: string
  title: string
  gone: boolean
}
/** A home not published yet: a question of the estimator, kept. */
export interface PanelDraft {
  key: string
  params: Record<string, string>
}
export interface PanelZoneOption {
  id: string
  department: string
  neighborhood: string
  homes: number
}
export interface PanelReply {
  plan: PanelPlan
  generatedAt: string | null
  usdUyu: number | null
  agencies: PanelAgencyFollow[]
  properties: PanelPropertyFollow[]
  drafts: PanelDraft[]
  /** Follows past what the plan opens: they wait, nothing is deleted. */
  paused: number
  summary: PanelSummary
  zones: PanelZoneOption[]
  homes: PanelHome[]
  total: number
  page: number
  /** Homes of followed agencies the plan leaves out of the table. */
  hidden: number
  /** The email of every Monday. */
  weekly: boolean
}

/** What the email of a week says. */
export interface PanelWeek {
  summary: PanelSummary
  /** Homes whose price changed in seven days, and how many there are in all. */
  changed: PanelHome[]
  changedTotal: number
  /** The ones to look at first. */
  stuck: PanelHome[]
  stuckTotal: number
  zones: { zone: PanelZoneOption; entered: number; lowered: number }[]
}

export interface PanelAgencyFound {
  node: string
  name: string
  portals: string[]
  adverts: number
  /** Where most of its adverts are: «Meikle» is one agency in Carrasco and another in El Pinar. */
  place: string
  places?: { operation: PanelOperation; department: string; neighborhood: string; homes: number }[]
}

export interface PanelZone {
  id: string
  operation: PanelOperation
  department: string
  neighborhood: string
  propertyType: string
  homes: number
  entered: number
  lowered: number
  raised: number
  /** Adverts that left. Null while there is no record of it (sales). */
  left: number | null
  leftDays: number
  ageDays: number | null
  byBedrooms: { bedrooms: number; n: number; lowUsd: number; usd: number; highUsd: number }[]
  agencies: { name: string; homes: number; gapPct: number | null }[]
}
export interface PanelZoneReply {
  plan: PanelPlan
  generatedAt: string | null
  usdUyu: number | null
  zone: PanelZone | null
  lowered: PanelHome[]
  entered: PanelHome[]
}

/** What the report takes from the estimator's API. */
export interface StoredEstimate {
  time: { source: string; at: PropertyEstimateWeeks[] }[]
  comparables: { key: string; usd: number }[]
}
export interface PanelReport {
  generatedAt: string
  usdUyu: number
  home: PanelHome
  /** What it takes to leave its portal at each price. Empty when it cannot be told. */
  weeks: PropertyEstimateWeeks[]
  zone: PanelZone | null
  comparables: Omit<PropertyEstimateComparable, 'usd'>[]
}

/** Whole weeks on offer, one at least. */
const panelWholeWeeks = (weeks: number): number => Math.max(1, Math.round(weeks))
export const panelWeeks = (days: number): number => panelWholeWeeks(days / 7)

/** «5–13» weeks, or «9+» where nobody measured the end. Null when there is nothing to say. */
export function panelWeeksRange(time: PanelTime | null, longest = 26): string | null {
  if (!time) return null
  const { fromWeeks, toWeeks } = time
  if (fromWeeks === null) return `${longest}+`
  const from = panelWholeWeeks(fromWeeks)
  if (toWeeks === null) return `${from}+`
  const to = panelWholeWeeks(toWeeks)
  return from === to ? String(from) : `${from}–${to}`
}

export const panelPrice = ({ amount, currency }: PanelHome['price']): string =>
  currency === 'USD' ? formatUSD(amount, 0) : formatUYU(amount, 0)

/** «Pocitos», or the department where nobody wrote the barrio. */
export const panelPlace = (at: { department: string; neighborhood: string }): string =>
  at.neighborhood || at.department

/** «2 dorm. · 65 m²». */
export const panelSize = ({ bedrooms, areaM2 }: Pick<PanelHome, 'bedrooms' | 'areaM2'>): string =>
  [
    bedrooms === null ? '' : bedrooms === 0 ? 'monoambiente' : `${bedrooms}\u00A0dorm.`,
    areaM2 ? `${formatNumber(areaM2, 0)}\u00A0m²` : '',
  ]
    .filter(Boolean)
    .join(' · ')

const ZONE_KIND: Readonly<Record<string, string>> = {
  'rent|apartamento': 'Apartamentos en alquiler',
  'rent|casa': 'Casas en alquiler',
  'sale|apartamento': 'Apartamentos en venta',
  'sale|casa': 'Casas en venta',
}
/** What a zone of the panel gathers, from its id: `rent|montevideo|pocitos|apartamento`. */
export const panelZoneKind = (id: string): string =>
  ZONE_KIND[`${id.slice(0, 4)}${id.slice(id.lastIndexOf('|'))}`] ?? 'Viviendas'
