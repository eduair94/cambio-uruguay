import {
  ADVERT_CLAIM_LABELS,
  ADVERT_ENTRY_MAX,
  CAR_ADVERT_CLAIMS,
  advertEntryCapLabel,
  advertFactsMatch,
  advertFilterList,
  type AdvertClaim,
} from './advertFacts'
import type { PriceHistorySeries } from './priceHistory'
import {
  CAR_ECONOMY_UNIT_LABELS,
  DEFAULT_CAR_ECONOMY_UNIT,
  carFuelEconomySourceIn,
  economyCapLabel,
  formatEconomyNumber,
  type CarEconomyUnit,
} from './carEconomyUnits'
import { CAR_RANGE_STEPS } from './carElectric'
import type { CarInsight } from './carInsight'
import { NEW_CAR_HOSTS, newCarPermalink, newCarPictureHost } from './carNewSites'
import {
  CAR_COST_COVERS,
  CAR_DEPARTMENTS,
  CAR_COST_DEFAULT,
  CAR_COST_DEFAULT_KM,
  CAR_COST_KM,
  carCoverName,
  carMonthlyKey,
  carPatenteCapName,
  formatCarUyu,
  type CarCostKm,
  type CarCostPreference,
} from './carOwnership'
import type { PublicCarCare } from './carCare'
import type { PublicCarModelInfo } from './carModelInfo'
import { CAR_SALE_SPEEDS, CAR_SALE_SPEED_LABELS } from './carSaleSpeed'
import {
  CAR_PARTS_COSTS,
  CAR_PARTS_COST_CHIP,
  CAR_PARTS_EASES,
  CAR_PARTS_EASE_LABELS,
} from './carParts'
import {
  CAR_REVIEW_BANDS,
  CAR_REVIEW_BAND_LABELS,
  carReviewScoresIn,
  type CarReviewBand,
} from './carReviews'
import { CAR_SIZES, CAR_SIZE_LABELS } from './carSize'
import type { FacebookItemView } from './facebookItem'
import type {
  PublicCarBody,
  PublicCarBodyType,
  PublicCarCatalogMeta,
  PublicCarCostBase,
  PublicCarCover,
  PublicCarFlag,
  PublicCarFuel,
  PublicCarFuelEconomy,
  PublicCarListing,
  PublicCarMarketRow,
  PublicCarMarketSnapshot,
  PublicCarNewCatalogMeta,
  PublicCarOpportunityItem,
  PublicCarOpportunitySnapshot,
  PublicCarPartsCost,
  PublicCarPartsEase,
  PublicCarSaleSpeedTier,
  PublicCarTier,
  PublicCarSeller,
  PublicCarSizeType,
  PublicCarSource,
  PublicCarTransmission,
} from './carsPublic'
import type { CarModelPick, CarModelRelated } from './carModelPage'
import type { ClosedFacets, MaybeClosed } from './closedScope'
import { directoryPage } from './pageWithinResults'
import { orderedRange } from './orderedRange'
import { allWordsPattern } from './searchText'

// Every export is car-prefixed: app/utils is ONE auto-import namespace (formatUsd already exists).
export const CARS_PATH = '/autos-usados-uruguay'
/** Los autos 0 km: el mismo buscador sobre el catálogo aparte `carnewcatalog` (docs/app/AUTOS.md). */
export const CARS_NEW_PATH = '/autos-0km-uruguay'
export const CAR_OPPORTUNITIES_PATH = '/oportunidades-autos-usados-uruguay'
export const CARS_PER_PAGE = 24
export const CAR_OPPORTUNITIES_PER_PAGE = 20
/**
 * Avisos vigentes desde los que la página de un modelo se indexa y la enlazan las demás. Era 30 cuando
 * la página era sólo una tabla de precios por año; desde el 26/12/2026 muestra los avisos, el más
 * barato y las versiones, y con diez ya contesta «ford focus usado» (docs/app/AUTOS.md).
 */
export const CAR_MARKET_INDEX_MIN = 10
export const CAR_OPPORTUNITY_FRESH_DAYS = 2

export const CAR_SORTS = [
  'opportunity',
  'recent',
  'price_asc',
  'price_desc',
  'km_asc',
  'year_desc',
  'consumption_asc',
  'range_desc',
  'cost_asc',
  'patente_asc',
  'dealer_gap',
  'sale_fast',
  'parts_easy',
  'parts_cheap',
  'rating',
] as const
export type CarSort = (typeof CAR_SORTS)[number]
/**
 * El orden con el que abre el directorio (pedido del dueño, 23/12/2026): primero los avisos con el
 * veredicto de oportunidad que calcula el job, después el resto del más nuevo al más viejo. No
 * filtra nada. Es el único que no viaja en la URL, así que «más recientes» sí viaja.
 */
export const CAR_DEFAULT_SORT: CarSort = 'opportunity'
/**
 * Qué autos trae la búsqueda. Vacío = usados, como siempre. `todos` suma los 0 km al directorio y es el
 * único que se ve en su URL: `0km` es otra página, con su propia dirección, y sólo viaja a la API.
 */
export const CAR_STATES = ['0km', 'todos'] as const
export type CarState = (typeof CAR_STATES)[number]
/** Los órdenes que dicen algo de un 0 km: los demás salen de datos que sólo tiene un usado. */
export const CAR_NEW_SORTS: readonly CarSort[] = [
  'recent',
  'price_asc',
  'price_desc',
  'consumption_asc',
  'range_desc',
  'cost_asc',
  'patente_asc',
  'parts_easy',
  'parts_cheap',
  'rating',
]
/** Las oportunidades son todas de usados: con ese orden, «los dos» no mostraría un 0 km en la primera página. */
export const carsDefaultSort = (estado: CarState | ''): CarSort =>
  estado ? 'recent' : CAR_DEFAULT_SORT
/** Los filtros de sí o no: viajan como "1" en la URL. */
const CAR_TIERS = ['strict', 'exploratory'] as const
const CAR_TIER_LABELS: Record<PublicCarTier, string> = {
  strict: 'Comparación sólida',
  exploratory: 'Comparación exploratoria',
}
export const CAR_SWITCHES = ['priceDrop', 'opportunity', 'noRisk', 'dealerBelow'] as const
export const CAR_DEALER_BELOW_LABEL = 'Piden lo que pagaría una automotora, o menos'
/** Orden de las oportunidades: por defecto, la diferencia contra la mediana. */
export const CAR_OPPORTUNITY_SORTS = [
  'gap',
  'price_asc',
  'year_desc',
  'km_asc',
  'consumption_asc',
] as const
export type CarOpportunitySort = (typeof CAR_OPPORTUNITY_SORTS)[number]
/** Los escalones del filtro de consumo máximo, en litros cada 100 km. */
export const CAR_CONSUMPTION_STEPS = [5, 6, 7, 8, 10] as const
/**
 * Las carrocerías que ofrece el filtro. El valor de cada aviso sale de su ficha propia, de la
 * palabra que escribió el vendedor o de la carrocería de su modelo (classes/autos/bodyType.ts);
 * un aviso sin el dato NUNCA cumple un filtro de carrocería, igual que pasa con los kilómetros.
 */
