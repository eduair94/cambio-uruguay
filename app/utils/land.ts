// Land for sale (lots, small farms and fields): what /api/land answers and what a search of it is.
// The rows are written by the job `currency-terrenos` (classes/terrenos/types.ts, docs/app/TERRENOS.md).
//
// PURE module, relative imports only: the server, the pages and the tests share it.
import { ADVERT_ENTRY_MAX, type AdvertClaim, type AdvertFacts } from './advertFacts'
import { DEPARTMENT_BOXES } from './uruguayBounds'
import { slugifyDepartment } from './departments'
import { multiFilterLike, multiFilterList, multiFilterOf, multiFilterParts } from './multiFilter'
import { orderedRange } from './orderedRange'
import { directoryPage } from './pageWithinResults'
import type { AdvertiserMetadata } from './propertyAdvertiser'

export const LAND_PATH = '/terrenos-en-venta-uruguay'
export const LAND_DEALS_PATH = '/oportunidades-terrenos-uruguay'
export const LAND_PER_PAGE = 24
/** Cards one request may ask for by key: the list beside the map, the comparables of an advert. */
export const LAND_CARDS_MAX = 24
/** An advert nobody saw for longer than this is not offered (LAND_FRESH_DAYS of the job). */
export const LAND_FRESH_DAYS = 10

export type LandKind = 'terreno' | 'chacra' | 'campo'
export type LandSource = 'infocasas' | 'casasweb'
export type LandSellerType = 'inmobiliaria' | 'particular' | 'desconocido'
export type LandSeaBand = 'front' | '200' | '500' | '1000'
export type LandCondition = 'possession' | 'rights' | 'floodable' | 'presale'
export type LandSoilCategory = 'urbano' | 'suburbano' | 'rural'
export type LandFlood = 'alta' | 'media' | 'baja' | 'costera'
export type LandReason = 'price' | 'rent' | 'growth'

export interface LandPrice {
  /** The whole land in dollars, for filters, order and comparison. */
  usd: number
  /** What the advert publishes: the whole land's price or, with `per_hectare`, one hectare's. */
  amount: number
  currency: 'USD' | 'UYU'
  basis: 'total' | 'per_hectare'
  /** «Lotes desde US$ …»: the cheapest of several. */
  from: boolean
}
export interface LandArea {
  m2: number
  check: 'confirmed' | 'declared' | 'text' | 'conflict'
}
/** `null` = the advert does not say. For a service, `false` = the advert says it is missing. */
export interface LandFacts {
  frontM: number | null
  depthM: number | null
  corner: true | null
  water: boolean | null
  well: true | null
  power: boolean | null
  sewer: boolean | null
  paved: true | null
  fenced: true | null
  gated: true | null
  category: LandSoilCategory | null
  fos: number | null
  fot: number | null
  heightM: number | null
  floors: number | null
  sea: LandSeaBand | null
  seaView: true | null
  financing: true | null
  swap: true | null
  subdividable: true | null
  coneat: number | null
}
/** The asking price of this land against similar land on sale. Never a valuation. */
export interface LandComparison {
  n: number
  sellers: number
  /** US$ per m² those adverts ask, adjusted to this land's size. */
  p25: number
  median: number
  p75: number
  /** What the median means for the whole land, in dollars. */
  expectedUsd: number
  /** How far below (+) or above (−) that figure this advert asks, in percent. */
  gapPct: number
  /** p75/p25 − 1. */
  spread: number
  minM2: number
  maxM2: number
}
export interface LandRentRange {
  q25Usd: number
  q75Usd: number
  n: number
}
/** What building a small house to rent would look like here, from adverts of the same place. */
export interface LandRentCase {
  bedrooms: number
  houseUsd: number
  houseM2: number
  houses: number
  /** What is left per built m² after paying the land, up to the price of the finished house. */
  roomUsdM2: number
  annual: (LandRentRange & { rentUsd: number; summerMarket: boolean }) | null
  january: (LandRentRange & { usd: number }) | null
  place: string
}
/** Dated facts about the place. None of them says what a price will do. */
export interface LandGrowth {
  place: string
  own: boolean
  dwellings2011: number | null
  dwellings2023: number | null
  dwellingsPct: number | null
  builtSince2015Pct: number | null
  emptyPct: number | null
  emptyMedianM2: number | null
}
/** What two official maps say of the point the advert publishes. */
export interface LandSoil {
  category: LandSoilCategory | null
  instrument: string
  flood: LandFlood | null
  readAt: string
}
export interface LandOpportunity {
  level: 'solid' | 'exploratory'
  reasons: LandReason[]
}
export interface LandCut {
  fromUsd: number
  day: string
  pct: number
}

