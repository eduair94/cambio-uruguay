// The question of the estimator in the address of its page, and the words of its answer. The figures
// come from the API (`GET /property-estimate`, classes/propertypanel/estimator.ts). PURE: no Nuxt.
import { formatNumber, formatUSD, formatUYU } from './format'
import type { RentalAnalysisQuery } from './rentalAnalysis'

export const PROPERTY_ESTIMATE_OPERATIONS = [
  { value: 'rent', label: 'Alquilar' },
  { value: 'season', label: 'Temporada' },
  { value: 'sale', label: 'Vender' },
] as const
export type PropertyEstimateOperation = (typeof PROPERTY_ESTIMATE_OPERATIONS)[number]['value']

export interface PropertyEstimateQuery {
  operation: PropertyEstimateOperation
  department: string
  zone: string
  type: 'apartamento' | 'casa'
  bedrooms: number
  bathrooms: number | null
  area: number | null
  garage: boolean
  furnished: boolean
  brandNew: boolean
  /** What the owner thinks of asking. */
  asking: number | null
  currency: 'UYU' | 'USD'
}

/** The limits of the API: outside them there is no question. */
export const PROPERTY_ESTIMATE_LIMITS = {
  /** This many or more: the model does not tell them apart. */
  bedrooms: 5,
  bathrooms: 5,
  area: [15, 2_000],
  asking: [1, 100_000_000],
} as const

const text = (value: unknown): string =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 80) : ''
const numberIn = (value: unknown, low: number, high: number): number | null => {
  const found = text(value) ? Number(text(value)) : NaN
  return Number.isFinite(found) && found >= low && found <= high ? found : null
}

/** Homes are sold in dollars and rented in pesos, until the person says another thing. */
export const usualCurrency = (operation: PropertyEstimateOperation): 'UYU' | 'USD' =>
  operation === 'rent' ? 'UYU' : 'USD'

/** What the address says, with a default for what it does not. Without a zone there is no question yet. */
export function propertyEstimateQueryOf(query: Record<string, unknown>): PropertyEstimateQuery {
  const [lowArea, highArea] = PROPERTY_ESTIMATE_LIMITS.area
  const [lowAsking, highAsking] = PROPERTY_ESTIMATE_LIMITS.asking
  const operation =
    PROPERTY_ESTIMATE_OPERATIONS.find(option => option.value === query.operation)?.value ?? 'rent'
  const bedrooms = numberIn(query.bedrooms, 0, 20)
  const bathrooms = numberIn(query.bathrooms, 1, PROPERTY_ESTIMATE_LIMITS.bathrooms)
  const currency =
    query.currency === 'USD' || query.currency === 'UYU' ? query.currency : usualCurrency(operation)
  return {
    operation,
    department: text(query.department),
    zone: text(query.zone),
    type: query.type === 'casa' ? 'casa' : 'apartamento',
    bedrooms:
      bedrooms === null ? 2 : Math.min(PROPERTY_ESTIMATE_LIMITS.bedrooms, Math.round(bedrooms)),
    bathrooms: bathrooms === null ? null : Math.round(bathrooms),
    area: numberIn(query.area, lowArea, highArea),
    garage: query.garage === '1',
    furnished: operation === 'rent' && query.furnished === '1',
    brandNew: operation !== 'season' && query.new === '1',
    asking: operation === 'season' ? null : numberIn(query.asking, lowAsking, highAsking),
    currency,
  }
}

/** Keep the home a reader chose even if the estimator still needs a neighborhood. */
export function estimateFromRentalAnalysis(analysis: RentalAnalysisQuery): Record<string, string> {
  const params = propertyEstimateParams({
    ...propertyEstimateQueryOf({}),
    department: analysis.department,
    zone: analysis.neighborhood,
    type: analysis.type === 'casa' ? 'casa' : 'apartamento',
    bedrooms: analysis.bedrooms ?? 2,
    currency: analysis.currency,
  })
  if (!params.zone) delete params.zone
  return params
}

/** Back to the address: only what was said. The API takes the same names. */
export function propertyEstimateParams(query: PropertyEstimateQuery): Record<string, string> {
  const params: Record<string, string> = {
    operation: query.operation,
    department: query.department,
    zone: query.zone,
    type: query.type,
    bedrooms: String(query.bedrooms),
  }
  if (query.operation === 'season') return params
  if (query.bathrooms !== null) params.bathrooms = String(query.bathrooms)
  if (query.area !== null) params.area = String(query.area)
  if (query.garage) params.garage = '1'
  if (query.furnished && query.operation === 'rent') params.furnished = '1'
  if (query.brandNew) params.new = '1'
  if (query.asking !== null) params.asking = String(query.asking)
  if (query.asking !== null || query.currency !== usualCurrency(query.operation))
    params.currency = query.currency
  return params
}

export const isPropertyEstimateAsked = (query: PropertyEstimateQuery): boolean =>
  Boolean(query.department && query.zone)