export const CAR_BODY_TYPES: readonly PublicCarBodyType[] = [
  'sedan',
  'hatchback',
  'suv',
  'pickup',
  'rural',
  'furgon',
  'monovolumen',
  'coupe',
  'cabriolet',
]
export const CAR_BODY_LABELS: Record<PublicCarBodyType, string> = {
  sedan: 'Sedán',
  hatchback: 'Hatchback',
  suv: 'SUV o crossover',
  pickup: 'Pick-up',
  rural: 'Rural o familiar',
  furgon: 'Furgón o van',
  monovolumen: 'Monovolumen o minibús',
  coupe: 'Coupé',
  cabriolet: 'Cabriolet',
}
/** Las puertas que declara la ficha del aviso. */
export const CAR_DOOR_OPTIONS = [2, 3, 4, 5] as const
/** Las familias de color de classes/autos/bodyType.ts, en el orden en que aparecen en el país. */
export const CAR_COLORS = [
  'blanco',
  'gris',
  'plata',
  'rojo',
  'azul',
  'negro',
  'verde',
  'celeste',
  'beige',
  'marron',
  'dorado',
  'bordo',
  'naranja',
  'amarillo',
  'violeta',
] as const
export const CAR_COLOR_LABELS: Record<string, string> = {
  blanco: 'Blanco',
  gris: 'Gris',
  plata: 'Plata',
  rojo: 'Rojo',
  azul: 'Azul',
  negro: 'Negro',
  verde: 'Verde',
  celeste: 'Celeste',
  beige: 'Beige',
  marron: 'Marrón',
  dorado: 'Dorado',
  bordo: 'Bordó',
  naranja: 'Naranja',
  amarillo: 'Amarillo',
  violeta: 'Violeta',
}
/** Cuántos días hace que el aviso está publicado, para el filtro de novedades. */
export const CAR_SINCE_STEPS = [1, 3, 7, 30] as const
export const CAR_FUELS: readonly PublicCarFuel[] = [
  'nafta',
  'diesel',
  'electrico',
  'hibrido',
  'gnc',
]
export const CAR_TRANSMISSIONS: readonly PublicCarTransmission[] = ['manual', 'automatica']
export const CAR_SELLERS: readonly PublicCarSeller[] = ['dealer', 'private']
// Los departamentos viven en carOwnership.ts: el todo riesgo por zona los necesita y ese archivo no importa éste.
export { CAR_DEPARTMENTS }

export const CAR_FUEL_LABELS: Record<PublicCarFuel, string> = {
  nafta: 'Nafta',
  diesel: 'Diésel',
  electrico: 'Eléctrico',
  hibrido: 'Híbrido',
  gnc: 'GNC',
}
export const CAR_TRANSMISSION_LABELS: Record<PublicCarTransmission, string> = {
  manual: 'Manual',
  automatica: 'Automática',
}
export const CAR_SELLER_LABELS: Record<PublicCarSeller, string> = {
  dealer: 'Automotora',
  private: 'Dueño',
}
// Mirror of classes/autos/sources/registry.ts (app/tests/unit/carSourcesParity.test.ts compares them):
// which URLs of each source a public row may carry.
export const CAR_SOURCE_RULES: Record<
  PublicCarSource,
  { name: string; permalink: RegExp; pictureHost: RegExp; contactPage: string | null }
> = {
  mercadolibre: {
    name: 'Mercado Libre',
    permalink: /^https:\/\/auto\.mercadolibre\.com\.uy\/MLU-/,
    pictureHost: /^http2\.mlstatic\.com$/,
    contactPage: null,
  },
  clasiautos: {
    name: 'Clasiautos',
    permalink: /^https:\/\/clasiautos\.uy\/avisos\/[\w%-]+\/?$/,
    pictureHost: /^clasiautos\.uy$/,
    contactPage: null,
  },
  julio: {
    name: 'Julio Automóviles',
    permalink: /^https:\/\/julioautomoviles\.com\.uy\/vehiculo\/[\w%-]+\/?$/,
    pictureHost: /^julioautomoviles\.com\.uy$/,
    contactPage: 'https://julioautomoviles.com.uy/contacto/',
  },
  shoppingdeautos: {
    name: 'Shopping de Autos',
    permalink: /^https:\/\/shoppingdeautos\.uy\/producto\/[\w%-]+\/?$/,
    pictureHost: /^shoppingdeautos\.uy$/,
    contactPage: 'https://shoppingdeautos.uy/contacto/',
  },
  carper: {
    name: 'Carper',
    permalink: /^https:\/\/usados\.carper\.com\.uy\/[\w%/-]+$/,
    pictureHost: /^(?:usados\.carper\.com\.uy|cdn\.pilotsolution\.net)$/,
    contactPage: 'https://usados.carper.com.uy/contacto/',
  },
  fidocar: {
    name: 'Usados Fidocar',
    permalink: /^https:\/\/www\.usadosfidocar\.com\.uy\/modelo\/[\w%-]+$/,
    pictureHost: /^f\.fcdn\.app$/,
    contactPage: 'https://www.usadosfidocar.com.uy/contacto',
  },
  carone: {
    name: 'Car One',
    permalink: /^https:\/\/carone\.com\.uy\/[\w%-]+$/,
    pictureHost: /^cdn\.impel\.io$/,
    contactPage: 'https://carone.com.uy/contacto',
  },
  motorlider: {
    name: 'Motorlider',
    permalink: /^https:\/\/motorlider\.com\.uy\/catalogo\/[\w%-]+$/,
    pictureHost: /^f\.fcdn\.app$/,
    contactPage: 'https://motorlider.com.uy/contacto',
  },
  duenodirecto: {
    name: 'Dueño Directo',
    permalink: /^https:\/\/vehiculos\.xn--dueodirecto-3db\.com\.uy\/vehiculos\/[\w%-]+$/,
    pictureHost: /^vehiculos\.xn--dueodirecto-3db\.com\.uy$/,
    contactPage: null,
  },
  facebook: {
    name: 'Facebook Marketplace',
    permalink: /^https:\/\/www\.facebook\.com\/marketplace\/item\/\d{6,20}\/$/,
    pictureHost: /^scontent[\w.-]*\.fbcdn\.net$/,
    contactPage: null,
  },
  // Sólo 0 km: cada aviso dice en `dealerName` de qué sitio salió.
  marca: {
    name: 'Sitio oficial de la marca',
    permalink: newCarPermalink(NEW_CAR_HOSTS.marca),
    pictureHost: newCarPictureHost(NEW_CAR_HOSTS.marca),
    contactPage: null,
  },
  concesionaria: {
    name: 'Web de la concesionaria',
    permalink: newCarPermalink(NEW_CAR_HOSTS.concesionaria),
    pictureHost: newCarPictureHost(NEW_CAR_HOSTS.concesionaria),
    contactPage: null,
  },
}
export const CAR_SOURCES_PUBLIC = Object.keys(CAR_SOURCE_RULES) as PublicCarSource[]
/**
 * What this directory's analytics may say besides the name of a filter: only options of fixed lists
 * that the query itself checks against (`utils/directoryFilterTracking.ts`). Brands, models, prices,
 * places and text travel without a value. Keyed by URL parameter.
 */
/** Lo que se le puede pedir al texto del aviso (utils/advertFacts.ts). */
const CAR_CLAIMS = advertFilterList(CAR_ADVERT_CLAIMS)

