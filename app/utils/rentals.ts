import {
  RENTAL_ADVERT_CLAIMS,
  advertClaimsOf,
  type AdvertClaim,
  type RentalAdvertSaid,
} from './advertFacts'
import type { ClosedFacets, MaybeClosed } from './closedScope'
import type { PriceHistorySeries } from './priceHistory'
// Shared vocabulary of the rental directory (/alquileres-uruguay).
//
// The rows are produced by the root backend job `sync_rentals.ts` and read from the app's Mongo by
// `server/api/rentals`. This module is the ONE place where the shape, the labels and the query
// contract live, so the page, the API route and the tests cannot drift apart.
//
// PURE module (no Vue/Nuxt runtime) so `normalizeRentalQuery` can be unit-tested in plain Node.
// Everything is prefixed `RENTAL_`/`rental` on purpose: `utils/` is a flat auto-import namespace
// and a bare `SOURCES` or `formatPrice` here would silently collide with another page's helper.

import { textMatcher } from './countedOptions'
import { MUTUALISTA_SEDES, type MutualistaSede } from './mutualistaSedes'
import { orderedRange } from './orderedRange'
import { textPattern, textWords } from './searchText'
import { propertyDealRank, type PropertyDealMark } from './propertyDealRank'
import { formatRentalServiceSelections, parseRentalServiceSelections } from './rentalZoneServices'
import type { RentalServiceSelection } from './rentalZoneTypes'
import { normalizeRentalReferenceLabel, parseRentalReferencePoint } from './rentalDistance'
import {
  normalizeRentalAmenities,
  RENTAL_AMENITIES,
  rentalAmenityConditions,
  type RentalAmenity,
} from './rentalAmenities'
import {
  agencyKey,
  advertiserMatches,
  ADVERTISER_EVIDENCE_MAX_AGE_DAYS,
  advertiserExpression,
  type AdvertiserMetadata,
} from './propertyAdvertiser'
import {
  normalizeRentalAvailabilityFilter,
  type RentalAvailabilityFilter,
  type RentalAvailabilitySummary,
} from './rentalAvailability'
import {
  normalizeRentalSharedLivingFilter,
  rentalSharedLivingCondition,
  type RentalSharedLivingFilter,
} from './rentalSharedLiving'

/** Portals spell the same barrio as Cordón, CORDON or cordon. Match and group them together. */
export const RENTAL_COLLATION = { locale: 'es', strength: 1 } as const
/** One freshness window for the list, map, individual pages and saved-search alerts. */
export const RENTAL_STALE_DAYS = 10

/**
 * La forma de una key de vivienda: `<slug>-<hash>` que arma `classes/rentals/dedupe.ts` en el
 * backend (slugify = minúsculas, dígitos y guiones; hash en base 36). Nada más puede ser una key.
 *
 * Sirve para cortar ANTES de tocar Mongo: en producción llegaban `/alquileres/null` y
 * `/en/alquileres/null` (un enlace roto del lado del cliente) y cada uno corría el pipeline entero de
 * la ficha para terminar en 404. `null` y `undefined` pasan el regex —son letras minúsculas— y se
 * rechazan aparte porque son exactamente lo que imprime un `String(undefined)` en una URL.
 */
export const RENTAL_KEY_RE = /^[a-z0-9][a-z0-9-]{0,180}$/
export function rentalValidKey(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value !== 'null' &&
    value !== 'undefined' &&
    RENTAL_KEY_RE.test(value)
  )
}

/** Autocomplete follows the same user expectation: a keyboard without accents can find Cordón. */
export function rentalTextMatches(value: unknown, query: string): boolean {
  return textMatcher(query)(String(value ?? ''))
}

export type RentalSource =
  | 'mercadolibre'
  | 'infocasas'
  | 'facebook'
  | 'elpais'
  | 'casasweb'
  | 'tiktok'
  | 'instagram'
  | 'facebookreels'
  | 'alquileresuy'

export type RentalPropertyType =
  'apartamento' | 'casa' | 'habitacion' | 'local' | 'oficina' | 'garaje' | 'terreno' | 'otro'

/** Search groups never become a stored property classification. Unknown types are not homes. */
export type RentalTypeFilter = RentalPropertyType | 'vivienda'
export const RENTAL_TYPE_FILTER_TYPES: Readonly<
  Record<RentalTypeFilter, readonly RentalPropertyType[]>
> = Object.freeze({
  vivienda: Object.freeze(['apartamento', 'casa', 'habitacion'] as const),
  apartamento: Object.freeze(['apartamento'] as const),
  casa: Object.freeze(['casa'] as const),
  habitacion: Object.freeze(['habitacion'] as const),
  local: Object.freeze(['local'] as const),
  oficina: Object.freeze(['oficina'] as const),
  garaje: Object.freeze(['garaje'] as const),
  terreno: Object.freeze(['terreno'] as const),
  otro: Object.freeze(['otro'] as const),
})

export function isRentalTypeFilter(value: unknown): value is RentalTypeFilter {
  return typeof value === 'string' && Object.hasOwn(RENTAL_TYPE_FILTER_TYPES, value)
}

export function normalizeRentalTypes(input: unknown): RentalTypeFilter[] {
  const values = (Array.isArray(input) ? input : [input]).flatMap(value =>
    typeof value === 'string' ? value.split(',').map(type => type.trim()) : []
  )
  return [...new Set(values.filter(isRentalTypeFilter))].sort()
}

export function rentalTypeMatches(
  propertyType: unknown,
  filter: string | readonly string[]
): boolean {
  const filters = (Array.isArray(filter) ? filter : [filter]).filter(Boolean)
  if (!filters.length) return true
  return filters.some(
    type =>
      isRentalTypeFilter(type) &&
      (RENTAL_TYPE_FILTER_TYPES[type] as readonly unknown[]).includes(propertyType)
  )
}

export type RentalSellerType = 'inmobiliaria' | 'particular' | 'desconocido'

export type RentalCurrency = 'UYU' | 'USD'

/**
 * Plazo de contrato que el aviso ofrece con sus palabras (classes/rentals/textFacts.ts). Los de
 * temporada (por noche, quincena o mes de verano) no se publican: su precio no es mensual.
 */
export type RentalTerm = 'anual' | 'invernal'
export type RentalTermFilter = '' | RentalTerm

/** Facts belonging to this advert alone; unavailable on legacy and summary-only sources. */
export interface RentalOfferDetails {
  description: string
  images: string[]
  builtArea: number | null
  totalArea: number | null
  landArea: number | null
  terraceArea: number | null
  amenities: string[]
  guaranteeText: string
}

export interface RentalOffer extends AdvertiserMetadata {
  /** Recent community reports about this advert, never a confirmed availability status. */
  availability?: RentalAvailabilitySummary
  details?: RentalOfferDetails
  source: RentalSource
  listingId: string
  url: string
  title: string
  price: number
  currency: RentalCurrency
  /** The advert said pesos; its zone's market says dollars (backend `classes/rentals/currency.ts`). */
  currencyInferred?: true
  /** Under half its zone's cheapest rents, in dollars: probably per night or per stay (backend `currency.ts`). */
  stayPriceSuspect?: true
  priceUyu: number
  commonExpenses: number | null
  commonExpensesCurrency: RentalCurrency | null
  /**
   * 'description' = the portal gave no figure and the backend read it from the advert's own text
   * (`RENTALS_GC_FROM_TEXT`, classes/rentals/textFacts.ts); the page says so next to the amount.
   * Absent = the portal published it.
   */
  commonExpensesSource?: 'description' | null
  sellerName: string
  sellerType: RentalSellerType
  image: string | null
  parkingSpaces: number | null
  /** true/false = el aviso dice amueblado / sin muebles; null = no lo dice o se contradice. */
  furnished: boolean | null
  /** Plazos que el aviso ofrece con sus palabras; vacío o ausente = no lo dice. */
  terms?: RentalTerm[]
  petsAllowed?: true | null
  guarantees?: RentalGuarantee[]
  /** What else the text of this advert says (utils/advertFacts.ts); absent or null = nothing. */
  advert?: RentalAdvertSaid | null
  publishedAt: string | null
  firstSeen: string
  lastSeen: string
  /** Cómo cambió el precio pedido de ESTE aviso desde que lo medimos (`marketpricelogs`, un punto por
   * día y sólo cuando cambia). Ausente cuando todavía no tenemos historia suya. */
  priceHistory?: PriceHistorySeries
}

/**
 * Tipos de garantía de alquiler. Espejo de `classes/rentals/guarantees.ts`.
 *
 * Se repite en vez de importarse porque `app/` es un paquete aparte y no puede alcanzar el backend
 * — la misma razón por la que existen los dos esquemas de mongoose. El tripwire de paridad vigila
 * que no se separen.
 */
export type RentalGuarantee =
  'anda' | 'contaduria' | 'aseguradora' | 'propietaria' | 'deposito' | 'bhu' | 'aConvenir'

/** Cómo se llama cada una en la página, y qué significa para quien nunca alquiló. */
export const RENTAL_GUARANTEE_LABELS: Record<RentalGuarantee, { label: string; hint: string }> = {
  anda: { label: 'ANDA', hint: 'Garantía de alquiler de ANDA' },
  contaduria: {
    label: 'Contaduría',
    hint: 'Contaduría General de la Nación, para funcionarios públicos',
  },
  aseguradora: { label: 'Aseguradora', hint: 'Póliza privada: Porto, Sura, Mapfre y similares' },
  propietaria: { label: 'Propietaria', hint: 'Un propietario sale de fiador' },
  deposito: { label: 'Depósito', hint: 'Meses de depósito en garantía' },
  bhu: { label: 'BHU', hint: 'Garantía del Banco Hipotecario' },
  aConvenir: { label: 'A convenir', hint: 'El aviso dice que la garantía se conversa' },
}

export const RENTAL_GUARANTEE_VALUES: readonly RentalGuarantee[] = Object.freeze(
  Object.keys(RENTAL_GUARANTEE_LABELS) as RentalGuarantee[]
)

/**
 * Los únicos que se OFRECEN como filtro y se muestran en la tarjeta.
 *
 * Se cosechan los siete, pero sólo se publican los tres con precisión medida sobre 460 avisos
 * leídos a mano, con piso de Wilson al 95 %:
 *
 *   contaduria   78/78  = 100 %   piso 95,3 %
 *   anda         57/57  = 100 %   piso 93,7 %
 *   aseguradora 191/191 = 100 %   piso 98,0 % (tras sacar la publicidad de las inmobiliarias)
 *
 * Los otros cuatro se guardan y NO se publican, cada uno por su motivo:
 *   deposito     66-83 % de precisión, piso 43,7 %. Depende de tres galpones que nadie pudo
 *                decidir sin abrir el aviso. Por debajo del listón del repo.
 *   bhu          3 de 3 leídos a mano, pero n=3 da piso 43,8 %: es una anécdota, no una medición.
 *                Y sus tres casos dicen "depósito BHU", que es UN producto partido en dos etiquetas.
 *   aConvenir    ídem, n=3.
 *   propietaria  CERO apariciones en 460 avisos: no es que mida mal, es que no se puede medir.
 *
 * Para publicar alguno hace falta medirlo sobre una muestra más grande, no cambiar este arreglo.
 */
export const RENTAL_GUARANTEE_PUBLISHED: readonly RentalGuarantee[] = Object.freeze([
  'anda',
  'contaduria',
  'aseguradora',
])