export interface PropertyEstimateZone {
  department: string
  name: string
  rent: number
  sale: number
}
export interface PropertyEstimateZones {
  generatedAt: string
  zones: PropertyEstimateZone[]
}

type EstimateScope = 'barrio' | 'localidad' | 'departamento'
export interface PropertyEstimateWeeks {
  gapPct: number
  /** The price the owner typed, not one of the fixed steps. */
  asked: boolean
  halfWeeks: number | null
}
/** An advert behind the estimate, still published. */
export interface PropertyEstimateComparable {
  key: string
  path: string
  title: string
  place: string
  photo: string | null
  bedrooms: number | null
  areaM2: number | null
  price: { amount: number; currency: 'UYU' | 'USD' }
  /** What it would ask with the features typed. */
  usd: number
}
export interface PropertyEstimateFigure {
  usd: number
  lowUsd: number
  highUsd: number
  n: number
  scope: EstimateScope
  errorPct: number | null
  asking: { usd: number; gapPct: number; position: 'below' | 'within' | 'above' } | null
  time: { source: string; at: PropertyEstimateWeeks[] }[]
  comparables: PropertyEstimateComparable[]
}
export interface PropertyEstimateReply {
  status: 'ok' | 'too_few' | 'unknown_zone'
  generatedAt: string
  usdUyu: number
  zone: { department: string; name: string } | null
  estimate: PropertyEstimateFigure | null
  season: {
    scope: EstimateScope
    /** The day those prices were read. */
    readAt: string
    periods: {
      key: 'enero' | 'febrero' | 'reveillon'
      year: number
      lowUsd: number
      usd: number
      highUsd: number
      n: number
    }[]
  } | null
}

const round = (value: number, step: number): number => Math.round(value / step) * step

/** An estimate is not exact to the peso: rents to $ 100 or US$ 5, sales to US$ 500. */
export function propertyEstimateMoney(
  usd: number,
  operation: PropertyEstimateOperation,
  currency: 'UYU' | 'USD',
  usdUyu: number
): string {
  if (operation !== 'rent') return formatUSD(round(usd, usd >= 50_000 ? 500 : 50), 0)
  return currency === 'UYU' ? formatUYU(round(usd * usdUyu, 100), 0) : formatUSD(round(usd, 5), 0)
}

type EstimatePeriod = NonNullable<PropertyEstimateReply['season']>['periods'][number]
export function estimatePeriodLabel({ key, year }: Pick<EstimatePeriod, 'key' | 'year'>): string {
  if (key === 'enero') return `Enero ${year}`
  return key === 'febrero' ? `Febrero ${year}` : `Fin de Año ${year}`
}

/** Where the asking price falls. Whole sentences: the translator reads them from here. */
export function askingVerdict({
  gapPct,
  position,
}: NonNullable<PropertyEstimateFigure['asking']>): string {
  if (Math.round(Math.abs(gapPct)) < 3) return 'Tu precio es el que se pide por una parecida.'
  if (gapPct > 0)
    return position === 'within'
      ? 'Tu precio está por encima de lo estimado, dentro de lo que se pide.'
      : 'Tu precio está por encima de lo estimado, fuera de lo habitual.'
  return position === 'within'
    ? 'Tu precio está por debajo de lo estimado, dentro de lo que se pide.'
    : 'Tu precio está por debajo de lo estimado, fuera de lo habitual.'
}

/** «+29 %». */
export function signedPct(pct: number): string {
  const size = Math.round(Math.abs(pct))
  return `${size === 0 ? '' : pct > 0 ? '+' : '−'}${formatNumber(size, 0)} %`
}

export const askingGapLabel = ({ gapPct, asked }: PropertyEstimateWeeks): string => {
  if (asked) return 'Tu precio'
  if (gapPct === 0) return 'Lo estimado'
  const count = Math.abs(gapPct)
  return gapPct > 0 ? `${count} % más` : `${count} % menos`
}

/** The weeks after which half of the similar adverts had left. The model looks half a year ahead. */
export const weeksLabel = (weeks: number | null): string =>
  weeks === null ? 'Más de 26' : formatNumber(Math.max(1, Math.round(weeks)), 0)

/** Nobody chooses to publish on these the way they choose a portal: they are videos of agencies. */
const SOCIAL_SOURCES: ReadonlySet<string> = new Set(['tiktok', 'instagram', 'facebookreels'])
/** The portals the table shows: three fit beside the price at 1280 px. */
export const weeksPortals = (
  time: PropertyEstimateFigure['time']
): PropertyEstimateFigure['time'] =>
  time.filter(({ source }) => !SOCIAL_SOURCES.has(source)).slice(0, 3)

/** One row per price and one column per portal. */
export function weeksTable(time: PropertyEstimateFigure['time']) {
  const steps = time[0]?.at ?? []
  return steps.map((step, index) => ({
    label: askingGapLabel(step),
    asked: step.asked,
    gapPct: step.gapPct,
    weeks: Object.fromEntries(
      time.map(({ source, at }) => [source, weeksLabel(at[index]?.halfWeeks ?? null)])
    ),
  }))
}