export const CAR_TRACKED_VALUES: Readonly<Record<string, readonly string[]>> = {
  dice: CAR_CLAIMS,
  estado: CAR_STATES,
  fuel: CAR_FUELS,
  transmission: CAR_TRANSMISSIONS,
  body: CAR_BODY_TYPES,
  size: CAR_SIZES,
  sale: CAR_SALE_SPEEDS,
  rep: CAR_PARTS_EASES,
  repcosto: CAR_PARTS_COSTS,
  puntaje: CAR_REVIEW_BANDS,
  color: CAR_COLORS,
  department: CAR_DEPARTMENTS,
  seller: CAR_SELLERS,
  source: CAR_SOURCES_PUBLIC,
  sinceDays: CAR_SINCE_STEPS.map(String),
  autonomiaMin: CAR_RANGE_STEPS.map(String),
  // The defaults (12.000 km, SOA) never reach the URL: going back to them reads as «clear».
  costKm: CAR_COST_KM.filter(km => km !== CAR_COST_DEFAULT_KM).map(String),
  cover: CAR_COST_COVERS.filter(cover => cover !== 'soa'),
}

export function carSafePermalink(source: PublicCarSource, url: unknown): string {
  return typeof url === 'string' && CAR_SOURCE_RULES[source].permalink.test(url) ? url : ''
}

export function carSafePicture(source: PublicCarSource, url: unknown): string | null {
  if (typeof url !== 'string') return null
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' &&
      !parsed.username &&
      !parsed.password &&
      CAR_SOURCE_RULES[source].pictureHost.test(parsed.host)
      ? url
      : null
  } catch {
    return null
  }
}

export const CAR_FLAG_LABELS: Record<PublicCarFlag, string> = {
  financing: 'El precio publicado puede ser una entrega, no el precio del auto',
  price_mismatch: 'El título menciona otro precio',
  damaged: 'Menciona choque, airbags o reparaciones',
  recovered: 'Menciona recupero de seguro o robo',
  paperwork: 'Menciona deuda, papeles o matrículas',
  foreign_plate: 'Menciona chapa extranjera',
}

export interface CarsQuery {
  estado: CarState | ''
  q: string
  brand: string
  model: string
  yearMin: number | null
  yearMax: number | null
  kmMax: number | null
  /** Consumo máximo en litros cada 100 km, del aviso o estimado por modelo. */
  l100Max: number | null
  /** Autonomía mínima en km con una carga (utils/carElectric.ts): sólo la cumple un eléctrico con el dato. */
  autonomiaMin: number | null
  priceMin: number | null
  priceMax: number | null
  /** Lo que dice el texto del aviso, TODO a la vez: financia quien vende, acepta permuta… */
  dice: AdvertClaim[]
  /** Lo que se paga de entrada, hasta tantos dólares. */
  entregaMax: number | null
  /** Uno o varios: «eléctrico o híbrido». En la URL, separados por coma. */
  fuel: PublicCarFuel[]
  transmission: PublicCarTransmission | ''
  /** Carrocería: sedán, SUV, pick-up… Ver CAR_BODY_TYPES. */
  body: PublicCarBodyType | ''
  /** Uno o varios tamaños («chico o mediano»), separados por coma en la URL. Ver utils/carSize.ts. */
  size: PublicCarSizeType[]
  /** Velocidad de venta estimada, una o varias (utils/carSaleSpeed.ts). Sin estimación, no aparece. */
  sale: PublicCarSaleSpeedTier[]
  /** Repuestos de su modelo y año (utils/carParts.ts): qué tan fáciles y qué tan caros. Sin calificación, no aparece. */
  rep: PublicCarPartsEase[]
  repcosto: PublicCarPartsCost[]
  /** Puntaje de sus dueños, por tramos (utils/carReviews.ts). Un modelo sin puntaje no aparece. */
  puntaje: CarReviewBand[]
  /** Puertas y color, que sólo conocemos de la ficha propia del aviso. */
  doors: number | null
  color: string
  department: string
  seller: PublicCarSeller | ''
  source: PublicCarSource | ''
  /** Sólo avisos cuyo precio BAJÓ desde que lo miramos. */
  priceDrop: boolean
  /** Sólo los que están baratos contra autos iguales. */
  opportunity: boolean
  /** Cuánto respalda la comparación a la oportunidad: el filtro de la página de oportunidades. */
  tier: PublicCarTier | ''
  /** Saca los avisos donde el vendedor declara deuda, choque, recupero o papeles. */
  noRisk: boolean
  /** Sólo los que piden lo mismo o menos que lo que pagaría una automotora (classes/autos/dealerOffer.ts). */
  dealerBelow: boolean
  /** Publicados en los últimos N días (la primera vez que los vimos). */
  sinceDays: number | null
  /** Con qué kilómetros por año y qué cobertura se mira el costo de tenerlo (utils/carOwnership.ts). */
  costKm: CarCostKm
  cover: PublicCarCover
  /** Topes en pesos: costo de bolsillo por mes y patente por año. */
  costMax: number | null
  patenteMax: number | null
  sort: CarSort
  page: number
}

export interface CarFacet {
  slug: string
  name: string
  count: number
}

/** Un auto de la lista o de su ficha; con `closed` si ya no se ofrece (docs/app/AVISOS_VENDIDOS.md). */
export type CarListing = PublicCarListing & MaybeClosed

export interface CarsResponse {
  generatedAt: string
  usdUyu: number
  total: number
  page: number
  perPage: number
  items: CarListing[]
  facets: {
    brands: CarFacet[]
    models: CarFacet[]
    departments: CarFacet[]
    sources: CarFacet[]
    bodies: CarFacet[]
    sizes?: CarFacet[]
    saleSpeeds?: CarFacet[]
    partsEases?: CarFacet[]
    partsCosts?: CarFacet[]
    ratings?: CarFacet[]
    claims?: CarFacet[]
  }
  /** Los 0 km que hay para sumar; null si todavía no se publicó ninguno. */
  newCars?: Pick<PublicCarNewCatalogMeta, 'listings' | 'lastReadAt'> | null
  /** El seguro de híbridos y eléctricos contra la nafta: sólo si se filtran los híbridos, que es donde se lee. */
  insuranceFuel?: PublicCarCostBase['insuranceFuel']
  coverage: Pick<
    PublicCarCatalogMeta,
    | 'listings'
    | 'lastReadAt'
    | 'lastFullReadAt'
    | 'reportedTotal'
    | 'opportunities'
    | 'models'
    | 'sources'
  >
  /** Sólo en `/api/cars/vendidos`. */
  closed?: ClosedFacets
}

export interface CarDetailResponse {
  car: CarListing
  cohort: PublicCarMarketRow | null
  market: { slug: string; brand: string; model: string; listings: number } | null
  similar: PublicCarListing[]
  opportunity: PublicCarOpportunityItem | null
  /** Cómo cambió el precio de ESTE aviso desde que lo medimos (`carlistings.priceHistory`, que se
   * actualiza cada hora). No es el nivel del modelo, que se mueve también cuando cambia qué autos
   * hay publicados — eso lo cuenta /evolucion-precio-autos-usados-uruguay. */
  priceHistory: PriceHistorySeries | null
  /** "¿Vale lo que piden?": posición, elecciones, depreciación y costos (utils/carInsight.ts). */
  insight: CarInsight | null
  /** Wikipedia y videos del modelo (currency-autos-models); null si todavía no se leyó. */
  modelInfo: PublicCarModelInfo | null
  /** Campañas de retiro y service del modelo (currency-autos-care). */
  care?: PublicCarCare | null
  /** Lo leído de su ficha si es un aviso de Facebook (docs/app/FB_FOTOS.md); null en otro caso. */
  facebook?: FacebookItemView | null
  /** Lo que escribió el vendedor (docs/app/DESCRIPCIONES.md); el de un aviso de Facebook viene en `facebook`. */
  description?: string | null
}