/** Official area of a property, written by the backend zone job (coordinate, name or measured alias). */
export interface RentalOfficialZone {
  zone: string
  name: string
  department: string
  evidence: 'coordinate' | 'name' | 'alias'
}

export interface RentalProperty {
  /** Distinct accounts reporting the adverts currently displayed in this group. */
  availability?: RentalAvailabilitySummary
  /** Absent until the zone job has seen the property; null = no official area could be established. */
  officialZone?: RentalOfficialZone | null
  key: string
  title: string
  propertyType: RentalPropertyType
  department: string
  neighborhood: string
  address: string
  addressKey: string
  latitude: number | null
  longitude: number | null
  /** Approximate straight-line distance to the chosen map point; null means no usable own point. */
  distanceKm?: number | null
  bedrooms: number | null
  bathrooms: number | null
  area: number | null
  /** Only a count explicitly published by a portal; absence never means no parking. */
  parkingSpaces: number | null
  /**
   * true/false = sus avisos dicen amueblado / sin muebles (y ninguno lo contrario); null = no lo
   * dicen, o se contradicen. La ausencia nunca es "sin muebles".
   */
  furnished: boolean | null
  /** Plazos que ofrece alguno de sus avisos (anual, invernal); vacío o ausente = no lo dicen. */
  terms?: RentalTerm[]
  /**
   * ¿El aviso DICE que se aceptan mascotas?
   *
   * `true` sólo cuando el portal lo publica como dato estructurado (facility 222 de InfoCasas, o el
   * filtro IS_SUITABLE_FOR_PETS de MercadoLibre). `null` = el aviso no lo dice, que es la mayoría.
   * NO existe el `false`: ningún portal publica la negativa, así que la ausencia de este dato no
   * significa que no acepten. La página tiene que mostrarlo así.
   */
  petsAllowed: true | null
  /**
   * Garantías que el aviso dice aceptar. VACÍO = el aviso no lo dice, que es casi la mitad.
   * Nunca significa "no acepta ninguna": ningún portal publica la negativa.
   */
  guarantees: RentalGuarantee[]
  priceUyu: number
  price: number
  currency: RentalCurrency
  offers: RentalOffer[]
  /** The advert that satisfies the active offer filters; other offers remain available to compare. */
  matchingOffer?: RentalOffer
  sources: RentalSource[]
  /** What "más recientes" sorts by: the portal's publication date, else the day we first saw it. */
  freshAt: string
  firstSeen: string
  lastSeen: string
  /**
   * The largest recent drop among the shown adverts (`bajo=1` filters on it). Written by the rentals
   * harvest from `marketpricelogs`; absent when no advert dropped in the window.
   */
  priceDrop?: RentalPriceDrop | null
}

/** Espejo de `classes/rentals/priceDrops.ts`: los dos lados tienen que hablar de la misma ventana. */
export const RENTAL_PRICE_DROP_DAYS = 30

export interface RentalPriceDrop {
  listingId: string
  from: number
  to: number
  currency: RentalCurrency
  /** Day of the drop (YYYY-MM-DD). */
  at: string
  /** Percentage, one decimal. */
  pct: number
}

/** Fields returned publicly; addressKey only supports internal deduplication. */
/** Con `closed`, una vivienda que ya no se ofrece (docs/app/AVISOS_VENDIDOS.md). */
export type RentalPublicProperty = MaybeClosed & Omit<RentalProperty, 'addressKey'>

/**
 * A search result. On top of the public property it carries what its card carousel needs and
 * nothing more: the first photos (`rentalGalleryPreview`) and how many distinct photos exist. The
 * full gallery is fetched from `/api/rentals/propiedad/<key>` only when someone goes past them.
 */
export interface RentalListItem extends RentalProperty, MaybeClosed {
  /** How far below comparable homes one of its adverts asks; absent without a current verdict. */
  deal?: PropertyDealMark
  galleryPreview?: RentalCardPhoto[]
  photoCount?: number
}

/** One preview photo and the advert it belongs to, so the viewer can credit it before it loads. */
export interface RentalCardPhoto {
  url: string
  listingId: string
}

export interface RentalPropertyDetailResponse {
  property: RentalPublicProperty
  usdUyu: number
}

export interface RentalSourceRun {
  key: RentalSource
  ok: boolean
  /** External consultation without an authorized automated integration. */
  access?: 'external_only'
  listings: number
  note: string
  /** Last run that read this source; the job carries it over the runs that could not. */
  lastOkAt?: string
  failingSince?: string
}

/**
 * How long a source may go without a good read before the directory says so. One missed hourly
 * pass is not news for a visitor: the hourly run never expires an advert, so the page shows the
 * source's adverts exactly as read an hour before. On 2026-09-21 a one-pass Casasweb blip (1 of
 * 130 hourly runs that week) still printed a warning for the whole hour. 90 minutes lets one pass
 * go by and warns on the second in a row.
 */
export const RENTAL_SOURCE_GRACE_MS = 90 * 60 * 1000

/**
 * Sources whose adverts are older than the grace period. Measured from the run's own time, never
 * the clock, so the server render and the hydrated page agree on whether to warn.
 */
export function staleRentalSources(
  meta: Pick<RentalMeta, 'generatedAt' | 'sources'> | null | undefined
): RentalSourceRun[] {
  if (!meta) return []
  const at = Date.parse(meta.generatedAt)
  return (meta.sources ?? []).filter(source => {
    if (source.ok || source.access === 'external_only') return false
    const lastOk = source.lastOkAt ? Date.parse(source.lastOkAt) : Number.NaN
    return !(Number.isFinite(at) && Number.isFinite(lastOk) && at - lastOk < RENTAL_SOURCE_GRACE_MS)
  })
}

export interface RentalMeta {
  key: string
  generatedAt: string
  mode: 'full' | 'fast'
  durationMs: number
  usdUyu: number
  properties: number
  offers: number
  merged: number
  sources: RentalSourceRun[]
}

export interface RentalFacetValue {
  value: string
  count: number
}

/** Global visible catalogue, independently from filters and the latest scraper run. */
export interface RentalCoverage {
  computedAt: string
  properties: number
  /** A property may appear under multiple sources, but only once under each source. */
  sources: Array<{ key: RentalSource; properties: number }>
}

export interface RentalsResponse {
  meta: RentalMeta | null
  /** Null means this count is unavailable; zero is reserved for a successful empty count. */
  coverage?: RentalCoverage | null
  items: RentalListItem[]
  total: number
  page: number
  perPage: number
  /** Median rent in pesos for the CURRENT filter — the number that answers "¿está caro?". */
  medianUyu: number
  facets: {
    departments: RentalFacetValue[]
    neighborhoods: RentalFacetValue[]
    types: RentalFacetValue[]
    sources: RentalFacetValue[]
    priceMaxUyu: number
  }
  /** Sólo en la página de lo que ya no se ofrece (server/utils/closedDirectory.ts). */
  closed?: ClosedFacets
}

export const RENTAL_SOURCE_LABEL: Record<RentalSource, string> = {
  mercadolibre: 'Mercado Libre',
  infocasas: 'InfoCasas',
  facebook: 'Facebook Marketplace',
  elpais: 'Inmuebles El País',
  casasweb: 'Casasweb',
  tiktok: 'TikTok',
  instagram: 'Instagram',
  facebookreels: 'Facebook Reels',
  alquileresuy: 'alquileres.uy',
}

export const RENTAL_TYPE_LABEL: Record<RentalPropertyType, string> = {
  apartamento: 'Apartamento',
  casa: 'Casa',
  habitacion: 'Habitación',
  local: 'Local',
  oficina: 'Oficina',
  garaje: 'Garaje',
  terreno: 'Terreno',
  otro: 'Otro',
}

export const RENTAL_SELLER_LABEL: Record<RentalSellerType, string> = {
  inmobiliaria: 'Inmobiliaria',
  particular: 'Dueño directo',
  desconocido: 'Sin dato',
}

export type RentalSort =
  | 'oportunidad'
  | 'recientes'
  | 'precio'
  | 'precio-desc'
  | 'total'
  | 'precio-m2'
  | 'metros'
  | 'baja'
  | 'distancia'

/**
 * The order the directory opens with (owner, 2026-12-23): the homes /oportunidades-inmobiliarias-
 * uruguay has a verdict on, best first, then everything else in the 'recientes' order. It filters
 * nothing. It is the only order that does not travel in the URL, so 'recientes' does.
 */
export const RENTAL_DEFAULT_SORT: RentalSort = 'oportunidad'

export const RENTAL_SORTS: ReadonlyArray<{ value: RentalSort; label: string }> = Object.freeze([
  { value: 'oportunidad', label: 'Mejor oportunidad' },
  { value: 'recientes', label: 'Más recientes' },
  { value: 'precio', label: 'Precio: menor a mayor' },
  { value: 'precio-desc', label: 'Precio: mayor a menor' },
  { value: 'total', label: 'Menor total mensual' },
  { value: 'precio-m2', label: 'Menor precio por m²' },
  { value: 'metros', label: 'Más metros' },
  { value: 'baja', label: 'Mayor baja de precio' },
  { value: 'distancia', label: 'Más cerca del punto elegido' },
])

export const RENTAL_PER_PAGE = 24
export const RENTAL_PER_PAGE_MAX = 48

/** The windows the form offers; the URL accepts any whole number of days up to the maximum. */
export const RENTAL_SINCE_DAYS = Object.freeze([1, 3, 7, 14, 30])
const RENTAL_SINCE_DAYS_MAX = 90
/**
 * What this directory's analytics may say besides the name of a filter: only options of fixed lists
 * that the query itself checks against (`utils/directoryFilterTracking.ts`). Brands, models, prices,
 * places and text travel without a value. Keyed by URL parameter.
 */
export const RENTAL_TRACKED_VALUES: Readonly<Record<string, readonly string[]>> = {
  availability: ['hide_multiple', 'hide_any'],
  type: Object.keys(RENTAL_TYPE_FILTER_TYPES),
  types: Object.keys(RENTAL_TYPE_FILTER_TYPES),
  sinTipos: Object.keys(RENTAL_TYPE_FILTER_TYPES),
  sinPortales: Object.keys(RENTAL_SOURCE_LABEL),
  residencias: ['ocultar', 'solo'],
  dias: RENTAL_SINCE_DAYS.map(String),
  source: Object.keys(RENTAL_SOURCE_LABEL),
  // The query takes 0 to 10 bedrooms and nothing else.
  bedrooms: Array.from({ length: 11 }, (_, bedrooms) => String(bedrooms)),
  currency: ['UYU', 'USD'],
  plazo: ['anual', 'invernal'],
  garantia: RENTAL_GUARANTEE_PUBLISHED,
  comodidades: RENTAL_AMENITIES,
  dice: RENTAL_ADVERT_CLAIMS,
}
/** Every order of the «Ordenar» menu. */
export const RENTAL_TRACKED_SORTS: readonly string[] = RENTAL_SORTS.map(option => option.value)

/**
 * First `freshAt` day inside a window of N days. Whole UTC days, as the job stores them: "1" keeps
 * yesterday and today, so an advert first seen late last night is still "new" this morning.
 */
export function rentalSinceCutoff(days: number, now = Date.now()): string {
  return new Date(now - days * 86_400_000).toISOString().slice(0, 10)
}