/** One advert in a list. */
export interface LandCard extends AdvertiserMetadata {
  key: string
  source: LandSource
  url: string
  title: string
  image: string | null
  /** The first ones, cover included: what the carousel of a card has before asking for the rest. */
  pictures: string[]
  /** How many photos its page has. */
  photos: number
  kind: LandKind
  price: LandPrice
  area: LandArea | null
  usdM2: number | null
  building: true | null
  builtM2: number | null
  department: string
  place: string
  within: string
  zone: string | null
  /** Its own zone and the one that contains it. */
  zones: string[]
  /** Another place the title names: the advert may be filed in the wrong one. */
  titlePlace: string | null
  address: string
  /** `around`: the advert marks a zone and not the point itself. `shared`: several adverts publish it. */
  geo: {
    lat: number
    lng: number
    precision: 'approximate' | 'shared'
    around?: true | null
  } | null
  sellerName: string
  sellerType: LandSellerType
  facts: LandFacts
  /** How the text of the advert says it is paid (utils/advertFacts.ts). */
  advert: AdvertFacts | null
  conditions: LandCondition[]
  publishedAt: string | null
  firstSeen: string
  freshAt: string
  lastSeen: string
  cut: LandCut | null
  /** Other adverts of what looks like the same land. */
  twins: number
  repeated: true | null
  soil: LandSoil | null
  compare: LandComparison | null
  rent: LandRentCase | null
  growth: LandGrowth | null
  opportunity: LandOpportunity | null
}
/** The whole advert, for its own page. */
export interface LandListing extends LandCard {
  description: string
  images: string[]
  /** Its video on YouTube. */
  videoId: string | null
  history: Array<{ day: string; usd: number }>
}

/** One place, with the ones inside it: what its bare lots ask, and where the map draws it. */
export interface LandZone {
  key: string
  department: string
  place: string
  within: string
  lat: number | null
  lng: number | null
  adverts: number
  opportunities: number
  /** Only with eight or more lots of three or more sellers. */
  lots: {
    n: number
    sellers: number
    p25UsdM2: number
    medianUsdM2: number
    p75UsdM2: number
    medianUsd: number
    medianM2: number
  } | null
}
export interface LandSourceCoverage {
  source: LandSource
  adverts: number
  readAt: string | null
}
export interface LandCoverage {
  generatedAt: string
  total: number
  kinds: Record<LandKind, number>
  opportunities: {
    solid: number
    exploratory: number
    price: number
    rent: number
    growth: number
  }
  compared: number
  located: number
  sources: LandSourceCoverage[]
}

export interface LandFacet {
  value: string
  label: string
  count: number
}
export type LandFacetKey =
  | 'departamento'
  | 'zona'
  | 'tipo'
  | 'tiene'
  | 'suelo'
  | 'vende'
  | 'inmobiliaria'
  | 'oportunidades'
  | 'motivo'
  | 'fuente'
export type LandFacets = Record<LandFacetKey, LandFacet[]>