export interface CarMarketResponse {
  market: PublicCarMarketSnapshot
  /** Los primeros avisos, en el orden del directorio. */
  listings: PublicCarListing[]
  /** El más barato, el de menos kilómetros y el más nuevo. */
  picks: CarModelPick[]
  related: CarModelRelated
  opportunities: PublicCarOpportunityItem[]
  indexable: boolean
  modelInfo: PublicCarModelInfo | null
  /** Campañas de retiro y service del modelo (currency-autos-care). */
  care?: PublicCarCare | null
}

/**
 * Los filtros sobre el aviso mismo que comparten las listas de oportunidades y de autos con deuda:
 * las dos son listas de avisos (`subject`) con algo encima, y una persona que filtra por consumo en
 * una espera poder hacerlo en la otra.
 */
export interface CarSubjectFilters {
  priceMax: number | null
  yearMin: number | null
  kmMax: number | null
  /** Uno o varios, como en el directorio. */
  fuel: PublicCarFuel[]
  transmission: PublicCarTransmission | ''
  /** Carrocería: sedán, SUV, pick-up… Ver CAR_BODY_TYPES. */
  body: PublicCarBodyType | ''
  /** Consumo máximo en litros cada 100 km, del aviso o estimado por modelo. */
  l100Max: number | null
  department: string
  seller: PublicCarSeller | ''
}

/** Los mismos filtros como los tiene un formulario: todo texto. */
export type CarSubjectDraft = { [K in keyof CarSubjectFilters]: string }

export interface CarOpportunityQuery extends CarSubjectFilters {
  tier: PublicCarTier | ''
  brand: string
  sort: CarOpportunitySort
  page: number
}

export interface CarOpportunitiesResponse {
  generatedAt: string
  usdUyu: number
  policy: PublicCarOpportunitySnapshot['policy']
  stats: PublicCarOpportunitySnapshot['stats']
  total: number
  page: number
  perPage: number
  items: PublicCarOpportunityItem[]
  brands: CarFacet[]
  departments: string[]
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function text(value: unknown, max = 60): string {
  const first = Array.isArray(value) ? value[0] : value
  // Una consulta ya normalizada trae números: `carsQueryWithout` la vuelve a pasar por acá y, sin esto,
  // quitar un chip borraba también el precio, el año y los kilómetros.
  if (typeof first === 'number') return Number.isFinite(first) ? String(first) : ''
  return typeof first === 'string' ? first.trim().slice(0, max) : ''
}

function integer(value: unknown, min: number, max: number): number | null {
  // "15.000", "US$ 15.000" and "15 000" are how people write an amount here; a strict digits-only
  // parse silently ignored the budget of anyone who typed the thousands separator.
  const raw = text(value, 20)
    .replace(/u\$s|us\$|usd|\$/gi, '')
    .replace(/[.,\s]/g, '')
  if (!/^\d+$/.test(raw)) return null
  const number = Number(raw)
  return number >= min && number <= max ? number : null
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | '' {
  const raw = text(value)
  return (allowed as readonly string[]).includes(raw) ? (raw as T) : ''
}

/**
 * Una lista de la URL: `fuel=electrico,hibrido` o `fuel=electrico&fuel=hibrido`. Sólo valores
 * conocidos, sin repetir y en el orden de `allowed`, así dos URLs con la misma elección dan la
 * misma consulta (y la misma clave de caché).
 */
function listOf<T extends string>(value: unknown, allowed: readonly T[]): T[] {
  const raw = (Array.isArray(value) ? value : [value])
    .filter((item): item is string => typeof item === 'string')
    .join(',')
    .slice(0, 300)
    .split(',')
    .map(item => item.trim())
  return allowed.filter(item => raw.includes(item))
}

/** Un interruptor de la URL: sólo "1" lo prende, para que `?priceDrop=0` no encienda nada. */
function flag(value: unknown): boolean {
  return text(value, 4) === '1'
}

/** Mercado Libre lista la misma marca con dos nombres: quien busca BYD busca las dos. */
const SAME_BRAND: Readonly<Record<string, string>> = { 'byd-auto': 'byd' }
export const carBrandSlug = (slug: string): string => SAME_BRAND[slug] ?? slug
const carBrandSlugs = (slug: string): string[] => [
  slug,
  ...Object.keys(SAME_BRAND).filter(other => SAME_BRAND[other] === slug),
]

const slugParam = (value: unknown): string => {
  const raw = text(value, 80)
  return SLUG.test(raw) ? raw : ''
}

/**
 * Lo que una búsqueda de 0 km no conserva: son datos de un usado (kilómetros, deudas, velocidad de
 * venta, automotora) o que no separan a un 0 km de otro (el año). Un filtro que nadie puede cumplir
 * dejaría la lista vacía sin decir por qué.
 */
const NEW_CAR_QUERY: Partial<CarsQuery> = {
  yearMin: null,
  yearMax: null,
  kmMax: null,
  sale: [],
  source: '',
  opportunity: false,
  tier: '',
  noRisk: false,
  dealerBelow: false,
}

export function normalizeCarsQuery(input: Record<string, unknown>): CarsQuery {
  const query = anyCarsQuery(input)
  if (query.estado !== '0km') return query
  return {
    ...query,
    ...NEW_CAR_QUERY,
    sort: CAR_NEW_SORTS.includes(query.sort) ? query.sort : carsDefaultSort('0km'),
  }
}

function anyCarsQuery(input: Record<string, unknown>): CarsQuery {
  const estado = oneOf(input.estado, CAR_STATES)
  const [yearMin, yearMax] = orderedRange(
    integer(input.yearMin, 1950, 2100),
    integer(input.yearMax, 1950, 2100)
  )
  const [priceMin, priceMax] = orderedRange(
    integer(input.priceMin, 1, 1_000_000),
    integer(input.priceMax, 1, 1_000_000)
  )
  return {
    estado,
    q: text(input.q, 80),
    brand: carBrandSlug(slugParam(input.brand)),
    model: slugParam(input.model),
    yearMin,
    yearMax,
    kmMax: integer(input.kmMax, 1, 1_000_000),
    l100Max: integer(input.l100Max, 1, 30),
    autonomiaMin: integer(input.autonomiaMin, 50, 1_000),
    priceMin,
    priceMax,
    dice: listOf(input.dice, CAR_CLAIMS),
    entregaMax: integer(input.entregaMax, 1, ADVERT_ENTRY_MAX),
    fuel: listOf(input.fuel, CAR_FUELS),
    transmission: oneOf(input.transmission, CAR_TRANSMISSIONS),
    body: oneOf(input.body, CAR_BODY_TYPES),
    size: listOf(input.size, CAR_SIZES),
    sale: listOf(input.sale, CAR_SALE_SPEEDS),
    rep: listOf(input.rep, CAR_PARTS_EASES),
    repcosto: listOf(input.repcosto, CAR_PARTS_COSTS),
    puntaje: listOf(input.puntaje, CAR_REVIEW_BANDS),
    doors: integer(input.doors, 1, 9),
    color: oneOf(input.color, CAR_COLORS),
    department: oneOf(input.department, CAR_DEPARTMENTS),
    seller: oneOf(input.seller, CAR_SELLERS),
    source: oneOf(input.source, CAR_SOURCES_PUBLIC),
    priceDrop: flag(input.priceDrop),
    opportunity: flag(input.opportunity),
    tier: oneOf(input.tier, CAR_TIERS),
    noRisk: flag(input.noRisk),
    dealerBelow: flag(input.dealerBelow),
    sinceDays: integer(input.sinceDays, 1, 365),
    costKm: CAR_COST_KM.find(km => km === integer(input.costKm, 1, 100_000)) ?? CAR_COST_DEFAULT_KM,
    cover: oneOf(input.cover, CAR_COST_COVERS) || 'soa',
    costMax: integer(input.costMax, 1_000, 1_000_000),
    patenteMax: integer(input.patenteMax, 0, 2_000_000),
    sort: oneOf(input.sort, CAR_SORTS) || carsDefaultSort(estado),
    page: directoryPage(input.page),
  }
}

export function carsQueryParams(query: CarsQuery): Record<string, string> {
  const params: Record<string, string> = {}
  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === false) continue
    if (key === 'sort' && value === carsDefaultSort(query.estado)) continue
    if (key === 'costKm' && value === CAR_COST_DEFAULT_KM) continue
    if (key === 'cover' && value === 'soa') continue
    if (key === 'page' && value === 1) continue
    // Una lista viaja separada por coma; vacía, como un campo vacío, no viaja.
    const text = value === true ? '1' : String(value)
    if (text) params[key] = text
  }
  return params
}