export interface RentalQuery {
  availability: RentalAvailabilityFilter
  q: string
  department: string
  neighborhood: string
  /** OR across neighborhoods. The singular field remains for old bookmarked URLs. */
  neighborhoods: string[]
  type: string
  /** OR selection. The legacy type mirrors this only when exactly one criterion is selected. */
  types: RentalTypeFilter[]
  /**
   * Las exclusiones (`sin*` en la URL). Opcionales para las consultas armadas a mano; las que salen
   * de `normalizeRentalQuery` las traen siempre. Barrio, tipo y palabra son de la PROPIEDAD; el
   * portal es del AVISO: ocultar Facebook deja la vivienda si otro portal también la publica.
   */
  excludeNeighborhoods?: string[]
  excludeTypes?: RentalTypeFilter[]
  excludeSources?: RentalSource[]
  /** Palabras que el título NO puede contener, sin distinguir acentos ni mayúsculas. */
  excludeWords?: string[]
  /** Habitaciones y residencias (ver `rentalSharedLiving.ts`): '' las muestra junto al resto. */
  sharedLiving?: RentalSharedLivingFilter
  /**
   * Sólo las publicadas en los últimos N días (`dias` en la URL), por `freshAt`: lo mismo que ordena
   * "más recientes", la fecha del portal o el día que vimos el aviso por primera vez. Opcional para
   * las consultas armadas a mano.
   */
  sinceDays?: number | null
  /** Sólo las que bajaron de precio en los últimos {@link RENTAL_PRICE_DROP_DAYS} días (`bajo=1`). */
  priceDropped?: boolean
  source: string
  bedrooms: number | null
  bedroomsExact: boolean
  bathrooms: number | null
  areaMin: number | null
  areaMax: number | null
  /** Published currency, independent from the UYU budget fields. */
  currency: RentalCurrency | ''
  priceMin: number | null
  priceMax: number | null
  /** Rent + published common expenses, in UYU, from the SAME offer. Unknown totals are excluded. */
  monthlyMax: number | null
  /** Published common expenses in UYU. Zero asks for an explicit no-expenses advert. */
  expensesMax: number | null
  /** Only properties published on more than one portal. */
  multi: boolean
  /** Sólo las que el portal publica como "se aceptan mascotas". Ver `petsAllowed`. */
  pets: boolean
  parking: boolean
  /** Sólo las que el aviso dice amuebladas (`furnished=1`). */
  furnished: boolean
  /** Sólo las que el aviso dice sin muebles (`sinMuebles=1`). Opcional para consultas armadas a mano. */
  unfurnished?: boolean
  /**
   * Plazo (`plazo`): 'invernal' = las que ofrecen contrato de invierno; 'anual' = todas menos las que
   * SÓLO ofrecen invierno (el aviso que no aclara es el alquiler común, de todo el año). Las de
   * temporada (por noche, quincena o mes de verano) no se publican: su precio no es mensual.
   */
  term?: RentalTermFilter
  /** Garantías pedidas. Una propiedad entra si acepta AL MENOS UNA de las marcadas. */
  guarantees: RentalGuarantee[]
  /** Comodidades pedidas (ver `rentalAmenities.ts`). La propiedad tiene que publicarlas TODAS. */
  amenities: RentalAmenity[]
  /** Lo que tiene que decir el texto de un mismo aviso, TODO a la vez (utils/advertFacts.ts). */
  dice?: AdvertClaim[]
  /** Sólo las que publican los gastos comunes, para poder comparar el costo real. */
  withExpenses: boolean
  /** Hide adverts whose price is probably per night (`stayPriceSuspect`). Optional for hand-built queries. */
  hideStayPrices?: boolean
  /** Own advert explicitly declares direct owner. A private seller classification is insufficient. */
  owner: boolean
  /** Stable source agency identifier, never a name-derived identity. */
  agency: string
  /**
   * Neighbourhood services: the property's official area must satisfy every selection — at most
   * `max` (the slider) or, bare, the third with the fewest problems (see rentalZoneServices.ts).
   * Optional for hand-built queries.
   */
  servicios?: RentalServiceSelection[]
  /** Ids de OSM de las sedes elegidas como punto de referencia. Vacío = sin filtro de distancia. */
  sedes: number[]
  /** Radio en km alrededor de cada sede elegida. */
  radioKm: number
  /** Presentation only: arbitrary map reference, never an implicit radius/filter. */
  refLat: number | null
  refLng: number | null
  /** Optional label of the confirmed reference point; not an additional search criterion. */
  refLabel: string
  sort: RentalSort
  page: number
  perPage: number
}

const scalar = (value: unknown): unknown => (Array.isArray(value) ? value[0] : value)
const clean = (value: unknown, max = 60): string => {
  const raw = scalar(value)
  return typeof raw === 'string' || typeof raw === 'number' ? String(raw).trim().slice(0, max) : ''
}

/** The 19 departments as the listings store them; the query maps any spelling onto these. */
export const RENTAL_DEPARTMENTS: readonly string[] = Object.freeze([
  'Artigas',
  'Canelones',
  'Cerro Largo',
  'Colonia',
  'Durazno',
  'Flores',
  'Florida',
  'Lavalleja',
  'Maldonado',
  'Montevideo',
  'Paysandú',
  'Río Negro',
  'Rivera',
  'Rocha',
  'Salto',
  'San José',
  'Soriano',
  'Tacuarembó',
  'Treinta y Tres',
])
const foldDepartment = (value: string) =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()
const DEPARTMENT_BY_FOLD = new Map(RENTAL_DEPARTMENTS.map(name => [foldDepartment(name), name]))
/**
 * `?departamento=montevideo` (the Spanish key people type by hand, lower case, no accent) must
 * mean the same as `?department=Montevideo`: an unknown spelling used to be passed to Mongo as-is,
 * match nothing in the department facet and silently list the whole country.
 */
export function canonicalRentalDepartment(value: string): string {
  return DEPARTMENT_BY_FOLD.get(foldDepartment(value)) ?? value
}

const toNumber = (value: unknown): number | null => {
  const digits = clean(value, 30)
  // Reject malformed input instead of turning "abc12", "1e3" or repeated parameters into a price.
  if (!/^-?\d+(?:\.\d+)?$/.test(digits)) return null
  const parsed = Number(digits)
  return Number.isFinite(parsed) && Math.abs(parsed) <= Number.MAX_SAFE_INTEGER ? parsed : null
}
const toInt = (value: unknown): number | null => {
  const parsed = toNumber(value)
  return parsed === null ? null : Math.trunc(parsed)
}
const enabled = (value: unknown): boolean => scalar(value) === true || clean(value) === '1'

export function normalizeRentalTermFilter(value: unknown): RentalTermFilter {
  const raw = clean(value).toLowerCase()
  return raw === 'anual' || raw === 'invernal' ? raw : ''
}

/** 'invernal' = ofrece invierno; 'anual' = todo menos el invierno solo (el que no aclara es anual). */
export function rentalOfferTermMatches(
  terms: readonly RentalTerm[] | undefined,
  filter: RentalTermFilter
): boolean {
  const list = Array.isArray(terms) ? terms : []
  if (filter === 'invernal') return list.includes('invernal')
  if (filter === 'anual') return list.includes('anual') || !list.includes('invernal')
  return true
}
const positive = (value: unknown): number | null => {
  const parsed = toNumber(value)
  return parsed !== null && parsed > 0 ? parsed : null
}

function parseNeighborhoods(input: unknown): string[] {
  const values = (Array.isArray(input) ? input : [input]).flatMap(value =>
    clean(value, 1200).split(',')
  )
  return [...new Set(values.map(value => value.trim().slice(0, 60)).filter(Boolean))].slice(0, 20)
}

const foldWord = (value: string) =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es').replace(/\s+/g, ' ').trim()

/** Barrios a excluir; uno que también está elegido para incluir no se excluye (gana lo pedido). */
function parseExcludedNeighborhoods(input: unknown, included: readonly string[]): string[] {
  const wanted = new Set(included.map(foldWord))
  return parseNeighborhoods(input).filter(name => !wanted.has(foldWord(name)))
}

function parseExcludedSources(input: unknown, included: string): RentalSource[] {
  const values = new Set(
    (Array.isArray(input) ? input : [input]).flatMap(value => clean(value, 200).split(','))
  )
  return (Object.keys(RENTAL_SOURCE_LABEL) as RentalSource[]).filter(
    source => values.has(source) && source !== included
  )
}

/** Hasta diez palabras de 2 a 40 letras, sin repetir. Una coma separa una de otra. */
export const RENTAL_EXCLUDE_WORDS_MAX = 10
function parseExcludedWords(input: unknown): string[] {
  const words: string[] = []
  const seen = new Set<string>()
  const values = (Array.isArray(input) ? input : [input]).flatMap(value =>
    clean(value, 600).split(',')
  )
  for (const raw of values) {
    const word = raw.replace(/\s+/g, ' ').trim().slice(0, 40)
    const key = foldWord(word)
    if (key.length < 2 || seen.has(key)) continue
    seen.add(key)
    words.push(word)
    if (words.length >= RENTAL_EXCLUDE_WORDS_MAX) break
  }
  return words
}

// Mongo no pliega acentos dentro de una expresión regular (la collation no aplica a `$regex`), así
// que "habitacion" tiene que encontrar "Habitación" por clases explícitas.
const ACCENT_CLASSES: Readonly<Record<string, string>> = {
  a: '[aáàâä]',
  e: '[eéèêë]',
  i: '[iíìîï]',
  o: '[oóòôö]',
  u: '[uúùûü]',
  n: '[nñ]',
  c: '[cç]',
}
// Una palabra EMPIEZA en un borde: "residencia" saca también "residencias" y "residencial", pero
// "sol" no saca "Girasol". `\b` no sirve: sin Unicode no ve el borde antes de una "Ú" inicial.
const WORD_START = '(?:^|[^a-z0-9áàâäéèêëíìîïóòôöúùûüñç])'