export interface LandListResponse {
  status: 'ok' | 'preparing'
  items: LandCard[]
  total: number
  page: number
  pages: number
  perPage: number
  facets: LandFacets
  /** What the lots of the place ask, when the search is of one place. */
  zone: LandZone | null
  coverage: LandCoverage | null
}
/** What a pin draws and announces; the card is asked for when somebody opens it. */
export interface LandPoint {
  key: string
  lat: number
  lng: number
  usd: number
  from: boolean
  kind: LandKind
  m2: number | null
  level: LandOpportunity['level'] | null
  place: string
}
/** Adverts of a place that publish no point of their own. */
export interface LandZoneMarker {
  key: string
  place: string
  department: string
  lat: number
  lng: number
  count: number
  opportunities: number
  /** What its bare lots ask, when there are enough to say it. */
  medianUsdM2: number | null
}
export interface LandMapResponse {
  points: LandPoint[]
  zones: LandZoneMarker[]
  total: number
  /** Neither a point nor a place the map knows. */
  unplaced: number
}
export interface LandDetailResponse {
  land: LandListing
  /** What its own zone asks, when it has enough lots. */
  zone: LandZone | null
  /** The adverts its price was compared with, the closest first. */
  comparables: LandCard[]
  /** Other adverts of what looks like the same land. */
  twins: LandCard[]
  /** Others of the same place, when there is no comparison to show. */
  nearby: LandCard[]
}

// --- The search ----------------------------------------------------------------------------------

export const LAND_KINDS = [
  { id: 'terreno', label: 'Terreno', plural: 'Terrenos' },
  { id: 'chacra', label: 'Chacra', plural: 'Chacras' },
  { id: 'campo', label: 'Campo', plural: 'Campos' },
] as const

/** What the advert says the land has. Each one asks for `true`; a search asks for all it names. */
const said = (card: LandCard, claim: AdvertClaim) => card.advert?.says.includes(claim) === true
/** What the directory already lists as a feature: the block of the advert's text does not repeat it. */
export const LAND_ADVERT_LISTED: readonly AdvertClaim[] = [
  'financia',
  'financia_casa',
  'financia_banco',
  'permuta',
  'negociable',
]
export const LAND_FEATURES = [
  {
    id: 'agua',
    label: 'Agua corriente',
    has: card => card.facts.water === true,
  },
  { id: 'luz', label: 'Luz', has: card => card.facts.power === true },
  {
    id: 'saneamiento',
    label: 'Saneamiento',
    has: card => card.facts.sewer === true,
  },
  {
    id: 'pozo',
    label: 'Pozo de agua',
    has: card => card.facts.well === true,
  },
  {
    id: 'calle',
    label: 'Calle asfaltada',
    has: card => card.facts.paved === true,
  },
  {
    id: 'cercado',
    label: 'Cercado',
    has: card => card.facts.fenced === true,
  },
  {
    id: 'barrio-privado',
    label: 'Barrio privado',
    has: card => card.facts.gated === true,
  },
  {
    id: 'esquina',
    label: 'Esquina',
    has: card => card.facts.corner === true,
  },
  {
    id: 'vista-al-mar',
    label: 'Vista al mar',
    has: card => card.facts.seaView === true,
  },
  {
    id: 'financia',
    label: 'Con financiación',
    has: card => card.facts.financing === true || said(card, 'financia'),
  },
  {
    id: 'financia-casa',
    label: 'Financia quien vende',
    has: card => said(card, 'financia_casa'),
  },
  {
    id: 'financia-banco',
    label: 'Financia con banco',
    has: card => said(card, 'financia_banco'),
  },
  {
    id: 'permuta',
    label: 'Acepta permuta',
    has: card => card.facts.swap === true || said(card, 'permuta'),
  },
  {
    id: 'negociable',
    label: 'Precio conversable',
    has: card => said(card, 'negociable'),
  },
  {
    id: 'divisible',
    label: 'Se puede dividir',
    has: card => card.facts.subdividable === true,
  },
] as const satisfies ReadonlyArray<{
  id: string
  label: string
  has: (card: LandCard) => boolean
}>