/** Los parámetros de la página: los de la API sin `estado=0km`, que ya lo dice la dirección. */
export function carsPageParams(query: CarsQuery): Record<string, string> {
  const { estado, ...params } = carsQueryParams(query)
  return estado === 'todos' ? { estado, ...params } : params
}

/** Dónde vive una búsqueda: los 0 km tienen su página, los usados y «los dos», el directorio. */
export const carsLocation = (query: CarsQuery) => ({
  path: query.estado === '0km' ? CARS_NEW_PATH : CARS_PATH,
  query: carsPageParams(query),
})

export function carsFiltered(query: CarsQuery): boolean {
  return Object.keys(carsPageParams(query)).length > 0
}

/** La búsqueda sin sus filtros: conserva qué autos mira y el orden que la persona eligió. */
export const carsQueryCleared = (query: CarsQuery): CarsQuery =>
  normalizeCarsQuery({ estado: query.estado, sort: query.sort })

export function carsMatch(query: CarsQuery, now: Date, freshDays: number): Record<string, unknown> {
  const match: Record<string, unknown> = {
    lastSeen: { $gte: new Date(now.getTime() - freshDays * 86_400_000).toISOString() },
  }
  if (query.brand) {
    const slugs = carBrandSlugs(query.brand)
    match.brandSlug = slugs.length > 1 ? { $in: slugs } : query.brand
  }
  if (query.model) match.marketSlug = query.model
  if (query.yearMin !== null || query.yearMax !== null) {
    match.year = {
      ...(query.yearMin !== null ? { $gte: query.yearMin } : {}),
      ...(query.yearMax !== null ? { $lte: query.yearMax } : {}),
    }
  }
  if (query.kmMax !== null) match.km = { $ne: null, $lte: query.kmMax }
  if (query.l100Max !== null) match['fuelEconomy.litersPer100Km'] = { $lte: query.l100Max }
  if (query.autonomiaMin !== null) match['ev.range.km'] = { $gte: query.autonomiaMin }
  if (query.priceMin !== null || query.priceMax !== null) {
    match.priceUsd = {
      ...(query.priceMin !== null ? { $gte: query.priceMin } : {}),
      ...(query.priceMax !== null ? { $lte: query.priceMax } : {}),
    }
  }
  if (query.fuel.length) match.fuel = query.fuel.length === 1 ? query.fuel[0] : { $in: query.fuel }
  if (query.transmission) match.transmission = query.transmission
  if (query.body) match['body.type'] = query.body
  // Un aviso sin medidas no tiene tamaño, así que nunca cumple el filtro.
  if (query.size.length) match['size.type'] = { $in: query.size }
  // Lo mismo con la velocidad de venta: sin modelo ni marca medidos no hay estimación.
  if (query.sale.length) match['saleSpeed.tier'] = { $in: query.sale }
  // Y con los repuestos: un modelo-año sin medir no es «fácil» ni «difícil».
  if (query.rep.length) match['parts.ease'] = { $in: query.rep }
  if (query.repcosto.length) match['parts.cost'] = { $in: query.repcosto }
  if (query.puntaje.length) match['review.score'] = { $in: carReviewScoresIn(query.puntaje) }
  if (query.doors !== null) match.doors = query.doors
  if (query.color) match.color = query.color
  if (query.department) match.department = query.department
  if (query.seller) match.sellerType = query.seller
  if (query.source) match.source = query.source
  if (query.priceDrop) match.priceDrop = { $ne: null }
  if (query.opportunity) match.opportunity = { $ne: null }
  if (query.tier) match['opportunity.tier'] = query.tier
  // Sin riesgo declarado = el aviso no dice nada. La ausencia no es una afirmación de que el auto
  // esté limpio, sólo de que el vendedor no declaró nada; por eso el filtro se llama así.
  if (query.noRisk) match['risks.0'] = { $exists: false }
  // Lo que pide es igual o menor que el punto medio de lo que pagaría una automotora: el mismo
  // escalón «debajo» que filtra la mesa de contactos.
  if (query.dealerBelow) match['dealerOffer.fit'] = 'debajo'
  if (query.sinceDays !== null)
    match.firstSeen = { $gte: new Date(now.getTime() - query.sinceDays * 86_400_000).toISOString() }
  if (query.patenteMax !== null) match['ownership.patente.annualUyu'] = { $lte: query.patenteMax }
  if (query.costMax !== null) match[carCostField(query)] = { $lte: query.costMax }
  const advert = advertFactsMatch(query.dice, query.entregaMax)
  if (advert.length) match.$and = advert
  const text = carTitleText(query)
  if (text) match.title = { $regex: allWordsPattern(text), $options: 'i' }
  return match
}

/**
 * El texto que se busca en el título. En la página de autos 0 km, «0km» describe la página y no el
 * aviso: «byd 0km» no encontraba ningún BYD, porque casi ningún título lo dice (27/12/2026).
 */