/** La expresión que encuentra cualquiera de las palabras, para `$regex`/`RegExp` con 'i'. */
export function rentalExcludedWordsPattern(words: readonly string[]): string | null {
  const alternatives = words
    .map(foldWord)
    .filter(word => word.length >= 2)
    .map(word =>
      [...word]
        .map(char => ACCENT_CLASSES[char] ?? char.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&'))
        .join('')
        .replace(/ /g, '\\s+')
    )
  return alternatives.length ? `${WORD_START}(?:${alternatives.join('|')})` : null
}

/**
 * The single reading of the query string. Used by the API route AND by the page, so a filter can
 * never mean one thing in the URL and another in the request.
 */
export function normalizeRentalQuery(input: Record<string, unknown> = {}): RentalQuery {
  const sortRaw = clean(input.sort, 12) as RentalSort
  const reference = parseRentalReferencePoint(input)
  const sort =
    RENTAL_SORTS.some(option => option.value === sortRaw) && (sortRaw !== 'distancia' || reference)
      ? sortRaw
      : RENTAL_DEFAULT_SORT
  const page = Math.min(10_000, Math.max(1, toInt(input.page) ?? 1))
  const perPage = Math.min(
    RENTAL_PER_PAGE_MAX,
    Math.max(6, toInt(input.perPage) ?? RENTAL_PER_PAGE)
  )
  const bedrooms = toInt(input.bedrooms)
  const bathrooms = toInt(input.bathrooms)
  const [priceMin, priceMax] = orderedRange(positive(input.priceMin), positive(input.priceMax))
  const [areaMin, areaMax] = orderedRange(positive(input.areaMin), positive(input.areaMax))
  const neighborhoods = parseNeighborhoods(input.neighborhoods ?? input.neighborhood)
  const currency = clean(input.currency).toUpperCase()
  const expensesMax = toNumber(input.expensesMax)
  const types = normalizeRentalTypes(input.types ?? input.type)
  const source = clean(input.source, 30)
  const sinceRaw = clean(input.dias ?? input.sinceDays, 3)
  const sinceDays = /^\d+$/.test(sinceRaw) ? Number(sinceRaw) : null

  return {
    availability: normalizeRentalAvailabilityFilter(input.availability),
    q: clean(input.q, 80),
    department: canonicalRentalDepartment(clean(input.department) || clean(input.departamento)),
    neighborhood: neighborhoods.length === 1 ? neighborhoods[0]! : '',
    neighborhoods,
    type: types.length === 1 ? types[0]! : '',
    types,
    excludeNeighborhoods: parseExcludedNeighborhoods(
      input.sinBarrios ?? input.excludeNeighborhoods,
      neighborhoods
    ),
    excludeTypes: normalizeRentalTypes(input.sinTipos ?? input.excludeTypes),
    excludeSources: parseExcludedSources(
      input.sinPortales ?? input.excludeSources,
      Object.hasOwn(RENTAL_SOURCE_LABEL, source) ? source : ''
    ),
    excludeWords: parseExcludedWords(input.sinPalabras ?? input.excludeWords),
    sharedLiving: normalizeRentalSharedLivingFilter(input.residencias ?? input.sharedLiving),
    sinceDays:
      sinceDays !== null && sinceDays >= 1 && sinceDays <= RENTAL_SINCE_DAYS_MAX ? sinceDays : null,
    priceDropped: enabled(input.bajo ?? input.priceDropped),
    source: Object.hasOwn(RENTAL_SOURCE_LABEL, source) ? source : '',
    bedrooms: bedrooms !== null && bedrooms >= 0 && bedrooms <= 10 ? bedrooms : null,
    bedroomsExact: enabled(input.bedroomsExact),
    bathrooms: bathrooms !== null && bathrooms >= 1 && bathrooms <= 20 ? bathrooms : null,
    areaMin,
    areaMax,
    currency: currency === 'UYU' || currency === 'USD' ? currency : '',
    priceMin,
    priceMax,
    monthlyMax: positive(input.monthlyMax),
    expensesMax: expensesMax !== null && expensesMax >= 0 ? expensesMax : null,
    multi: enabled(input.multi),
    pets: enabled(input.pets),
    parking: enabled(input.parking),
    // Pedir las dos cosas es no pedir ninguna.
    furnished: enabled(input.furnished) && !enabled(input.sinMuebles ?? input.unfurnished),
    unfurnished: enabled(input.sinMuebles ?? input.unfurnished) && !enabled(input.furnished),
    term: normalizeRentalTermFilter(input.plazo ?? input.term),
    guarantees: parseGuarantees(input.garantia ?? input.guarantees),
    amenities: normalizeRentalAmenities(input.comodidades ?? input.amenities),
    dice: advertClaimsOf(input.dice, RENTAL_ADVERT_CLAIMS),
    withExpenses: enabled(input.gc ?? input.withExpenses),
    hideStayPrices: enabled(input.sinNoche ?? input.hideStayPrices),
    owner: enabled(input.dueno ?? input.owner),
    agency: agencyKey(scalar(input.agency)),
    servicios: parseRentalServiceSelections(input.servicios),
    sedes: parseSedes(input.sedes),
    radioKm: parseRadio(input.radio ?? input.radioKm),
    refLat: reference?.lat ?? null,
    refLng: reference?.lng ?? null,
    refLabel: reference ? normalizeRentalReferenceLabel(input.refLabel) : '',
    sort,
    page,
    perPage,
  }
}

export interface RentalQueryParamsOptions {
  /**
   * The reference point (`refLat`/`refLng`/`refLabel`), which can be the renter's own address.
   * - `true` (default): coordinates and label. The directory page builds its navigations this way
   *   and its navigate() moves them into the history entry's state (useRentalReference) before
   *   anything reaches the address bar.
   * - `'point'`: the coordinates alone, for the site's own API and its cache key: the server
   *   measures and sorts by distance and never reads the label, which is display text.
   * - `false`: nothing, for anything that becomes the address bar or a link: the page URL is read
   *   by GA4, the Google tag and every AdSense ad request.
   */
  includeReference?: boolean | 'point'
}

/** Only the parameters that differ from the default, so the URL stays readable and cacheable. */
export function rentalQueryToParams(
  query: RentalQuery,
  { includeReference = true }: RentalQueryParamsOptions = {}
): Record<string, string> {
  const params: Record<string, string> = {}
  if (query.availability && query.availability !== 'all') params.availability = query.availability
  if (query.q) params.q = query.q
  if (query.department) params.department = query.department
  if (query.neighborhoods.length > 1) params.neighborhoods = query.neighborhoods.join(',')
  else if (query.neighborhoods.length === 1) params.neighborhood = query.neighborhoods[0]!
  else if (query.neighborhood) params.neighborhood = query.neighborhood
  const types = normalizeRentalTypes(query.types ?? query.type)
  if (types.length === 1) params.type = types[0]!
  else if (types.length > 1) params.types = types.join(',')
  if (query.excludeNeighborhoods?.length) params.sinBarrios = query.excludeNeighborhoods.join(',')
  const excludedTypes = normalizeRentalTypes(query.excludeTypes ?? [])
  if (excludedTypes.length) params.sinTipos = excludedTypes.join(',')
  if (query.excludeSources?.length) params.sinPortales = query.excludeSources.join(',')
  if (query.excludeWords?.length) params.sinPalabras = query.excludeWords.join(',')
  if (query.sharedLiving) params.residencias = query.sharedLiving
  if (query.sinceDays) params.dias = String(query.sinceDays)
  if (query.priceDropped) params.bajo = '1'
  if (query.source) params.source = query.source
  if (query.bedrooms !== null) params.bedrooms = String(query.bedrooms)
  if (query.bedroomsExact) params.bedroomsExact = '1'
  if (query.bathrooms !== null) params.bathrooms = String(query.bathrooms)
  if (query.areaMin !== null) params.areaMin = String(query.areaMin)
  if (query.areaMax !== null) params.areaMax = String(query.areaMax)
  if (query.currency) params.currency = query.currency
  if (query.priceMin !== null) params.priceMin = String(query.priceMin)
  if (query.priceMax !== null) params.priceMax = String(query.priceMax)
  if (query.monthlyMax !== null) params.monthlyMax = String(query.monthlyMax)
  if (query.expensesMax !== null) params.expensesMax = String(query.expensesMax)
  if (query.multi) params.multi = '1'
  if (query.pets) params.pets = '1'
  if (query.parking) params.parking = '1'
  if (query.furnished) params.furnished = '1'
  if (query.unfurnished) params.sinMuebles = '1'
  if (query.term) params.plazo = query.term
  if (query.guarantees.length) params.garantia = query.guarantees.join(',')
  if (query.amenities.length) params.comodidades = query.amenities.join(',')
  if (query.dice?.length) params.dice = query.dice.join(',')
  if (query.withExpenses) params.gc = '1'
  if (query.hideStayPrices) params.sinNoche = '1'
  if (query.owner) params.dueno = '1'
  if (query.agency) params.agency = query.agency
  if (query.servicios?.length) params.servicios = formatRentalServiceSelections(query.servicios)
  if (query.sedes.length) params.sedes = query.sedes.join(',')
  if (query.radioKm !== RADIO_KM_DEFAULT) params.radio = String(query.radioKm)
  // `sort=distancia` stays either way: without a point it reads as the default order, so a shared link
  // simply loses the distance order instead of carrying somebody's address.
  const reference = includeReference ? parseRentalReferencePoint(query) : null
  if (reference) {
    params.refLat = String(reference.lat)
    params.refLng = String(reference.lng)
    const label = includeReference === true ? normalizeRentalReferenceLabel(query.refLabel) : ''
    if (label) params.refLabel = label
  }
  if (query.sort !== RENTAL_DEFAULT_SORT) params.sort = query.sort
  if (query.page > 1) params.page = String(query.page)
  if (query.perPage !== RENTAL_PER_PAGE) params.perPage = String(query.perPage)
  return params
}

/** "hoy", "ayer", "hace 5 días" — from an ISO date, without pulling in a date library. */
export function rentalAgeLabel(iso: string | null | undefined, today = new Date()): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return ''
  const days = Math.round(
    (Date.parse(`${today.toISOString().slice(0, 10)}T00:00:00Z`) -
      Date.parse(`${iso.slice(0, 10)}T00:00:00Z`)) /
      86_400_000
  )
  if (days <= 0) return 'hoy'
  if (days === 1) return 'ayer'
  if (days < 30) return `hace ${days} días`
  const months = Math.round(days / 30)
  return months <= 1 ? 'hace un mes' : `hace ${months} meses`
}

/**
 * The advertiser line of a card and of the map detail: "Inmobiliaria · Grupo Avanza", "Anunciante:
 * Alicia Camoirano", "Anunciante sin identificar". When the portal does not give the TYPE, the line
 * must still say it is about the advertiser: a bare "Sin informar" printed on ~41.000 cards read as
 * nothing in particular. Generic names ("Mercado Libre", "particular") are not names.
 */
export function rentalAdvertiserLine(
  offer:
    | (Pick<RentalOffer, 'sellerType' | 'sellerName'> & Partial<Pick<RentalOffer, 'ownerDirect'>>)
    | null
    | undefined,
  t: (key: string, values?: Record<string, unknown>) => string
): string {
  const name =
    offer?.sellerName && !/^(?:particular|mercado libre)$/i.test(offer.sellerName)
      ? offer.sellerName
      : ''
  const type = offer?.ownerDirect?.declared
    ? 'owner'
    : offer?.sellerType === 'particular'
      ? 'individual'
      : offer?.sellerType === 'inmobiliaria'
        ? 'agency'
        : null
  if (type) return name ? `${t(type)} · ${name}` : t(type)
  return name ? t('advertiserNamed', { name }) : t('advertiserUnknown')
}

/** The rent as the advert states it, plus the other currency in brackets. */

/**
 * El costo mensual real de un aviso: alquiler + gastos comunes, en pesos.
 *
 * POR QUE IMPORTA: sobre 16.300 propiedades, las que publican gastos comunes tienen una mediana de
 * $4.650, que es el 15 % del alquiler. Un apartamento de $30.000 cuesta $34.650, y el directorio
 * mostraba sólo los $30.000.
 *
 * SE CALCULA POR AVISO, NO POR PROPIEDAD, y eso no es un detalle. De las 971 propiedades donde dos
 * portales declaran gastos comunes, 438 (45 %) discrepan en más de un 15 %. Mezclar el alquiler más
 * barato con los gastos comunes de OTRO aviso daría un total que ningún aviso ofrece. Se suma lo
 * que dice un mismo aviso o no se suma nada.
 *
 * Devuelve `null` cuando el aviso no publica los gastos: el 71 % no lo hace, y estimarlos con la
 * mediana seria inventar el numero mas caro de la busqueda.
 */