export const LAND_SEA = [
  { id: 'frente', label: 'Frente al mar', bands: ['front'] },
  { id: '200', label: 'Hasta 200 m del mar', bands: ['front', '200'] },
  { id: '500', label: 'Hasta 500 m del mar', bands: ['front', '200', '500'] },
  {
    id: '1000',
    label: 'Hasta 1 km del mar',
    bands: ['front', '200', '500', '1000'],
  },
] as const satisfies ReadonlyArray<{
  id: string
  label: string
  bands: readonly LandSeaBand[]
}>

export const LAND_SOILS = [
  { id: 'urbano', label: 'Urbano' },
  { id: 'suburbano', label: 'Suburbano' },
  { id: 'rural', label: 'Rural' },
] as const

export const LAND_SELLERS = [
  {
    id: 'inmobiliaria',
    label: 'Inmobiliaria',
    is: card => card.sellerType === 'inmobiliaria',
  },
  {
    id: 'particular',
    label: 'Particular',
    is: card => card.sellerType === 'particular',
  },
  {
    id: 'dueno',
    label: 'Dueño directo',
    is: card => card.ownerDirect?.declared === true,
  },
] as const satisfies ReadonlyArray<{
  id: string
  label: string
  is: (card: LandCard) => boolean
}>

/** The three readings of an opportunity, never added into one score. */
export const LAND_REASONS = [
  { id: 'precio', reason: 'price', label: 'Pide menos que los parecidos', short: 'Pide menos' },
  { id: 'alquilar', reason: 'rent', label: 'Da para construir y alquilar', short: 'Para alquilar' },
  { id: 'crece', reason: 'growth', label: 'La zona creció', short: 'La zona creció' },
] as const satisfies ReadonlyArray<{
  id: string
  reason: LandReason
  label: string
  /** On a chip of the opportunities page. */
  short: string
}>

/** How firm the comparison behind an opportunity is. */
export const LAND_LEVELS = [
  { id: 'solid', label: 'Comparación firme' },
  { id: 'exploratory', label: 'Para mirar' },
] as const

export const LAND_SOURCES = [
  { id: 'infocasas', label: 'InfoCasas' },
  { id: 'casasweb', label: 'Casasweb' },
] as const
export const landSourceName = (source: LandSource): string =>
  LAND_SOURCES.find(({ id }) => id === source)?.label ?? source

export const LAND_SORTS = [
  { value: 'oportunidad', title: 'Mejor oportunidad' },
  { value: 'recientes', title: 'Más recientes' },
  { value: 'precio', title: 'Menor precio' },
  { value: 'precio-desc', title: 'Mayor precio' },
  { value: 'm2', title: 'Menor precio por m²' },
  { value: 'superficie', title: 'Más chicos' },
  { value: 'superficie-desc', title: 'Más grandes' },
] as const
export type LandSort = (typeof LAND_SORTS)[number]['value']
export const LAND_DEFAULT_SORT: LandSort = 'oportunidad'

export const LAND_DAYS = ['1', '3', '7', '30'] as const
export const LAND_GAPS = [10, 20, 30, 40] as const

/** A search. Lists travel as one comma-separated text (utils/multiFilter.ts). */
export interface LandQuery {
  q: string
  departamento: string
  /** Zone keys: `maldonado/punta-del-este`, which brings the places inside it too. */
  zona: string
  tipo: string
  preciomin: number | null
  preciomax: number | null
  /** The down payment in dollars, up to this much. */
  entregamax: number | null
  /** Square metres. */
  supmin: number | null
  supmax: number | null
  /** Dollars per square metre. */
  m2min: number | null
  m2max: number | null
  /** Every one of these. */
  tiene: string
  mar: string
  /** Metres of front, at least. */
  frente: number | null
  suelo: string
  vende: string
  inmobiliaria: string
  oportunidades: boolean
  motivo: string
  firmes: boolean
  /** Asks at least this percent less than similar land. */
  debajo: number | null
  bajo: boolean
  /** Nothing built on it, as far as the advert says. */
  libre: boolean
  /** Outside every flood area the official map draws, on the point the advert publishes. */
  seco: boolean
  fotos: boolean
  dias: string
  fuente: string
  claves: string[]
  orden: LandSort
  vista: 'lista' | 'mapa'
  pagina: number
}