export function carTitleText(query: Pick<CarsQuery, 'q' | 'estado'>): string {
  if (query.estado !== '0km') return query.q
  return query.q
    .replace(/(^|[^\p{L}\p{N}])(?:0|o|cero)[\s-]*(?:kms?|kil[oó]metros?)(?![\p{L}\p{N}])/giu, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

export const carsCostPreference = (
  query: Pick<CarsQuery, 'costKm' | 'cover'>
): CarCostPreference => ({ km: query.costKm, cover: query.cover })

/** El costo mensual precalculado para los kilómetros y la cobertura de la consulta. */
export const carCostField = (query: Pick<CarsQuery, 'costKm' | 'cover'>): string =>
  `ownership.monthly.${carMonthlyKey(carsCostPreference(query))}`

/** Si el seguro y los km elegidos deciden qué avisos hay o su orden, y no sólo la cifra de cada tarjeta. */
export const carCostsShapeList = (query: Pick<CarsQuery, 'sort' | 'costMax'>): boolean =>
  query.sort === 'cost_asc' || query.costMax !== null

/** La búsqueda sin su página: dos consultas con la misma clave traen los mismos avisos en el mismo orden. */
export const carsListKey = (query: CarsQuery): string =>
  JSON.stringify(
    carsQueryParams({
      ...query,
      ...(carCostsShapeList(query)
        ? {}
        : { cover: CAR_COST_DEFAULT.cover, costKm: CAR_COST_DEFAULT.km }),
      page: 1,
    })
  )

/**
 * Los órdenes por un dato que un aviso puede no tener: la API deja afuera los que no lo tienen, porque
 * en un orden ascendente un hueco iría primero.
 */
export function carsSortField(query: Pick<CarsQuery, 'sort' | 'costKm' | 'cover'>): string | null {
  if (query.sort === 'km_asc') return 'km'
  if (query.sort === 'consumption_asc') return 'fuelEconomy.litersPer100Km'
  if (query.sort === 'range_desc') return 'ev.range.km'
  if (query.sort === 'cost_asc') return carCostField(query)
  if (query.sort === 'patente_asc') return 'ownership.patente.annualUyu'
  if (query.sort === 'dealer_gap') return 'dealerOffer.gap'
  if (query.sort === 'sale_fast') return 'saleSpeed.share'
  if (query.sort === 'parts_easy') return 'parts.easeRank'
  if (query.sort === 'parts_cheap') return 'parts.costIndex'
  if (query.sort === 'rating') return 'review.score'
  return null
}

export function carsSort(
  query: Pick<CarsQuery, 'sort' | 'costKm' | 'cover'>
): Record<string, 1 | -1> {
  const { sort } = query
  if (sort === 'km_asc') return { km: 1, key: 1 }
  // De mayor a menor: primero los que más rápido se van.
  if (sort === 'sale_fast') return { 'saleSpeed.share': -1, priceUsd: 1, key: 1 }
  if (sort === 'range_desc') return { 'ev.range.km': -1, priceUsd: 1, key: 1 }
  // Los repuestos más fáciles primero; a igual facilidad, los más baratos.
  if (sort === 'parts_easy')
    return { 'parts.easeRank': -1, 'parts.costIndex': 1, priceUsd: 1, key: 1 }
  // A igual puntaje, el que lo saca de más personas.
  if (sort === 'rating') return { 'review.score': -1, 'review.people': -1, priceUsd: 1, key: 1 }
  const field = carsSortField(query)
  if (field) return { [field]: 1, priceUsd: 1, key: 1 }
  if (sort === 'price_asc') return { priceUsd: 1, key: 1 }
  if (sort === 'price_desc') return { priceUsd: -1, key: 1 }
  if (sort === 'year_desc') return { year: -1, priceUsd: 1, key: 1 }
  // Descendente: un aviso sin veredicto (null) queda detrás de todos, y ahí manda la fecha. El nivel
  // ordena por su nombre: 'strict' va antes que 'exploratory' (cars.test.ts lo fija).
  if (sort === 'opportunity')
    return { 'opportunity.tier': -1, 'opportunity.gap': -1, firstSeen: -1, key: 1 }
  return { firstSeen: -1, key: 1 }
}

export const carKeyValid = (key: string): boolean =>
  /^(?:ml-MLU\d{6,14}|fb-\d{6,20}|(?:clasiautos|julio|sda|carper|fidocar|carone|motorlider|duenodirecto)-\d{1,12}|(?:oficial|conce)-[a-z0-9-]{3,90})$/.test(
    key
  )
export const carMarketSlugValid = (value: string): boolean => value.length <= 80 && SLUG.test(value)
/** Quién publica el aviso: de la web de una marca o concesionaria se dice cuál. */
export const carSourceLabel = (
  car: Pick<PublicCarListing, 'source' | 'sourceName' | 'dealerName'>
): string =>
  (car.source === 'marca' || car.source === 'concesionaria') && car.dealerName
    ? car.dealerName
    : car.sourceName
/** El año, o nada si el sitio no lo dice (un 0 km de la web de una marca). */
export const carYearText = (car: Pick<PublicCarListing, 'year' | 'yearInferred'>): string | null =>
  car.yearInferred ? null : String(car.year)
export const carPath = (key: string): string => `${CARS_PATH}/${key}`
export const carMarketPath = (marketSlug: string): string => `${CARS_PATH}/precios/${marketSlug}`

export function normalizeCarSubjectFilters(input: Record<string, unknown>): CarSubjectFilters {
  return {
    priceMax: integer(input.priceMax, 1, 1_000_000),
    yearMin: integer(input.yearMin, 1950, 2100),
    kmMax: integer(input.kmMax, 1, 1_000_000),
    fuel: listOf(input.fuel, CAR_FUELS),
    transmission: oneOf(input.transmission, CAR_TRANSMISSIONS),
    body: oneOf(input.body, CAR_BODY_TYPES),
    l100Max: integer(input.l100Max, 1, 30),
    department: oneOf(input.department, CAR_DEPARTMENTS),
    seller: oneOf(input.seller, CAR_SELLERS),
  }
}

export const carSubjectDraft = (filters: CarSubjectFilters): CarSubjectDraft => ({
  priceMax: filters.priceMax?.toString() ?? '',
  yearMin: filters.yearMin?.toString() ?? '',
  kmMax: filters.kmMax?.toString() ?? '',
  fuel: filters.fuel.join(','),
  transmission: filters.transmission,
  body: filters.body,
  l100Max: filters.l100Max?.toString() ?? '',
  department: filters.department,
  seller: filters.seller,
})

/** Si un aviso pasa los filtros. Sin el dato (km, consumo) nunca cumple un tope. */
export function carSubjectMatches(subject: PublicCarListing, filters: CarSubjectFilters): boolean {
  if (filters.priceMax !== null && subject.priceUsd > filters.priceMax) return false
  if (filters.yearMin !== null && subject.year < filters.yearMin) return false
  if (filters.kmMax !== null && (subject.km === null || subject.km > filters.kmMax)) return false
  if (filters.fuel.length && !(subject.fuel && filters.fuel.includes(subject.fuel))) return false
  if (filters.transmission && subject.transmission !== filters.transmission) return false
  if (filters.body && subject.body?.type !== filters.body) return false
  if (
    filters.l100Max !== null &&
    (subject.fuelEconomy == null || subject.fuelEconomy.litersPer100Km > filters.l100Max)
  )
    return false
  if (filters.department && subject.department !== filters.department) return false
  if (filters.seller && subject.sellerType !== filters.seller) return false
  return true
}

/** Lo que no tiene el dato (km, consumo) va al final en cualquier orden. */
const lastIfMissing = (a: number | null | undefined, b: number | null | undefined): number =>
  a == null ? (b == null ? 0 : 1) : b == null ? -1 : 0

/**
 * El orden por un dato del aviso. Devuelve 0 para el orden propio de cada lista ("gap"), que lo
 * resuelve quien llama.
 */
export function carSubjectOrder(sort: string, a: PublicCarListing, b: PublicCarListing): number {
  if (sort === 'price_asc') return a.priceUsd - b.priceUsd
  if (sort === 'year_desc') return b.year - a.year
  if (sort === 'km_asc') return lastIfMissing(a.km, b.km) || (a.km ?? 0) - (b.km ?? 0)
  if (sort === 'consumption_asc') {
    const left = a.fuelEconomy?.litersPer100Km
    const right = b.fuelEconomy?.litersPer100Km
    return lastIfMissing(left, right) || (left ?? 0) - (right ?? 0)
  }
  return 0
}

export function normalizeCarOpportunityQuery(input: Record<string, unknown>): CarOpportunityQuery {
  return {
    tier: oneOf(input.tier, CAR_TIERS),
    brand: slugParam(input.brand),
    ...normalizeCarSubjectFilters(input),
    sort: oneOf(input.sort, CAR_OPPORTUNITY_SORTS) || 'gap',
    page: directoryPage(input.page),
  }
}

export function carOpportunityQueryParams(query: CarOpportunityQuery): Record<string, string> {
  const params: Record<string, string> = {}
  for (const [key, value] of Object.entries(query)) {
    if (value === null || (key === 'page' && value === 1)) continue
    if (key === 'sort' && value === 'gap') continue
    // Una lista vacía (`fuel: []`) da '' y no viaja.
    const text = String(value)
    if (text) params[key] = text
  }
  return params
}

function opportunityOrder(
  sort: CarOpportunitySort,
  a: PublicCarOpportunityItem,
  b: PublicCarOpportunityItem
): number {
  if (sort !== 'gap') return carSubjectOrder(sort, a.subject, b.subject) || b.gap - a.gap
  return (a.tier === b.tier ? 0 : a.tier === 'strict' ? -1 : 1) || b.gap - a.gap
}

export function queryCarOpportunities(
  snapshot: PublicCarOpportunitySnapshot,
  input: Record<string, unknown>,
  now = new Date()
): CarOpportunitiesResponse {
  const query = normalizeCarOpportunityQuery(input)
  const cutoff = now.getTime() - CAR_OPPORTUNITY_FRESH_DAYS * 86_400_000
  // The API retires stale adverts itself: a failed job must not keep showing sold cars as deals.
  const fresh = snapshot.items.filter(entry => Date.parse(entry.subject.lastSeen) >= cutoff)
  const brands = new Map<string, CarFacet>()
  for (const entry of fresh) {
    const facet = brands.get(entry.subject.brandSlug) ?? {
      slug: entry.subject.brandSlug,
      name: entry.subject.brand,
      count: 0,
    }
    facet.count++
    brands.set(facet.slug, facet)
  }
  const filtered = fresh
    .filter(entry => !query.tier || entry.tier === query.tier)
    .filter(entry => !query.brand || entry.subject.brandSlug === query.brand)
    .filter(entry => carSubjectMatches(entry.subject, query))
    .sort(
      (a, b) => opportunityOrder(query.sort, a, b) || a.subject.key.localeCompare(b.subject.key)
    )
  const start = (query.page - 1) * CAR_OPPORTUNITIES_PER_PAGE
  return {
    generatedAt: snapshot.generatedAt,
    usdUyu: snapshot.usdUyu,
    policy: snapshot.policy,
    stats: snapshot.stats,
    total: filtered.length,
    page: query.page,
    perPage: CAR_OPPORTUNITIES_PER_PAGE,
    items: filtered.slice(start, start + CAR_OPPORTUNITIES_PER_PAGE),
    brands: [...brands.values()].sort((a, b) => b.count - a.count || a.slug.localeCompare(b.slug)),
    departments: [
      ...new Set(fresh.map(entry => entry.subject.department).filter((d): d is string => !!d)),
    ].sort((a, b) => a.localeCompare(b, 'es')),
  }
}

const grouped = (value: number): string =>
  Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.')
/**
 * El aviso con su año, una sola vez: la mitad de los títulos ya lo traen («Toyota Corolla XEi 2018»).
 */
export const carTitleWithYear = (car: { title: string; year: number }): string =>
  new RegExp(`(^|\\D)${car.year}(\\D|$)`).test(car.title) ? car.title : `${car.title} ${car.year}`

export const formatCarUsd = (value: number): string => `US$\u00A0${grouped(value)}`
export const formatCarKm = (km: number | null): string =>
  km === null ? 'km no informado' : `${grouped(km)}\u00A0km`
export const formatCarPrice = (car: Pick<PublicCarListing, 'price' | 'currency'>): string =>
  car.currency === 'USD' ? formatCarUsd(car.price) : `$\u00A0${grouped(car.price)}`
/**
 * When the advert states a cash price different from the number the portal lists, `price` is the
 * cash price and this says what the portal shows. The listed number is often the down payment
 * ("US$8990 y cuotas" under "US$12990 Contado"), and showing only it would sell a false bargain.
 */
export const carListedPriceNote = (
  car: Pick<PublicCarListing, 'listedPrice' | 'currency'>
): string | null =>
  car.listedPrice == null
    ? null
    : `Precio de contado que indica el aviso. En el portal figura ${formatCarPrice({ price: car.listedPrice, currency: car.currency })}.`
/** Qué quiere decir el «Desde» de la web de una marca. */
export const CAR_PRICE_FROM_NOTE =
  'Precio «desde» de la marca: puede cambiar con la versión, el color y la forma de pago.'
export const carPercent = (gap: number): string => `${Math.round(gap * 100)} %`

/**
 * "SUV o crossover" si lo dice el aviso; "≈ SUV o crossover" si sale de los demás avisos del mismo
 * modelo — el mismo signo que usa el consumo estimado, y por el mismo motivo.
 */
export const formatCarBody = (body: PublicCarBody | null | undefined): string | null =>
  body ? `${body.basis === 'advert' ? '' : '≈ '}${CAR_BODY_LABELS[body.type]}` : null

/** De dónde sale la carrocería, dicho entero. */
export const carBodySource = (body: PublicCarBody | null | undefined): string | null =>
  body
    ? body.basis === 'advert'
      ? 'Según el aviso.'
      : 'Estimada: es la carrocería que declaran los demás avisos del mismo modelo.'
    : null

/**
 * "14,3 km/L" si lo dice el aviso; "≈ 14,3 km/L" si es una estimación. Con `unit: 'per100'`, en
 * litros cada 100 km (la unidad en que el directorio mide y filtra). Ver utils/carEconomyUnits.ts.
 */
export function formatCarFuelEconomy(
  economy: PublicCarFuelEconomy | null | undefined,
  unit: CarEconomyUnit = DEFAULT_CAR_ECONOMY_UNIT
): string | null {
  if (!economy) return null
  const label = CAR_ECONOMY_UNIT_LABELS.fuel[unit].short
  return `${economy.basis === 'advert' ? '' : '≈ '}${formatEconomyNumber(economy.litersPer100Km, unit)} ${label}`
}

/** De dónde sale el número, dicho entero (utils/carEconomyUnits.ts). */
export function carFuelEconomySource(
  economy: PublicCarFuelEconomy | null | undefined,
  unit: CarEconomyUnit = DEFAULT_CAR_ECONOMY_UNIT
): string | null {
  return economy ? carFuelEconomySourceIn(economy, unit) : null
}
export const formatCarDate = (iso: string | null | undefined): string =>
  iso
    ? new Intl.DateTimeFormat('es-UY', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'America/Montevideo',
      }).format(new Date(iso))
    : '—'

/** Un filtro activo, como lo muestra la barra de chips arriba de los resultados. */
export interface CarFilterChip {
  /** Identidad estable para `:key`. */
  key: string
  /** Lo que el chip dice: ya lleva su contexto ("Desde 2015", no "2015"). */
  label: string
  /** Qué campos de la consulta limpia su cruz. Un rango se saca de a una punta. */
  keys: Array<keyof CarsQuery>
}

/**
 * Los filtros activos, en el orden en que la gente los piensa: qué auto, de qué
 * año, a qué precio, con cuántos kilómetros, y recién después el detalle.
 *
 * Las marcas y los modelos llegan como slug, así que el nombre lindo sale de las
 * facetas que devolvió la API. Si la faceta no está (la consulta filtra por una
 * marca que hoy no tiene avisos), el chip muestra el slug antes que desaparecer:
 * un filtro invisible es peor que uno mal escrito.
 */
export function carsFilterChips(
  query: CarsQuery,
  facets?: { brands?: CarFacet[]; models?: CarFacet[]; sources?: CarFacet[] },
  economyUnit: CarEconomyUnit = DEFAULT_CAR_ECONOMY_UNIT
): CarFilterChip[] {
  const chips: CarFilterChip[] = []
  const add = (key: string, label: string, keys: Array<keyof CarsQuery>) =>
    chips.push({ key, label, keys })
  const named = (list: CarFacet[] | undefined, slug: string) =>
    list?.find(item => item.slug === slug)?.name ?? slug

  if (query.q) add('q', `"${query.q}"`, ['q'])
  if (query.brand) add('brand', named(facets?.brands, query.brand), ['brand', 'model'])
  if (query.model) add('model', named(facets?.models, query.model), ['model'])
  if (query.body) add('body', CAR_BODY_LABELS[query.body], ['body'])
  if (query.size.length)
    add(
      'size',
      `Tamaño ${query.size.map(size => CAR_SIZE_LABELS[size].toLowerCase()).join(' o ')}`,
      ['size']
    )
  if (query.sale.length)
    add(
      'sale',
      `Venta ${query.sale.map(speed => CAR_SALE_SPEED_LABELS[speed].toLowerCase()).join(' o ')}`,
      ['sale']
    )
  if (query.rep.length)
    add(
      'rep',
      `Repuestos ${query.rep.map(ease => CAR_PARTS_EASE_LABELS[ease].toLowerCase()).join(' o ')}`,
      ['rep']
    )
  if (query.repcosto.length)
    add(
      'repcosto',
      `Repuestos ${query.repcosto.map(cost => CAR_PARTS_COST_CHIP[cost]).join(' o ')}`,
      ['repcosto']
    )
  if (query.puntaje.length)
    add(
      'puntaje',
      `Puntaje de dueños: ${query.puntaje.map(band => CAR_REVIEW_BAND_LABELS[band].toLowerCase()).join(' o ')}`,
      ['puntaje']
    )

  if (query.yearMin && query.yearMax)
    add('year', `${query.yearMin}–${query.yearMax}`, ['yearMin', 'yearMax'])
  else if (query.yearMin) add('yearMin', `Desde ${query.yearMin}`, ['yearMin'])
  else if (query.yearMax) add('yearMax', `Hasta ${query.yearMax}`, ['yearMax'])

  const usd = (value: number) => `US$ ${value.toLocaleString('es-UY')}`
  if (query.priceMin && query.priceMax)
    add('price', `${usd(query.priceMin)}–${usd(query.priceMax)}`, ['priceMin', 'priceMax'])
  else if (query.priceMin) add('priceMin', `Desde ${usd(query.priceMin)}`, ['priceMin'])
  else if (query.priceMax) add('priceMax', `Hasta ${usd(query.priceMax)}`, ['priceMax'])

  if (query.dice.length)
    add('dice', query.dice.map(claim => ADVERT_CLAIM_LABELS[claim]).join(' y '), ['dice'])
  if (query.entregaMax) add('entregaMax', advertEntryCapLabel(query.entregaMax), ['entregaMax'])
  if (query.kmMax) add('kmMax', `Hasta ${query.kmMax.toLocaleString('es-UY')} km`, ['kmMax'])
  if (query.l100Max) add('l100Max', economyCapLabel(query.l100Max, economyUnit), ['l100Max'])
  if (query.autonomiaMin)
    add('autonomiaMin', `Autonomía desde ${query.autonomiaMin} km`, ['autonomiaMin'])
  if (query.costMax) add('costMax', `Hasta ${formatCarUyu(query.costMax)} por mes`, ['costMax'])
  if (query.patenteMax !== null)
    add('patenteMax', carPatenteCapName(query.patenteMax), ['patenteMax'])
  if (query.cover !== 'soa') add('cover', `Con ${carCoverName(query.cover)}`, ['cover'])
  if (query.costKm !== CAR_COST_DEFAULT_KM)
    add('costKm', `${query.costKm.toLocaleString('es-UY')} km por año`, ['costKm'])
  // Un chip por la elección entera: «Eléctrico o Híbrido» se saca de una vez.
  if (query.fuel.length)
    add('fuel', query.fuel.map(fuel => CAR_FUEL_LABELS[fuel]).join(' o '), ['fuel'])
  if (query.transmission)
    add('transmission', CAR_TRANSMISSION_LABELS[query.transmission], ['transmission'])
  if (query.doors) add('doors', `${query.doors} puertas`, ['doors'])
  if (query.color) add('color', CAR_COLOR_LABELS[query.color] ?? query.color, ['color'])
  if (query.department) add('department', query.department, ['department'])
  if (query.seller) add('seller', CAR_SELLER_LABELS[query.seller], ['seller'])
  if (query.sinceDays)
    add('sinceDays', query.sinceDays === 1 ? 'Vistos hoy' : `Últimos ${query.sinceDays} días`, [
      'sinceDays',
    ])
  if (query.source) add('source', named(facets?.sources, query.source), ['source'])
  if (query.priceDrop) add('priceDrop', 'Bajó de precio', ['priceDrop'])
  if (query.opportunity) add('opportunity', 'Sólo oportunidades', ['opportunity'])
  if (query.tier) add('tier', CAR_TIER_LABELS[query.tier], ['tier'])
  if (query.noRisk) add('noRisk', 'Sin deuda ni choque declarados', ['noRisk'])
  if (query.dealerBelow) add('dealerBelow', CAR_DEALER_BELOW_LABEL, ['dealerBelow'])

  return chips
}

/**
 * La consulta sin esos campos. `sort` y `page` no son filtros: sacar un filtro
 * vuelve a la página 1, pero conserva el orden que la persona eligió.
 */
export function carsQueryWithout(query: CarsQuery, keys: Array<keyof CarsQuery>): CarsQuery {
  const next: Record<string, unknown> = { ...query }
  for (const key of keys) next[key] = ''
  // Los interruptores viajan como "1"; cualquier otra cosa los apaga, así que '' alcanza para
  // los tres tipos de campo y el normalizador vuelve a decidir la forma final.
  for (const key of CAR_SWITCHES) {
    if (!keys.includes(key)) next[key] = query[key] ? '1' : ''
  }
  return normalizeCarsQuery({ ...next, sort: query.sort, page: 1 })
}