export function totalMonthlyUyu(
  offer: Pick<RentalOffer, 'priceUyu' | 'commonExpenses' | 'commonExpensesCurrency'>,
  usdUyu: number
): number | null {
  const expenses = rentalCommonExpensesUyu(offer, usdUyu)
  if (expenses === null || !Number.isFinite(offer.priceUyu) || !(offer.priceUyu > 0)) return null
  const total = offer.priceUyu + expenses
  return Number.isFinite(total) ? Math.round(total) : null
}

/** Zero is meaningful only when explicitly published; unknown amount/currency stays unknown. */
export function rentalCommonExpensesUyu(
  offer: Pick<RentalOffer, 'commonExpenses' | 'commonExpensesCurrency'>,
  usdUyu: number
): number | null {
  const expenses = offer.commonExpenses
  if (typeof expenses !== 'number' || !Number.isFinite(expenses) || expenses < 0) return null
  if (expenses === 0) return 0
  if (offer.commonExpensesCurrency === 'UYU') return expenses
  if (offer.commonExpensesCurrency === 'USD' && Number.isFinite(usdUyu) && usdUyu > 0) {
    const converted = expenses * usdUyu
    return Number.isFinite(converted) ? converted : null
  }
  return null
}

/** All offer-specific filters must be satisfied by one advert, never by mixing two portals. */
export function rentalOfferMatchesQuery(
  offer: RentalOffer,
  query: RentalQuery,
  usdUyu: number
): boolean {
  if (query.source && offer.source !== query.source) return false
  if (query.excludeSources?.includes(offer.source)) return false
  if (query.hideStayPrices && offer.stayPriceSuspect === true) return false
  if (query.currency && offer.currency !== query.currency) return false
  if (!advertiserMatches(offer, query)) return false
  if (query.pets && offer.petsAllowed !== true) return false
  if (query.furnished && offer.furnished !== true) return false
  if (query.unfurnished && offer.furnished !== false) return false
  if (query.term && !rentalOfferTermMatches(offer.terms, query.term)) return false
  if (query.dice?.some(claim => !offer.advert?.says.includes(claim))) return false
  if (
    query.parking &&
    (typeof offer.parkingSpaces !== 'number' ||
      !Number.isFinite(offer.parkingSpaces) ||
      offer.parkingSpaces < 1)
  )
    return false
  if (
    query.guarantees.length &&
    (!Array.isArray(offer.guarantees) ||
      !query.guarantees.some(guarantee => offer.guarantees!.includes(guarantee)))
  )
    return false
  if (query.priceMin !== null && offer.priceUyu < query.priceMin) return false
  if (query.priceMax !== null && offer.priceUyu > query.priceMax) return false
  if (
    query.withExpenses &&
    (typeof offer.commonExpenses !== 'number' ||
      !Number.isFinite(offer.commonExpenses) ||
      offer.commonExpenses < 0)
  )
    return false
  if (query.expensesMax !== null) {
    const expenses = rentalCommonExpensesUyu(offer, usdUyu)
    if (expenses === null || expenses > query.expensesMax) return false
  }
  if (query.monthlyMax !== null) {
    const total = totalMonthlyUyu(offer, usdUyu)
    if (total === null || total > query.monthlyMax) return false
  }
  return Number.isFinite(offer.priceUyu) && offer.priceUyu > 0
}

/** Cheapest matching advert for the chosen basis; unknown monthly totals follow all known ones. */
export function rentalMatchingOffer(
  offers: RentalOffer[],
  query: RentalQuery,
  usdUyu: number
): RentalOffer | undefined {
  return offers
    .filter(offer => rentalOfferMatchesQuery(offer, query, usdUyu))
    .sort((a, b) => {
      if (query.sort === 'total') {
        const first = totalMonthlyUyu(a, usdUyu)
        const second = totalMonthlyUyu(b, usdUyu)
        if (first === null && second !== null) return 1
        if (first !== null && second === null) return -1
        if (first !== null && second !== null && first !== second) return first - second
      }
      return a.priceUyu - b.priceUyu
    })[0]
}

export function rentalPriceLabel(price: number, currency: RentalCurrency, usdUyu: number): string {
  const pesos = new Intl.NumberFormat('es-UY', { maximumFractionDigits: 0 })
  if (currency === 'USD') {
    const converted = usdUyu > 0 ? ` ($ ${pesos.format(Math.round(price * usdUyu))})` : ''
    return `US$ ${pesos.format(Math.round(price))}${converted}`
  }
  const converted = usdUyu > 0 ? ` (US$ ${pesos.format(Math.round(price / usdUyu))})` : ''
  return `$ ${pesos.format(Math.round(price))}${converted}`
}

/** "2 dorm · 1 baño · 60 m²", skipping whatever the portal never said. */
export function rentalSpecsLabel(
  property: Pick<RentalProperty, 'bedrooms' | 'bathrooms' | 'area'>
): string {
  const parts: string[] = []
  if (property.bedrooms !== null) {
    parts.push(property.bedrooms === 0 ? 'monoambiente' : `${property.bedrooms} dorm`)
  }
  if (property.bathrooms !== null)
    parts.push(`${property.bathrooms} baño${property.bathrooms === 1 ? '' : 's'}`)
  if (property.area !== null) parts.push(`${property.area} m²`)
  return parts.join(' · ')
}

/**
 * Un punto del mapa: lo mínimo para dibujar un marcador. Dormitorios, metros, la cantidad de
 * avisos y el enlace los trae la ficha que la página pide al elegir el punto
 * (`/api/rentals/propiedad/<key>`); en cada punto eran casi la mitad de los bytes del mapa.
 */
export interface RentalMapPoint {
  /** Reports on the point's advert, added when serving (never memoised); absent without any. */
  availability?: RentalAvailabilitySummary
  key: string
  lat: number
  lng: number
  /** Approximate straight-line distance; absent without a reference, null without own evidence. */
  distanceKm?: number | null
  /** Precio en la moneda del aviso que eligió el filtro (el mismo que muestra la tarjeta). */
  price: number
  currency: RentalCurrency
  neighborhood: string
}

export interface RentalMapResponse {
  points: RentalMapPoint[]
  /** Propiedades que cumplen el filtro, tengan o no coordenada. */
  total: number
  /** De ésas, cuántas tienen una coordenada utilizable. */
  located: number
  /** Cuántas se mandaron: `located` recortado al tope. */
  shown: number
  /** El tope que se aplicó, para que la página pueda decirlo sin adivinarlo. */
  limit: number
}

/**
 * El filtro de Mongo que corresponde a una consulta del directorio.
 *
 * Vive acá y no dentro del endpoint porque lo usan DOS rutas —la lista y el mapa— y si cada una
 * armara el suyo, un filtro aplicado en una y no en la otra daría un mapa que muestra propiedades
 * que la lista no lista. Es la misma clase de contradicción que el sitio ya tuvo entre la meta
 * description y el FAQ de la home.
 *
 * Devuelve DOS filtros porque las facetas los necesitan distintos: `nonLocation` lleva todo menos
 * departamento y barrio (contar el facet de departamento con el departamento ya aplicado dejaría
 * "1" al lado de todos los demás), y `filter` es el completo.
 */

function parseGuarantees(input: unknown): RentalGuarantee[] {
  const wanted = new Set(
    (Array.isArray(input) ? input.map(value => clean(value)).join(',') : clean(input, 160))
      .split(',')
      .map(part => part.trim())
  )
  // Sólo los publicados: un filtro por un tipo que no se muestra devolvería resultados que nadie
  // puede ver de dónde salen.
  return RENTAL_GUARANTEE_PUBLISHED.filter(value => wanted.has(value))
}

/** Cuántas sedes se pueden cruzar a la vez. Cada una suma un `$expr` a la consulta. */
const MAX_SEDES = 6

/** Radio por defecto y banda. Menos de 300 m no dice nada; más de 10 km ya no es "cerca". */
export const RADIO_KM_DEFAULT = 1.5
const RADIO_KM_MIN = 0.3
const RADIO_KM_MAX = 10

function parseSedes(input: unknown): number[] {
  const raw = (
    Array.isArray(input) ? input.map(value => clean(value)).join(',') : clean(input, 160)
  )
    .split(',')
    .map(part => Number(part.trim()))
    .filter(id => Number.isSafeInteger(id) && id > 0)
  return [...new Set(raw)].slice(0, MAX_SEDES)
}

function parseRadio(input: unknown): number {
  const km = toNumber(input)
  if (km === null) return RADIO_KM_DEFAULT
  return Math.min(RADIO_KM_MAX, Math.max(RADIO_KM_MIN, Math.round(km * 10) / 10))
}

/**
 * "¿Está este documento a menos de `km` de este punto?", como expresión de agregación.
 *
 * Se calcula en Mongo con la fórmula del semiverseno sobre los `latitude`/`longitude` que ya
 * existen. NO se usa `$geoWithin`/`$centerSphere`: esos necesitan UN campo con el par de
 * coordenadas y acá son dos escalares sueltos — y no fallan, devuelven cero documentos en silencio.
 * Tampoco una caja de lat/lng sola: es un cuadrado, y medido contra estas sedes se pasa del radio
 * declarado entre 5,9 % y 23,4 % de las filas. Publicar "a 2 km" y entregar cosas a 2,8 km sería
 * inventar una cifra.
 */
function withinKm(lat: number, lng: number, km: number): Record<string, unknown> {
  const rad = (deg: number) => (deg * Math.PI) / 180
  return {
    $lte: [
      {
        $multiply: [
          6371,
          {
            $acos: {
              $min: [
                1,
                {
                  $add: [
                    {
                      $multiply: [Math.sin(rad(lat)), { $sin: { $degreesToRadians: '$latitude' } }],
                    },
                    {
                      $multiply: [
                        Math.cos(rad(lat)),
                        { $cos: { $degreesToRadians: '$latitude' } },
                        { $cos: { $subtract: [{ $degreesToRadians: '$longitude' }, rad(lng)] } },
                      ],
                    },
                  ],
                },
              ],
            },
          },
        ],
      },
      km,
    ],
  }
}

/** Las sedes elegidas, resueltas por su id de OSM. Un id que no existe se ignora. */
function sedesPorId(ids: readonly number[]): MutualistaSede[] {
  if (!ids.length) return []
  const wanted = new Set(ids)
  return MUTUALISTA_SEDES.filter(sede => wanted.has(sede.osmId))
}