export const LAND_DEPARTMENTS: readonly string[] = Object.keys(DEPARTMENT_BOXES)
/** Its slug is the first half of a zone key: `rio-negro/young`. */
const DEPARTMENT_BY_SLUG = new Map(LAND_DEPARTMENTS.map(name => [slugifyDepartment(name), name]))
const ids = (options: ReadonlyArray<{ id: string }>) => options.map(({ id }) => id)
/** A parameter written twice in the address counts once: the first, as the page does. */
const first = (value: unknown): unknown => (Array.isArray(value) ? value[0] : value)
const one = <T extends string>(value: unknown, allowed: readonly T[]): T | '' =>
  allowed.find(item => item === first(value)) ?? ''
const checked = (value: unknown) => ['1', 'true', true].includes(first(value) as string | true)
/** Zero limits nothing: «desde US$ 0» is every price, and no advert asks for less. */
function amount(value: unknown, max: number): number | null {
  const typed = first(value)
  if (typeof typed !== 'number' && typeof typed !== 'string') return null
  const parsed = Number(typed)
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, max) : null
}
/** Cut by characters: half an emoji makes `encodeURIComponent` throw. Signs alone search for nothing. */
function text(value: unknown, max: number): string {
  const typed = first(value)
  if (typeof typed !== 'string' || !/[\p{L}\p{N}]/u.test(typed)) return ''
  const clean = typed.replace(/\p{Cc}/gu, ' ').replace(/\s+/g, ' ')
  return [...clean.trim()].slice(0, max).join('').trimEnd()
}
/** «maldonado» and «Río Negro» as somebody writes them in an address. */
const departments = (value: unknown) =>
  multiFilterOf(
    multiFilterParts(value).map(name => DEPARTMENT_BY_SLUG.get(slugifyDepartment(name))),
    LAND_DEPARTMENTS
  )
/** The places of the departments named: one of another department would leave the search empty. */
function zones(value: unknown, departamento: string): string {
  const keys = multiFilterLike(value, /^[a-z0-9-]{2,40}\/[a-z0-9-]{2,60}$/, true)
  if (!departamento) return keys
  const named = multiFilterList(departamento).map(slugifyDepartment)
  return multiFilterList(keys)
    .filter(key => named.includes(key.split('/')[0]!))
    .join(',')
}

/** `infocasas-194549623`, `casasweb-cw258856`, `casasweb-tkv14565232`. */
export const landValidKey = (value: unknown): value is string =>
  typeof value === 'string' && /^(?:infocasas|casasweb)-[a-z0-9]{1,30}$/.test(value)
export const landKeys = (value: unknown, max: number): string[] =>
  [...new Set(String(value ?? '').split(','))].filter(landValidKey).slice(0, max)
export const landPath = (key: string): string => `${LAND_PATH}/${encodeURIComponent(key)}`