export function buildRentalFilter(
  query: RentalQuery,
  staleDays: number,
  usdUyu = 0,
  /**
   * Official areas allowed by `query.servicios`, resolved by the caller from the zone snapshot.
   * `undefined`: this caller does not apply the service filter (detail, alerts, landing pages).
   * `null`: the snapshot cannot evaluate it, so nothing matches rather than the filter vanishing.
   */
  serviceZones?: readonly string[] | null
): {
  filter: Record<string, unknown>
  nonLocation: Record<string, unknown>
  withoutNeighborhood: Record<string, unknown>
} {
  const cutoff = new Date(Date.now() - staleDays * 86_400_000).toISOString().slice(0, 10)
  const nonLocation: Record<string, unknown> = { lastSeen: { $gte: cutoff } }

  const storedTypes = (filters: readonly string[]) => [
    ...new Set(
      filters.flatMap(type => (isRentalTypeFilter(type) ? RENTAL_TYPE_FILTER_TYPES[type] : []))
    ),
  ]
  const typeFilters = query.types ?? (query.type ? [query.type] : [])
  // "Viviendas" sin "Habitación" son apartamentos y casas: la exclusión se resta del grupo elegido.
  const excludedTypes = new Set(storedTypes(query.excludeTypes ?? []))
  if (typeFilters.length) {
    const types = storedTypes(typeFilters).filter(type => !excludedTypes.has(type))
    nonLocation.propertyType = types.length === 1 ? types[0] : { $in: types }
  } else if (excludedTypes.size) {
    nonLocation.propertyType = { $nin: [...excludedTypes] }
  }
  if (query.source) nonLocation.sources = query.source
  // Indexed (`freshAt` + `key`). The public pipeline matches it again after recomputing `freshAt`
  // from the adverts it keeps, so hiding a portal cannot leave a home "new" only through that portal.
  if (query.sinceDays) nonLocation.freshAt = { $gte: rentalSinceCutoff(query.sinceDays) }
  // By the drop's own date: a property the last hourly run did not touch stops counting once its
  // drop leaves the window, without waiting for the daily run to unset it.
  if (query.priceDropped)
    nonLocation['priceDrop.at'] = { $gte: rentalSinceCutoff(RENTAL_PRICE_DROP_DAYS) }
  if (query.bedrooms !== null)
    nonLocation.bedrooms =
      query.bedrooms === 0 || query.bedroomsExact ? query.bedrooms : { $gte: query.bedrooms }
  if (query.bathrooms !== null) nonLocation.bathrooms = { $gte: query.bathrooms }
  if (query.areaMin !== null || query.areaMax !== null) {
    nonLocation.area = {
      $type: 'number',
      ...(query.areaMin !== null ? { $gte: query.areaMin } : {}),
      ...(query.areaMax !== null ? { $lte: query.areaMax } : {}),
    }
  }
  if (query.multi) nonLocation['sources.1'] = { $exists: true }
  if (query.servicios?.length && serviceZones !== undefined)
    nonLocation['officialZone.zone'] = { $in: [...(serviceZones ?? [])] }
  // `true` o nada: ningún portal publica la negativa, así que no existe el filtro "no acepta".
  if (query.pets) nonLocation.petsAllowed = true
  if (query.parking) nonLocation.parkingSpaces = { $gte: 1 }
  if (query.furnished) nonLocation.furnished = true
  if (query.unfurnished) nonLocation.furnished = false
  // AL MENOS UNA de las marcadas: quien tiene ANDA y también puede pagar una póliza quiere ver las
  // dos. Pedir que las acepte todas dejaría casi nada y no es lo que nadie busca.
  if (query.guarantees.length) nonLocation.guarantees = { $in: query.guarantees }
  const offer: Record<string, unknown> = {}
  if (query.source) offer.source = query.source
  else if (query.excludeSources?.length) offer.source = { $nin: [...query.excludeSources] }
  if (query.hideStayPrices) offer.stayPriceSuspect = { $ne: true }
  if (query.dice?.length) offer['advert.says'] = { $all: [...query.dice] }
  if (query.currency) offer.currency = query.currency
  if (query.owner) offer['ownerDirect.declared'] = true
  if (query.agency) offer['agency.key'] = query.agency
  // Commercial conditions belong to the same advert as the price, source and advertiser.
  // Group-level unions remain useful prefilters but cannot establish an offer's own terms.
  if (query.pets) offer.petsAllowed = true
  if (query.furnished) offer.furnished = true
  if (query.unfurnished) offer.furnished = false
  if (query.term === 'invernal') offer.terms = 'invernal'
  // Todo menos el invierno solo: lo que dice "anual", y lo que no aclara.
  if (query.term === 'anual') offer.$or = [{ terms: 'anual' }, { terms: { $ne: 'invernal' } }]
  if (query.parking) offer.parkingSpaces = { $type: 'number', $gte: 1, $lte: Number.MAX_VALUE }
  if (query.guarantees.length) offer.guarantees = { $type: 'array', $in: query.guarantees }
  if (query.withExpenses || query.expensesMax !== null || query.monthlyMax !== null)
    offer.commonExpenses = { $type: 'number', $gte: 0 }
  if (query.priceMin !== null || query.priceMax !== null) {
    offer.priceUyu = {
      $type: 'number',
      ...(query.priceMin !== null ? { $gte: query.priceMin } : {}),
      ...(query.priceMax !== null ? { $lte: query.priceMax } : {}),
    }
  }
  if (Object.keys(offer).length) nonLocation.offers = { $elemMatch: offer }
  // `offers` is rewritten by `rentalPublicStages`, so the $elemMatch above never reaches its first
  // $match and an agency page scanned the whole collection. The raw-array condition is necessary
  // (public offers are a subset of the stored ones), survives the prefilter and uses its index.
  if (query.agency) nonLocation['offers.agency.key'] = query.agency
  // Cheap index prefilter. A minimum must stay on the offer: another portal may advertise less.
  if (query.priceMax !== null) {
    nonLocation.priceUyu = {
      $lte: query.priceMax,
    }
  }
  if (query.monthlyMax !== null || query.expensesMax !== null || query.owner || query.agency) {
    nonLocation.$expr = rentalBudgetExpression(query, usdUyu, staleDays)
  }
  if (query.q) {
    // Every word in the fields a person actually types into: the street, the headline and the
    // neighbourhood. Escaped, because a stray "(" from a paste must not 500.
    nonLocation.$and = textWords(query.q).map(word => {
      const pattern = new RegExp(textPattern(word), 'i')
      return { $or: [{ title: pattern }, { address: pattern }, { neighborhood: pattern }] }
    })
  }

  // ── Comodidades ── (ver `rentalAmenities.ts`). En `$and`, igual que el buscador de texto de
  // arriba y la cercanía de abajo.
  if (query.amenities.length) {
    const previos = Array.isArray(nonLocation.$and) ? (nonLocation.$and as unknown[]) : []
    nonLocation.$and = [...previos, ...rentalAmenityConditions(query.amenities)]
  }

  // ── Habitaciones y residencias, y palabras excluidas ── También en `$and`: leen sólo campos
  // guardados de la propiedad (tipo, título, precio), así que valen igual en el prefiltro indexado
  // que después de recalcular las ofertas vigentes.
  const sharedLiving = rentalSharedLivingCondition(query.sharedLiving ?? '')
  const excludedWords = rentalExcludedWordsPattern(query.excludeWords ?? [])
  if (sharedLiving || excludedWords) {
    const previos = Array.isArray(nonLocation.$and) ? (nonLocation.$and as unknown[]) : []
    nonLocation.$and = [
      ...previos,
      ...(sharedLiving ? [sharedLiving] : []),
      // `$not` con una RegExp y no con `$regex`: es la forma que Mongo acepta en toda versión.
      ...(excludedWords ? [{ title: { $not: new RegExp(excludedWords, 'i') } }] : []),
    ]
  }

  // ── Cerca de una sede ──
  //
  // LA GUARDA DE COORDENADA NO ES OPCIONAL. `$degreesToRadians` de un campo ausente da `null`, todo
  // el semiverseno colapsa a `null`, y `{$lte: [null, 2]}` es TRUE por el orden BSON: sin esto,
  // TODA fila sin coordenada pasa cualquier radio. Medido sobre la colección real el 2026-09-04,
  // pidiendo 2 km del hospital de Médica Uruguaya con 2+ dormitorios: 2.878 filas sin la guarda
  // contra 544 con ella. Las 2.334 fantasma incluían propiedades en Maldonado, Canelones y
  // Paysandú, que la página habría mostrado bajo el rótulo "a menos de 2 km".
  const puntos = sedesPorId(query.sedes)
  if (puntos.length) {
    nonLocation.latitude = { $type: 'number' }
    nonLocation.longitude = { $type: 'number' }
    const cerca = puntos.map(sede => ({ $expr: withinKm(sede.lat, sede.lng, query.radioKm) }))
    // Va en `$and`, detrás de lo que ya pusieron el buscador de texto y los otros filtros.
    const previos = Array.isArray(nonLocation.$and) ? (nonLocation.$and as unknown[]) : []
    nonLocation.$and = [...previos, cerca.length === 1 ? cerca[0] : { $or: cerca }]
  }

  const filter: Record<string, unknown> = { ...nonLocation }
  if (query.department) filter.department = query.department
  // The neighbourhood facet ignores exclusions too, so an excluded barrio can still be chosen back.
  const withoutNeighborhood = { ...filter }
  const excludedNeighborhoods = query.excludeNeighborhoods ?? []
  if (excludedNeighborhoods.length) {
    const included = query.neighborhoods.length
      ? query.neighborhoods
      : query.neighborhood
        ? [query.neighborhood]
        : []
    filter.neighborhood = {
      ...(included.length ? { $in: included } : {}),
      $nin: excludedNeighborhoods,
    }
  } else if (query.neighborhoods.length) filter.neighborhood = { $in: query.neighborhoods }
  else if (query.neighborhood) filter.neighborhood = query.neighborhood

  return { filter, nonLocation, withoutNeighborhood }
}

/** Own expenses in UYU, with the same unknown/zero/currency semantics as the JavaScript helper. */
function rentalExpensesUyuExpression(offer: string, usdUyu: number): Record<string, unknown> {
  const rate = Number.isFinite(usdUyu) && usdUyu > 0 ? usdUyu : null
  const expense = `${offer}.commonExpenses`
  const expenseCurrency = `${offer}.commonExpensesCurrency`
  // The $cond protects arithmetic even on malformed historical Mixed documents. Mongo $and does
  // not promise short-circuit evaluation, so a sibling type guard alone cannot prevent a 500.
  const expensesUyu = {
    $cond: [
      {
        $and: [
          { $isNumber: expense },
          { $gte: [expense, 0] },
          { $lte: [expense, Number.MAX_VALUE] },
        ],
      },
      {
        $switch: {
          branches: [
            { case: { $eq: [expense, 0] }, then: 0 },
            { case: { $eq: [expenseCurrency, 'UYU'] }, then: expense },
            {
              case: { $eq: [expenseCurrency, 'USD'] },
              then: rate === null ? null : { $multiply: [expense, rate] },
            },
          ],
          default: null,
        },
      },
      null,
    ],
  }
  return {
    $let: {
      vars: { converted: expensesUyu },
      in: {
        $cond: [
          { $and: [{ $ne: ['$$converted', null] }, { $lte: ['$$converted', Number.MAX_VALUE] }] },
          '$$converted',
          null,
        ],
      },
    },
  }
}

function rentalMonthlyUyuExpression(offer: string, usdUyu: number): Record<string, unknown> {
  return {
    $let: {
      vars: {
        expenses: rentalExpensesUyuExpression(offer, usdUyu),
        rent: {
          $convert: { input: `${offer}.priceUyu`, to: 'double', onError: null, onNull: null },
        },
      },
      in: {
        $let: {
          vars: { total: { $add: ['$$rent', '$$expenses'] } },
          in: {
            $cond: [
              {
                $and: [
                  { $isNumber: `${offer}.priceUyu` },
                  { $gt: ['$$rent', 0] },
                  { $ne: ['$$expenses', null] },
                  { $lte: ['$$total', Number.MAX_VALUE] },
                ],
              },
              { $floor: { $add: ['$$total', 0.5] } },
              null,
            ],
          },
        },
      },
    },
  }
}

/**
 * Mongo equivalent of rentalOfferMatchesQuery; arithmetic never coerces unknown to 0. A reader of
 * older adverts (`staleDays`, the closed ones) also accepts advertiser evidence of that age: nobody
 * reads again who published an advert that is gone.
 */
function rentalOfferExpression(
  query: RentalQuery,
  usdUyu: number,
  staleDays: number
): Record<string, unknown> {
  const expense = '$$offer.commonExpenses'
  const conditions: unknown[] = [
    { $isNumber: '$$offer.priceUyu' },
    { $gt: ['$$offer.priceUyu', 0] },
    { $lte: ['$$offer.priceUyu', Number.MAX_VALUE] },
  ]
  if (query.monthlyMax !== null || query.expensesMax !== null)
    conditions.push({ $ne: ['$$expenses', null] })
  if (query.withExpenses) {
    conditions.push(
      { $isNumber: expense },
      { $gte: [expense, 0] },
      { $lte: [expense, Number.MAX_VALUE] }
    )
  }
  if (query.source) conditions.push({ $eq: ['$$offer.source', query.source] })
  if (query.excludeSources?.length)
    conditions.push({ $not: [{ $in: ['$$offer.source', [...query.excludeSources]] }] })
  if (query.hideStayPrices) conditions.push({ $ne: ['$$offer.stayPriceSuspect', true] })
  if (query.dice?.length)
    conditions.push({
      $setIsSubset: [
        [...query.dice],
        { $cond: [{ $isArray: '$$offer.advert.says' }, '$$offer.advert.says', []] },
      ],
    })
  if (query.currency) conditions.push({ $eq: ['$$offer.currency', query.currency] })
  if (query.owner || query.agency)
    conditions.push(
      advertiserExpression(
        query,
        '$$offer.',
        Date.now(),
        Math.max(ADVERTISER_EVIDENCE_MAX_AGE_DAYS, staleDays)
      )
    )
  if (query.pets) conditions.push({ $eq: ['$$offer.petsAllowed', true] })
  if (query.furnished) conditions.push({ $eq: ['$$offer.furnished', true] })
  if (query.unfurnished) conditions.push({ $eq: ['$$offer.furnished', false] })
  if (query.term) {
    const terms = { $cond: [{ $isArray: '$$offer.terms' }, '$$offer.terms', []] }
    conditions.push(
      query.term === 'invernal'
        ? { $in: ['invernal', terms] }
        : { $or: [{ $in: ['anual', terms] }, { $not: [{ $in: ['invernal', terms] }] }] }
    )
  }
  if (query.parking)
    conditions.push(
      { $isNumber: '$$offer.parkingSpaces' },
      { $gte: ['$$offer.parkingSpaces', 1] },
      { $lte: ['$$offer.parkingSpaces', Number.MAX_VALUE] }
    )
  if (query.guarantees.length)
    conditions.push({
      $gt: [
        {
          $size: {
            $setIntersection: [
              { $cond: [{ $isArray: '$$offer.guarantees' }, '$$offer.guarantees', []] },
              query.guarantees,
            ],
          },
        },
        0,
      ],
    })
  if (query.priceMin !== null) conditions.push({ $gte: ['$$offer.priceUyu', query.priceMin] })
  if (query.priceMax !== null) conditions.push({ $lte: ['$$offer.priceUyu', query.priceMax] })
  if (query.expensesMax !== null) conditions.push({ $lte: ['$$expenses', query.expensesMax] })
  if (query.monthlyMax !== null) {
    conditions.push({
      $lte: [
        {
          $floor: {
            $add: [
              {
                $convert: { input: '$$offer.priceUyu', to: 'double', onError: null, onNull: null },
              },
              '$$expenses',
              0.5,
            ],
          },
        },
        query.monthlyMax,
      ],
    })
  }
  return {
    $let: {
      vars: { expenses: rentalExpensesUyuExpression('$$offer', usdUyu) },
      in: { $and: conditions },
    },
  }
}

function rentalBudgetExpression(
  query: RentalQuery,
  usdUyu: number,
  staleDays: number
): Record<string, unknown> {
  return {
    $anyElementTrue: [
      {
        $map: {
          input: { $cond: [{ $isArray: '$offers' }, '$offers', []] },
          as: 'offer',
          in: rentalOfferExpression(query, usdUyu, staleDays),
        },
      },
    ],
  }
}

/**
 * Public inventory is based on recently observed adverts, independently from historical storage.
 * A partial/failed portal may keep its archived offers indefinitely; another portal refreshing
 * the property must not turn those old prices, amenities or source counts into current evidence.
 * Both list/map and EVERY facet/count run this stage before interpreting the query.
 */
export function rentalPublicStages(
  filter: Record<string, unknown>,
  staleDays: number,
  excludedAdvertIds: readonly string[] = []
) {
  const cutoff = new Date(Date.now() - staleDays * 86_400_000).toISOString().slice(0, 10)
  const derived = new Set([
    'offers',
    'sources',
    'sources.1',
    'petsAllowed',
    'furnished',
    'terms',
    'parkingSpaces',
    'guarantees',
    'priceUyu',
    '$expr',
  ])
  const prefilter = Object.fromEntries(Object.entries(filter).filter(([key]) => !derived.has(key)))
  return [
    // Location/specification indexes still apply before deriving current offer evidence.
    { $match: prefilter },
    {
      $set: {
        offers: {
          $filter: {
            input: { $cond: [{ $isArray: '$offers' }, '$offers', []] },
            as: 'offer',
            cond: {
              $and: [
                { $eq: [{ $type: '$$offer.lastSeen' }, 'string'] },
                { $gte: ['$$offer.lastSeen', cutoff] },
                { $isNumber: '$$offer.priceUyu' },
                { $gt: ['$$offer.priceUyu', 0] },
                ...(excludedAdvertIds.length
                  ? [
                      {
                        $not: [
                          {
                            $in: [
                              {
                                $let: {
                                  vars: {
                                    source: {
                                      $convert: {
                                        input: '$$offer.source',
                                        to: 'string',
                                        onError: '',
                                        onNull: '',
                                      },
                                    },
                                    id: {
                                      $convert: {
                                        input: '$$offer.listingId',
                                        to: 'string',
                                        onError: '',
                                        onNull: '',
                                      },
                                    },
                                  },
                                  in: {
                                    $concat: [
                                      'rent:',
                                      '$$source',
                                      ':',
                                      {
                                        $cond: [
                                          {
                                            $eq: [
                                              {
                                                $indexOfCP: [
                                                  '$$id',
                                                  { $concat: ['$$source', ':'] },
                                                ],
                                              },
                                              0,
                                            ],
                                          },
                                          {
                                            $substrCP: [
                                              '$$id',
                                              { $add: [{ $strLenCP: '$$source' }, 1] },
                                              { $strLenCP: '$$id' },
                                            ],
                                          },
                                          '$$id',
                                        ],
                                      },
                                    ],
                                  },
                                },
                              },
                              [...excludedAdvertIds],
                            ],
                          },
                        ],
                      },
                    ]
                  : []),
              ],
            },
          },
        },
      },
    },
    { $match: { 'offers.0': { $exists: true } } },
    {
      $set: {
        sources: { $setUnion: ['$offers.source', []] },
        petsAllowed: { $cond: [{ $in: [true, '$offers.petsAllowed'] }, true, null] },
        // Amueblada si algún aviso lo dice y ninguno dice lo contrario (y al revés).
        furnished: {
          $cond: [
            { $in: [true, '$offers.furnished'] },
            { $cond: [{ $in: [false, '$offers.furnished'] }, null, true] },
            { $cond: [{ $in: [false, '$offers.furnished'] }, false, null] },
          ],
        },
        terms: {
          $reduce: {
            input: '$offers',
            initialValue: [],
            in: {
              $setUnion: ['$$value', { $cond: [{ $isArray: '$$this.terms' }, '$$this.terms', []] }],
            },
          },
        },
        parkingSpaces: { $max: '$offers.parkingSpaces' },
        guarantees: {
          $reduce: {
            input: '$offers',
            initialValue: [],
            in: {
              $setUnion: [
                '$$value',
                { $cond: [{ $isArray: '$$this.guarantees' }, '$$this.guarantees', []] },
              ],
            },
          },
        },
        lastSeen: { $max: '$offers.lastSeen' },
        freshAt: {
          $ifNull: [{ $max: '$offers.publishedAt' }, { $max: '$offers.firstSeen' }],
        },
        // Only while the advert that dropped is among the ones kept: hiding its portal hides the drop.
        priceDrop: {
          $cond: [{ $in: ['$priceDrop.listingId', '$offers.listingId'] }, '$priceDrop', '$$REMOVE'],
        },
        matchingOffer: {
          $reduce: {
            input: '$offers',
            initialValue: null,
            in: {
              $cond: [
                {
                  $or: [
                    { $eq: ['$$value', null] },
                    { $lt: ['$$this.priceUyu', '$$value.priceUyu'] },
                  ],
                },
                '$$this',
                '$$value',
              ],
            },
          },
        },
      },
    },
    {
      $set: {
        priceUyu: '$matchingOffer.priceUyu',
        price: '$matchingOffer.price',
        currency: '$matchingOffer.currency',
      },
    },
    { $match: filter },
  ]
}

/** Select and price the matching advert inside Mongo, before ordering or paginating results. */
export function rentalOfferStages(
  query: RentalQuery,
  usdUyu: number,
  staleDays = RENTAL_STALE_DAYS
) {
  // The default property already stores its cheapest offer. Preserve indexed sorts in the common
  // case; derive a different headline price only when an offer-specific filter requires it.
  if (
    !query.source &&
    !query.excludeSources?.length &&
    !query.hideStayPrices &&
    !query.currency &&
    !query.owner &&
    !query.agency &&
    !query.pets &&
    !query.furnished &&
    !query.unfurnished &&
    !query.term &&
    !query.parking &&
    !query.guarantees.length &&
    query.sort !== 'total' &&
    !query.withExpenses &&
    query.priceMin === null &&
    query.monthlyMax === null &&
    query.expensesMax === null
  )
    return []
  const lowerBasePrice = { $lt: ['$$this.priceUyu', '$$value.priceUyu'] }
  const preferOffer =
    query.sort === 'total'
      ? {
          $let: {
            vars: {
              candidate: rentalMonthlyUyuExpression('$$this', usdUyu),
              current: rentalMonthlyUyuExpression('$$value', usdUyu),
            },
            in: {
              $or: [
                { $eq: ['$$value', null] },
                {
                  $and: [
                    { $ne: ['$$candidate', null] },
                    {
                      $or: [{ $eq: ['$$current', null] }, { $lt: ['$$candidate', '$$current'] }],
                    },
                  ],
                },
                { $and: [{ $eq: ['$$candidate', '$$current'] }, lowerBasePrice] },
              ],
            },
          },
        }
      : { $or: [{ $eq: ['$$value', null] }, lowerBasePrice] }
  return [
    {
      $set: {
        matchingOffer: {
          $reduce: {
            input: {
              $filter: {
                input: { $cond: [{ $isArray: '$offers' }, '$offers', []] },
                as: 'offer',
                cond: rentalOfferExpression(query, usdUyu, staleDays),
              },
            },
            initialValue: null,
            in: {
              $cond: [preferOffer, '$$this', '$$value'],
            },
          },
        },
      },
    },
    {
      $set: {
        priceUyu: { $ifNull: ['$matchingOffer.priceUyu', '$priceUyu'] },
        price: { $ifNull: ['$matchingOffer.price', '$price'] },
        currency: { $ifNull: ['$matchingOffer.currency', '$currency'] },
      },
    },
    ...(query.sort === 'total'
      ? [
          { $set: { _rentalMonthlyTotal: rentalMonthlyUyuExpression('$matchingOffer', usdUyu) } },
          { $set: { _rentalMonthlyUnknown: { $eq: ['$_rentalMonthlyTotal', null] } } },
        ]
      : []),
  ]
}