export function landNormalizeQuery(input: Record<string, unknown>): LandQuery {
  const range = (name: string, max: number) =>
    orderedRange(amount(input[`${name}min`], max), amount(input[`${name}max`], max))
  const [preciomin, preciomax] = range('precio', 1e9)
  const [supmin, supmax] = range('sup', 1e9)
  const [m2min, m2max] = range('m2', 1e6)
  const departamento = departments(input.departamento)
  const motivo = multiFilterOf(input.motivo, ids(LAND_REASONS))
  const firmes = checked(input.firmes)
  return {
    q: text(input.q, 100),
    departamento,
    zona: zones(input.zona, departamento),
    tipo: multiFilterOf(input.tipo, ids(LAND_KINDS)),
    preciomin,
    preciomax,
    entregamax: amount(input.entregamax, ADVERT_ENTRY_MAX),
    supmin,
    supmax,
    m2min,
    m2max,
    tiene: multiFilterOf(input.tiene, ids(LAND_FEATURES)),
    mar: one(input.mar, ids(LAND_SEA)),
    frente: amount(input.frente, 10_000),
    suelo: multiFilterOf(input.suelo, ids(LAND_SOILS)),
    vende: multiFilterOf(input.vende, ids(LAND_SELLERS)),
    inmobiliaria: multiFilterLike(input.inmobiliaria, /^(?:infocasas|casasweb):[\w-]{1,100}$/),
    // A reason or a firm comparison is only of an opportunity: asking for one asks for them.
    oportunidades: checked(input.oportunidades) || motivo !== '' || firmes,
    motivo,
    firmes,
    debajo: amount(input.debajo, 90),
    bajo: checked(input.bajo),
    libre: checked(input.libre),
    seco: checked(input.seco),
    fotos: checked(input.fotos),
    dias: one(input.dias, LAND_DAYS),
    fuente: multiFilterOf(input.fuente, ids(LAND_SOURCES)),
    claves: landKeys(input.claves, 100).sort(),
    orden:
      one(
        input.orden,
        LAND_SORTS.map(({ value }) => value)
      ) || LAND_DEFAULT_SORT,
    vista: first(input.vista) === 'mapa' ? 'mapa' : 'lista',
    pagina: directoryPage(input.pagina),
  }
}
export const landEmptyQuery = (): LandQuery => landNormalizeQuery({})

/** The search as the URL carries it: only what differs from the empty one. */
export function landQueryParams(query: LandQuery): Record<string, string> {
  const empty = landEmptyQuery()
  const params: Record<string, string> = {}
  for (const key of Object.keys(empty) as Array<keyof LandQuery>) {
    const value = query[key]
    if (Array.isArray(value)) {
      if (value.length) params[key] = value.join(',')
    } else if (key === 'oportunidades' && (query.motivo || query.firmes)) {
      // Said by the other one already: a search has one address.
    } else if (value !== null && value !== '' && value !== empty[key])
      params[key] = value === true ? '1' : String(value)
  }
  return params
}

/** Filters only: neither the order, the view nor the page. */
export function landFilterParams(query: LandQuery): Record<string, string> {
  const { orden: _sort, vista: _view, pagina: _page, ...filters } = landQueryParams(query)
  return filters
}

/** Filters that only make sense with another one: removing the first removes them. */
const LAND_DEPENDENTS: Partial<Record<keyof LandQuery, ReadonlyArray<keyof LandQuery>>> = {
  departamento: ['zona'],
  oportunidades: ['motivo', 'firmes'],
}
export function landWithout(query: LandQuery, keys: ReadonlyArray<keyof LandQuery>): LandQuery {
  const empty = landEmptyQuery()
  const next: Record<string, unknown> = { ...query, pagina: 1 }
  for (const key of keys)
    for (const name of [key, ...(LAND_DEPENDENTS[key] ?? [])]) next[name] = empty[name]
  return landNormalizeQuery(next)
}

/** The department a search looks at when it names one only, for the map and the texts. */
export function landOneDepartment(query: LandQuery): string {
  const named = multiFilterList(query.departamento)
  return named.length === 1 ? named[0]! : ''
}

/** Its category: the official map's, or the one the advert names. */
export function landCategory(
  card: Pick<LandCard, 'soil' | 'facts'>
): { value: LandSoilCategory; official: boolean } | null {
  if (card.soil?.category) return { value: card.soil.category, official: true }
  return card.facts.category ? { value: card.facts.category, official: false } : null
}