/** Temporary sort keys only: project before the blocking sort, then discard before responding. */
export const RENTAL_TOTAL_SORT_FIELDS = ['_rentalMonthlyUnknown', '_rentalMonthlyTotal'] as const

/**
 * The rent median of a search, as a `$facet` branch of the pass that already counts types and
 * sources. It was a seventh aggregation run AFTER the other six, and each one pays the whole
 * `rentalPublicStages` again: measured on 2026-10-08 against production, ~1,4 s of the ~3,5 s an
 * uncached search took. Mongo 4.4 has no `$median`, so it is the same arithmetic the separate pass
 * did with `$skip`: one number per home, sorted, the middle one or the mean of the middle two. The
 * projection still comes BEFORE the sort, or private evidence would enter the sort buffer.
 */
export function rentalMedianFacet(priceStages: object[]): object[] {
  const prices = '$prices'
  const middle = (round: '$floor' | '$ceil') => ({
    $arrayElemAt: [prices, { [round]: { $divide: [{ $subtract: [{ $size: prices }, 1] }, 2] } }],
  })
  return [
    ...priceStages,
    { $project: { _id: 0, priceUyu: 1 } },
    { $sort: { priceUyu: 1 } },
    { $group: { _id: null, prices: { $push: '$priceUyu' } } },
    { $project: { _id: 0, median: { $avg: [middle('$floor'), middle('$ceil')] } } },
  ]
}

/**
 * "Más recientes", and none of its steps is the price.
 *
 * 1. `freshAt`, a DAY (the portal's publication date, else the day we first saw the advert):
 *    nothing of an older day comes before a newer one, which is what the label promises.
 * 2. Inside one day, homes (`vivienda`: apartamento, casa, habitación) before locales, oficinas,
 *    garajes, terrenos and "otro", a quarter of the inventory and not what someone opening the page
 *    looks for. Only when the search chose no type: with types chosen, every chosen type counts the
 *    same. The chosen types are read exactly as `buildRentalFilter` reads them.
 * 3. Inside one day and tier, the newest insertion hour first: the hour of the document's
 *    ObjectId, the moment we first saved the property, as whole hours since 1970 (a number, so the
 *    route's "es" collation never reorders it). An evening visit opens on the afternoon's arrivals,
 *    not on a draw among the whole day: read on production on 2026-11-20 by the review, the
 *    2026-11-19 block held 905 homes and 570 of them were saved after 12:00 UTC. An `_id` that is not an ObjectId
 *    gets null (`$convert` with onError/onNull) and goes last in its day; it never fails the query.
 * 4. Inside one hour, a fixed mix: the hash of the key (binary, so no collation reorders it). NOT
 *    the ObjectId itself: classes/rentals/dedupe.ts hands each run to the store sorted by price, so
 *    `_id` descending walked the price DOWN — on 2026-11-20 the first page opened on two houses of
 *    $ 210.000 and $ 185.000 against a directory median of $ 31.000 and ended on $ 2.400 cabins.
 *    One run lasts seconds, so the hour holds it whole and the hash breaks its price order. A hash
 *    mixes, it does not rank: an expensive home can still come first, as often as any other.
 * 5. `key`, unique: the order is total, so adjacent pages neither repeat nor skip.
 * Before the ObjectId (2026-10-08) the day's tie went to `key` and page 1 of Montevideo was all
 * Aguada; the hash mixes barrios as well.
 *
 * What the hour costs, measured on production on 2026-11-20 with the real route pipelines (median
 * of 3, noise about ±150 ms): the default page 3,75 s without it and 4,07 s with it, the map 2,88 s
 * and 3,20 s. The default pages 1 and 2 are a 5-minute memo re-warmed at :51 and :56
 * (server/tasks/rentals/directory-warm.ts) and the map carries s-maxage=60, so what pays it is an
 * uncached search. First 24 rows that day: median $ 25.500 with the hour, $ 27.500 without
 * (directory median $ 31.000), no non-home in either. The hour was the owner's recommendation;
 * one build dropped it for the cost and the review restored it.
 *
 * Computed in the slim `$project` that precedes the blocking sort, never in a `$set` on the whole
 * document, and dropped after `$limit` (the map's point mapper copies its fields one by one).
 */
export const RENTAL_RECENT_SORT_FIELDS = ['_rentalTier', '_rentalHour', '_rentalMix'] as const

const RENTAL_RECENT_SORT: Readonly<Record<string, 1 | -1>> = Object.freeze({
  freshAt: -1,
  _rentalTier: 1,
  _rentalHour: -1,
  _rentalMix: 1,
  key: 1,
})

const RENTAL_HOUR_MS = 3_600_000

const RENTAL_RECENT_SORTED: readonly RentalSort[] = ['oportunidad', 'recientes', 'baja']

/**
 * `dealKeys` are the homes with an opportunity verdict, best first
 * (server/utils/propertyDeals.ts). They live in another collection, so 'oportunidad' ranks by the
 * position in that list instead of by a field of the document.
 */
export function rentalRecentSortProjection(
  query: Pick<RentalQuery, 'sort' | 'types' | 'type'>,
  dealKeys: readonly string[] = []
): Record<string, unknown> {
  if (!RENTAL_RECENT_SORTED.includes(query.sort)) return {}
  const chosenTypes = query.types ?? (query.type ? [query.type] : [])
  return {
    ...(query.sort === 'oportunidad' ? { _rentalDeal: propertyDealRank('$key', dealKeys) } : {}),
    _rentalTier: chosenTypes.length
      ? { $literal: 0 }
      : { $cond: [{ $in: ['$propertyType', [...RENTAL_TYPE_FILTER_TYPES.vivienda]] }, 0, 1] },
    _rentalHour: {
      $trunc: {
        $divide: [
          { $toLong: { $convert: { input: '$_id', to: 'date', onError: null, onNull: null } } },
          RENTAL_HOUR_MS,
        ],
      },
    },
    _rentalMix: { $toHashedIndexKey: '$key' },
  }
}

/** Stable tie-breaks keep adjacent pages from repeating or skipping equal-price properties. */
export function rentalMongoSort(sort: RentalSort): Record<string, 1 | -1> {
  if (sort === 'distancia') return { _rentalDistanceUnknown: 1, distanceKm: 1, key: 1 }
  if (sort === 'precio') return { priceUyu: 1, key: 1 }
  if (sort === 'precio-desc') return { priceUyu: -1, key: 1 }
  if (sort === 'total')
    return { _rentalMonthlyUnknown: 1, _rentalMonthlyTotal: 1, priceUyu: 1, key: 1 }
  // Campos de `rentalPricePerM2Stages()`: lo que la regla no puede afirmar va al final.
  if (sort === 'precio-m2')
    return { _rentalPricePerM2Unknown: 1, _rentalPricePerM2: 1, priceUyu: 1, key: 1 }
  if (sort === 'metros') return { area: -1, priceUyu: 1, key: 1 }
  // Largest drop first (see `priceDrop`); a property without one has none and keeps 'recientes' order.
  if (sort === 'baja') return { 'priceDrop.pct': -1, ...RENTAL_RECENT_SORT }
  // Best verdict first (see `propertyDealRank`); a home without one keeps the 'recientes' order.
  if (sort === 'oportunidad') return { _rentalDeal: -1, ...RENTAL_RECENT_SORT }
  return { ...RENTAL_RECENT_SORT }
}

/*
 * Precio por m² de un alquiler: la regla (por qué no es `precio / área`, y la misma regla como
 * expresión de agregación) está explicada en utils/rentalPricePerM2.ts.
 *
 * Vive ACÁ y no allá por el empaquetado: la usan la tarjeta de la lista y la vista rápida, que se
 * carga aparte. Un módulo que sólo importan una página y un chunk suyo que se carga después queda
 * dentro del chunk de la página y le saca su entrada del manifiesto: la página sale sin su CSS
 * (modules/catalogue-prefetch/README.md, «A chunk without a facade»). Este archivo lo comparten
 * todas las páginas de alquileres.
 */
/** Menos que esto no es una vivienda ni un local: es un error de unidad o de carga. */
export const RENTAL_PRICE_PER_M2_MIN_AREA = 15
/** El mismo techo de superficie que acepta el barrido (`classes/rentals/details.ts`). */
export const RENTAL_PRICE_PER_M2_MAX_AREA = 1_000_000
/**
 * Superficie máxima creíble de una vivienda: 100 m² más 80 por dormitorio, o 400 m² si no publica
 * dormitorios. Lo que queda afuera es, casi siempre, la superficie del terreno.
 */
export const RENTAL_PRICE_PER_M2_AREA_BASE = 100
export const RENTAL_PRICE_PER_M2_AREA_PER_BEDROOM = 80
export const RENTAL_PRICE_PER_M2_AREA_UNKNOWN_BEDROOMS = 400
/**
 * Piso de $/m² por tipo de vivienda. El percentil 1 medido era $265 en apartamentos y $64 en casas,
 * y lo que quedaba debajo de estos pisos era, leído fila por fila, terreno o un tipeo. Los demás
 * tipos no tienen piso: un galpón a $75/m² es real.
 */
export const RENTAL_PRICE_PER_M2_FLOOR: Readonly<Partial<Record<RentalPropertyType, number>>> =
  Object.freeze({ apartamento: 150, casa: 100 })
/** Una habitación cobra por cama y publica la superficie de toda la residencia. */
export const RENTAL_PRICE_PER_M2_EXCLUDED: readonly RentalPropertyType[] = Object.freeze([
  'habitacion',
])

export interface RentalPricePerM2Input {
  propertyType: string
  area: number | null
  bedrooms: number | null
  priceUyu: number
}

export function rentalPricePerM2(property: RentalPricePerM2Input): number | null {
  const { propertyType, area, bedrooms, priceUyu } = property
  if ((RENTAL_PRICE_PER_M2_EXCLUDED as readonly string[]).includes(propertyType)) return null
  if (
    typeof area !== 'number' ||
    !(area >= RENTAL_PRICE_PER_M2_MIN_AREA) ||
    !(area <= RENTAL_PRICE_PER_M2_MAX_AREA)
  )
    return null
  if (typeof priceUyu !== 'number' || !(priceUyu > 0)) return null
  const value = priceUyu / area
  const floor = RENTAL_PRICE_PER_M2_FLOOR[propertyType as RentalPropertyType]
  if (floor === undefined) return value
  const cap =
    typeof bedrooms === 'number'
      ? RENTAL_PRICE_PER_M2_AREA_BASE + RENTAL_PRICE_PER_M2_AREA_PER_BEDROOM * Math.max(0, bedrooms)
      : RENTAL_PRICE_PER_M2_AREA_UNKNOWN_BEDROOMS
  return area <= cap && value >= floor ? value : null
}
