// /cortadoras-de-cesped-uruguay: tractores cortacésped, cortadoras de césped y robots publicados en
// Mercado Libre, Facebook Marketplace y tiendas uruguayas de jardín y herramientas.
//
// Lo escribe `sync_cortacesped.ts` (classes/cortacesped/) en la APP DB: una fila por aviso que la
// banda de precios aceptó (`cortacespedlistings`) y un documento por corrida (`cortacespedmetas`).
// Este archivo es la ÚNICA definición de qué cumple cada filtro: la ruta (`/api/cortacesped`) manda
// `cortacespedMatch` a Mongo y la vista previa de dev lo evalúa en memoria con el mismo evaluador de
// filtros que computadoras, así que la página de dev y la de producción no pueden divergir.
//
// `app/utils` es un espacio de auto-import plano: todo lleva el prefijo `cortacesped`/`CORTACESPED_`.
import {
  computerFacetPipeline,
  computerFacetRowsInMemory,
  computerFilterMatches,
  computerSortRows,
  type ComputerFacetRow,
} from './computadoras'
import type { ClosedFacets, MaybeClosed } from './closedScope'
import {
  multiFilterLabel,
  multiFilterLike,
  multiFilterList,
  multiFilterMatch,
  multiFilterOf,
} from './multiFilter'
import { orderedRange } from './orderedRange'
import { directoryPage } from './pageWithinResults'

export const CORTACESPED_PATH = '/cortadoras-de-cesped-uruguay'
/** El título de la lista: adonde se vuelve al filtrar o cambiar de página. */
export const CORTACESPED_ANCHOR = 'cc-resultados'
export const CORTACESPED_META_ID = 'cortadoras-de-cesped-uruguay'
export const CORTACESPED_PER_PAGE = 24
/** Si la corrida no dice su ventana de frescura (documento viejo), la del job. */
export const CORTACESPED_FRESH_DAYS_FALLBACK = 3

// ── Forma pública ──────────────────────────────────────────────────────────

export type CortacespedKind = 'tractor' | 'cortadora' | 'robot'
export type CortacespedMotor = 'nafta' | 'electrica' | 'bateria' | 'manual'
export type CortacespedSource = 'store' | 'mercadolibre' | 'facebook'

/** Una fila del directorio tal como la sirve la API (`CORTACESPED_ROW_PROJECTION`). */
export interface CortacespedPublicListing extends MaybeClosed {
  listingId: string
  kind: CortacespedKind
  variant: string
  variantLabel: string
  condition: 'new' | 'used'
  source: CortacespedSource
  sellerKey: string
  sellerName: string
  officialStore: boolean
  brand: string
  brandKey: string
  title: string
  url: string
  image: string | null
  price: number
  currency: 'UYU' | 'USD'
  priceUyu: number
  priceUsd: number
  listPrice: number | null
  discountPct: number | null
  location: string | null
  department: string | null
  freeShipping: boolean | null
  /** Facebook dijo pesos y el monto sólo cierra en dólares (classes/retail/fbCurrency.ts): el precio
   * está en dólares por deducción y la tarjeta lo dice. Ausente en filas guardadas antes del 19/12/2026. */
  currencyInferred?: boolean
  firstSeen: string
  lastSeen: string
  motor: CortacespedMotor | null
  hp: number | null
  cc: number | null
  watts: number | null
  volts: number | null
  cutCm: number | null
  collector: boolean
  selfPropelled: boolean
  mulching: boolean
  electricStart: boolean
  zeroTurn: boolean
  engineBrand: string | null
}

/** Los campos que viajan al navegador: nada de lo que el job guarda sólo para sí. */
export const CORTACESPED_ROW_PROJECTION: Readonly<Record<string, 0 | 1>> = Object.freeze({
  _id: 0,
  listingId: 1,
  kind: 1,
  variant: 1,
  variantLabel: 1,
  condition: 1,
  source: 1,
  sellerKey: 1,
  sellerName: 1,
  officialStore: 1,
  brand: 1,
  brandKey: 1,
  title: 1,
  url: 1,
  image: 1,
  price: 1,
  currency: 1,
  priceUyu: 1,
  priceUsd: 1,
  listPrice: 1,
  discountPct: 1,
  location: 1,
  department: 1,
  freeShipping: 1,
  currencyInferred: 1,
  firstSeen: 1,
  lastSeen: 1,
  motor: 1,
  hp: 1,
  cc: 1,
  watts: 1,
  volts: 1,
  cutCm: 1,
  collector: 1,
  selfPropelled: 1,
  mulching: 1,
  electricStart: 1,
  zeroTurn: 1,
  engineBrand: 1,
})

/** El precio típico de un tipo y motor, de lo que la página publica. Espejo de classes/cortacesped/types.ts. */
export interface CortacespedSummaryRow {
  kind: CortacespedKind
  variant: string
  label: string
  newMedianUyu: number | null
  newP25Uyu: number | null
  newP75Uyu: number | null
  newN: number
  usedMedianUyu: number | null
  usedP25Uyu: number | null
  usedP75Uyu: number | null
  usedN: number
}

export interface CortacespedRun {
  key: string
  ok: boolean
  listings: number
}

/** El documento de la última corrida, tal como lo guarda el job. */
export interface CortacespedMetaDoc {
  key: string
  generatedAt: string
  usdUyu: number
  listings: number
  counts: Partial<Record<'store' | 'mercadolibre' | 'facebook' | 'new' | 'used', number>>
  runs: Array<CortacespedRun & { note?: string }>
  summary: CortacespedSummaryRow[]
  uncovered: string[]
  freshDays: number
}

/** Lo que la página necesita de la corrida: sin las notas internas de cada fuente. */
export interface CortacespedCoverage {
  generatedAt: string
  usdUyu: number
  listings: number
  counts: CortacespedMetaDoc['counts']
  runs: CortacespedRun[]
  summary: CortacespedSummaryRow[]
  freshDays: number
}

export function cortacespedCoverageOf(meta: CortacespedMetaDoc | null): CortacespedCoverage | null {
  if (!meta) return null
  return {
    generatedAt: meta.generatedAt,
    usdUyu: meta.usdUyu,
    listings: meta.listings,
    counts: meta.counts ?? {},
    runs: (meta.runs ?? []).map(run => ({ key: run.key, ok: run.ok, listings: run.listings })),
    summary: meta.summary ?? [],
    freshDays: meta.freshDays || CORTACESPED_FRESH_DAYS_FALLBACK,
  }
}

// ── Vocabulario ────────────────────────────────────────────────────────────

export const CORTACESPED_KIND_LABEL: Readonly<Record<CortacespedKind, string>> = Object.freeze({
  tractor: 'Tractor cortacésped',
  cortadora: 'Cortadora de césped',
  robot: 'Robot cortacésped',
})
/** El plural, para el título de la lista y los chips. */
/** El ícono de cada tipo: botones de tipo, tarjeta sin foto y vista rápida. */
export const CORTACESPED_KIND_ICON: Readonly<Record<CortacespedKind, string>> = Object.freeze({
  cortadora: 'mdi-mower',
  tractor: 'mdi-tractor-variant',
  robot: 'mdi-robot-mower-outline',
})

export const CORTACESPED_KIND_PLURAL: Readonly<Record<CortacespedKind, string>> = Object.freeze({
  tractor: 'Tractores cortacésped',
  cortadora: 'Cortadoras de césped',
  robot: 'Robots cortacésped',
})
/** Para los tres botones de tipo, que en el teléfono entran en un renglón. */
export const CORTACESPED_KIND_SHORT: Readonly<Record<CortacespedKind, string>> = Object.freeze({
  tractor: 'Tractores',
  cortadora: 'Cortadoras',
  robot: 'Robots',
})
export const CORTACESPED_KINDS: readonly CortacespedKind[] = Object.freeze([
  'cortadora',
  'tractor',
  'robot',
])

export const CORTACESPED_MOTOR_LABEL: Readonly<Record<CortacespedMotor, string>> = Object.freeze({
  nafta: 'A nafta',
  electrica: 'Eléctrica con cable',
  bateria: 'A batería',
  manual: 'Manual (helicoidal)',
})
export const CORTACESPED_MOTORS: readonly CortacespedMotor[] = Object.freeze([
  'nafta',
  'electrica',
  'bateria',
  'manual',
])

export const CORTACESPED_SOURCE_LABEL: Readonly<Record<CortacespedSource, string>> = Object.freeze({
  store: 'Tienda',
  mercadolibre: 'Mercado Libre',
  facebook: 'Facebook Marketplace',
})
export const CORTACESPED_CONDITION_LABEL: Readonly<Record<string, string>> = Object.freeze({
  nuevo: 'Nuevas',
  usado: 'Usadas',
})
/** En la URL la fuente se escribe en español; en la base, como la guarda el lector compartido. */
const SOURCE_BY_PARAM: Readonly<Record<string, CortacespedSource>> = Object.freeze({
  tienda: 'store',
  mercadolibre: 'mercadolibre',
  facebook: 'facebook',
})
const PARAM_BY_SOURCE: Readonly<Record<CortacespedSource, string>> = Object.freeze({
  store: 'tienda',
  mercadolibre: 'mercadolibre',
  facebook: 'facebook',
})

/**
 * El ancho de corte en cuatro tramos, como se elige una máquina: el robot y la eléctrica chica para
 * un patio, la de empuje de todos los días, la grande a nafta y el tractor. Los huecos (35–36,
 * 45–46, 60–61) son a propósito: ningún fabricante hace cortes con decimales ahí.
 */
export const CORTACESPED_CUT_RANGES = Object.freeze({
  chico: { label: 'Hasta 35 cm', min: null, max: 35 },
  medio: { label: 'De 36 a 45 cm', min: 36, max: 45 },
  grande: { label: 'De 46 a 60 cm', min: 46, max: 60 },
  tractor: { label: '61 cm o más', min: 61, max: null },
} as const)
export type CortacespedCutRange = keyof typeof CORTACESPED_CUT_RANGES

/** «Potencia mínima» en caballos: lo que separa una de empuje chica, una grande y un tractor. */
export const CORTACESPED_HP_STEPS = Object.freeze([4, 6, 15, 20] as const)
export const CORTACESPED_SINCE_STEPS = Object.freeze([1, 3, 7, 30] as const)

export type CortacespedSort =
  'precio_asc' | 'precio_desc' | 'recientes' | 'corte' | 'potencia' | 'descuento'

export const CORTACESPED_SORT_ITEMS: ReadonlyArray<{
  title: string
  value: CortacespedSort
  short: string
}> = Object.freeze([
  { title: 'Menor precio', value: 'precio_asc', short: 'Menor precio' },
  { title: 'Mayor precio', value: 'precio_desc', short: 'Mayor precio' },
  { title: 'Más recientes', value: 'recientes', short: 'Más recientes' },
  { title: 'Mayor ancho de corte', value: 'corte', short: 'Más corte' },
  { title: 'Más potencia', value: 'potencia', short: 'Más potencia' },
  { title: 'Mayor descuento', value: 'descuento', short: 'Más descuento' },
])
const SORTS = new Set<string>(CORTACESPED_SORT_ITEMS.map(item => item.value))
export const CORTACESPED_DEFAULT_SORT: CortacespedSort = 'precio_asc'
/**
 * What this directory's analytics may say besides the name of a filter: only options of fixed lists
 * that the query itself checks against (`utils/directoryFilterTracking.ts`). Brands, models, prices,
 * places and text travel without a value. Keyed by URL parameter.
 */
export const CORTACESPED_TRACKED_VALUES: Readonly<Record<string, readonly string[]>> = {
  tipo: CORTACESPED_KINDS,
  motor: CORTACESPED_MOTORS,
  estado: ['nuevo', 'usado'],
  corte: Object.keys(CORTACESPED_CUT_RANGES),
  hpMin: CORTACESPED_HP_STEPS.map(String),
  fuente: ['tienda', 'mercadolibre', 'facebook'],
  dias: CORTACESPED_SINCE_STEPS.map(String),
}
/** Every order of the «Ordenar» menu. */
export const CORTACESPED_TRACKED_SORTS: readonly string[] = CORTACESPED_SORT_ITEMS.map(
  item => item.value
)

// ── Consulta ───────────────────────────────────────────────────────────────

/**
 * Los filtros de lista: uno o varios valores separados por coma (`marca=honda,stihl`,
 * utils/multiFilter.ts). Un solo valor es la misma URL de siempre.
 */
export const CORTACESPED_MULTI_KEYS = Object.freeze([
  'tipo',
  'motor',
  'estado',
  'marca',
  'corte',
  'motorMarca',
  'fuente',
  'vendedor',
  'departamento',
] as const)

export interface CortacespedQuery {
  q: string
  tipo: string
  motor: string
  estado: string
  /** `brandKey` de la marca. */
  marca: string
  precioMinUsd: number | null
  precioMaxUsd: number | null
  corte: string
  hpMin: number | null
  recolector: boolean
  autopropulsada: boolean
  mulching: boolean
  arranque: boolean
  giroCero: boolean
  /** Marca del motor (Briggs & Stratton, Honda…), tal como la guarda el job. */
  motorMarca: string
  fuente: string
  /** `sellerKey`: una tienda en particular. */
  vendedor: string
  departamento: string
  conFoto: boolean
  descuento: boolean
  envioGratis: boolean
  dias: number | null
  orden: CortacespedSort
  pagina: number
}

export type CortacespedQueryKey = keyof CortacespedQuery

const first = (value: unknown): unknown => (Array.isArray(value) ? value[0] : value)
const text = (value: unknown, max = 80): string => {
  const raw = first(value)
  return typeof raw === 'string' ? raw.trim().slice(0, max) : ''
}
const SLUG_RE = /^[\p{L}\p{N} .&+:_-]{1,80}$/u
const flag = (value: unknown): boolean => {
  const raw = text(value, 5)
  return raw === '1' || raw === 'true'
}
const positive = (value: unknown, max: number): number | null => {
  const raw = text(value, 12).replace(/[.\s]/g, '').replace(',', '.')
  if (!raw) return null
  const number = Number(raw)
  return Number.isFinite(number) && number > 0 ? Math.min(Math.round(number), max) : null
}

export function cortacespedNormalizeQuery(raw: Record<string, unknown>): CortacespedQuery {
  const orden = text(raw.orden, 16)
  const pagina = directoryPage(raw.pagina)
  const [precioMinUsd, precioMaxUsd] = orderedRange(
    positive(raw.precioMinUsd, 100_000),
    positive(raw.precioMaxUsd, 100_000)
  )
  const hp = positive(raw.hpMin, 60)
  const dias = positive(raw.dias, 60)
  return {
    q: text(raw.q, 80),
    tipo: multiFilterOf(raw.tipo, CORTACESPED_KINDS),
    motor: multiFilterOf(raw.motor, CORTACESPED_MOTORS),
    estado: multiFilterOf(raw.estado, Object.keys(CORTACESPED_CONDITION_LABEL)),
    marca: multiFilterLike(raw.marca, SLUG_RE, true),
    precioMinUsd,
    precioMaxUsd,
    corte: multiFilterOf(raw.corte, Object.keys(CORTACESPED_CUT_RANGES)),
    hpMin: hp != null && (CORTACESPED_HP_STEPS as readonly number[]).includes(hp) ? hp : null,
    recolector: flag(raw.recolector),
    autopropulsada: flag(raw.autopropulsada),
    mulching: flag(raw.mulching),
    arranque: flag(raw.arranque),
    giroCero: flag(raw.giroCero),
    motorMarca: multiFilterLike(raw.motorMarca, SLUG_RE),
    fuente: multiFilterOf(raw.fuente, Object.keys(SOURCE_BY_PARAM)),
    vendedor: multiFilterLike(raw.vendedor, SLUG_RE, true),
    departamento: multiFilterLike(raw.departamento, SLUG_RE),
    conFoto: flag(raw.conFoto),
    descuento: flag(raw.descuento),
    envioGratis: flag(raw.envioGratis),
    dias:
      dias != null && (CORTACESPED_SINCE_STEPS as readonly number[]).includes(dias) ? dias : null,
    orden: SORTS.has(orden) ? (orden as CortacespedSort) : CORTACESPED_DEFAULT_SORT,
    pagina,
  }
}

/** La consulta como parámetros de URL: sólo lo que difiere de la vista por defecto. */
export function cortacespedQueryParams(query: CortacespedQuery): Record<string, string> {
  const params: Record<string, string> = {}
  const put = (name: string, value: string | number | null | boolean) => {
    if (value === null || value === '' || value === false) return
    params[name] = value === true ? '1' : String(value)
  }
  put('q', query.q)
  put('tipo', query.tipo)
  put('motor', query.motor)
  put('estado', query.estado)
  put('marca', query.marca)
  put('precioMinUsd', query.precioMinUsd)
  put('precioMaxUsd', query.precioMaxUsd)
  put('corte', query.corte)
  put('hpMin', query.hpMin)
  put('recolector', query.recolector)
  put('autopropulsada', query.autopropulsada)
  put('mulching', query.mulching)
  put('arranque', query.arranque)
  put('giroCero', query.giroCero)
  put('motorMarca', query.motorMarca)
  put('fuente', query.fuente)
  put('vendedor', query.vendedor)
  put('departamento', query.departamento)
  put('conFoto', query.conFoto)
  put('descuento', query.descuento)
  put('envioGratis', query.envioGratis)
  put('dias', query.dias)
  if (query.orden !== CORTACESPED_DEFAULT_SORT) params.orden = query.orden
  if (query.pagina > 1) params.pagina = String(query.pagina)
  return params
}

/** ¿Hay algún filtro puesto? Decide el `robots`: sólo la URL base se indexa. El orden no cuenta. */
export function cortacespedFiltered(query: CortacespedQuery): boolean {
  return Object.keys(cortacespedQueryParams(query)).some(name => name !== 'orden')
}

const EMPTY_QUERY = cortacespedNormalizeQuery({})

/** Saca uno o varios filtros sin tocar el resto (los chips). Siempre vuelve a la página 1. */
export function cortacespedQueryWithout(
  query: CortacespedQuery,
  keys: readonly CortacespedQueryKey[]
): CortacespedQuery {
  const next: CortacespedQuery = { ...query, pagina: 1 }
  for (const key of keys) {
    // La vista por defecto de cada campo es su valor en la consulta vacía.
    ;(next as unknown as Record<string, unknown>)[key] = (
      EMPTY_QUERY as unknown as Record<string, unknown>
    )[key]
  }
  return next
}

// ── Etiquetas ──────────────────────────────────────────────────────────────

export function cortacespedUsd(value: number): string {
  return `US$\u00A0${Math.round(value).toLocaleString('es-UY')}`
}

export function cortacespedMoney(value: number, currency: 'UYU' | 'USD'): string {
  const amount = Math.round(value).toLocaleString('es-UY')
  return currency === 'USD' ? `US$\u00A0${amount}` : `$\u00A0${amount}`
}

export function cortacespedLongDate(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Montevideo',
  })
}

/** «Tractores cortacésped», «Cortadoras a batería»: el rótulo de la lista. */
export function cortacespedListLabel(query: Pick<CortacespedQuery, 'tipo' | 'motor'>): string {
  const kind = query.tipo
    ? multiFilterLabel(query.tipo, item => CORTACESPED_KIND_PLURAL[item as CortacespedKind])
    : 'Tractores, cortadoras y robots'
  return query.motor && query.tipo !== 'robot'
    ? `${kind} · ${multiFilterLabel(query.motor, item => CORTACESPED_MOTOR_LABEL[item as CortacespedMotor]).toLowerCase()}`
    : kind
}

// ── Facetas ────────────────────────────────────────────────────────────────

export interface CortacespedFacet {
  value: string
  label: string
  count: number
}

export interface CortacespedFacets {
  kinds: CortacespedFacet[]
  motors: CortacespedFacet[]
  conditions: CortacespedFacet[]
  brands: CortacespedFacet[]
  engineBrands: CortacespedFacet[]
  sources: CortacespedFacet[]
  sellers: CortacespedFacet[]
  departments: CortacespedFacet[]
  cuts: CortacespedFacet[]
}

export const CORTACESPED_EMPTY_FACETS: Readonly<CortacespedFacets> = Object.freeze({
  kinds: [],
  motors: [],
  conditions: [],
  brands: [],
  engineBrands: [],
  sources: [],
  sellers: [],
  departments: [],
  cuts: [],
})

type FacetName = Exclude<keyof CortacespedFacets, 'cuts'>

/**
 * Cada faceta se cuenta con TODOS los filtros menos el suyo (`relax`), así cada opción dice cuántos
 * avisos quedarían si se la elige. Se guardan por NOMBRE: motos sacó a producción dos facetas
 * cruzadas por desestructurar un `Promise.all` por posición (23/11/2026).
 */
export const CORTACESPED_FACET_SPECS: ReadonlyArray<{
  name: FacetName
  field: string
  labelField?: string
  limit: number
  relax: (query: CortacespedQuery) => CortacespedQuery
}> = Object.freeze([
  { name: 'kinds', field: 'kind', limit: 3, relax: q => ({ ...q, tipo: '' }) },
  { name: 'motors', field: 'motor', limit: 4, relax: q => ({ ...q, motor: '' }) },
  { name: 'conditions', field: 'condition', limit: 2, relax: q => ({ ...q, estado: '' }) },
  {
    name: 'brands',
    field: 'brandKey',
    labelField: 'brand',
    limit: 60,
    relax: q => ({ ...q, marca: '' }),
  },
  {
    name: 'engineBrands',
    field: 'engineBrand',
    limit: 12,
    relax: q => ({ ...q, motorMarca: '' }),
  },
  { name: 'sources', field: 'source', limit: 3, relax: q => ({ ...q, fuente: '' }) },
  {
    name: 'sellers',
    field: 'sellerKey',
    labelField: 'sellerName',
    limit: 20,
    // Sólo las tiendas: los vendedores de Mercado Libre y Facebook son cientos de particulares.
    relax: q => ({ ...q, vendedor: '', fuente: 'tienda' }),
  },
  {
    name: 'departments',
    field: 'department',
    limit: 19,
    relax: q => ({ ...q, departamento: '' }),
  },
])

const FACET_LABELERS: Readonly<Record<FacetName, (value: string, label: string) => string>> =
  Object.freeze({
    kinds: value => CORTACESPED_KIND_LABEL[value as CortacespedKind] ?? value,
    motors: value => CORTACESPED_MOTOR_LABEL[value as CortacespedMotor] ?? value,
    conditions: value => (value === 'used' ? 'Usado' : 'Nuevo'),
    brands: (value, label) => label || value,
    engineBrands: value => value,
    sources: value => CORTACESPED_SOURCE_LABEL[value as CortacespedSource] ?? value,
    sellers: (value, label) => label || value,
    departments: value => value,
  })

/** Las filas del `$group` de una faceta, con su rótulo y el valor que viaja en la URL. */
export function cortacespedLabelFacet(
  name: FacetName,
  rows: ComputerFacetRow[]
): CortacespedFacet[] {
  return rows
    .filter(row => row._id != null && row._id !== '')
    .map(row => {
      const raw = String(row._id)
      const value =
        name === 'sources'
          ? (PARAM_BY_SOURCE[raw as CortacespedSource] ?? raw)
          : name === 'conditions'
            ? raw === 'used'
              ? 'usado'
              : 'nuevo'
            : raw
      return {
        value,
        label: FACET_LABELERS[name](raw, typeof row.label === 'string' ? row.label : ''),
        count: row.count,
      }
    })
}

export const cortacespedFacetPipeline = computerFacetPipeline

// ── Filtro ─────────────────────────────────────────────────────────────────

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Las letras con y sin tilde, para que «cesped» encuentre «césped» sin una collation (que anula el índice). */
function accentInsensitive(value: string): string {
  const groups: Record<string, string> = {
    a: '[aáàâä]',
    e: '[eéèêë]',
    i: '[iíìîï]',
    o: '[oóòôö]',
    u: '[uúùûü]',
    n: '[nñ]',
  }
  return escapeRegex(
    value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036F]/g, '')
  ).replace(/[aeioun]/g, letter => groups[letter] ?? letter)
}

function daysBefore(today: string, days: number): string {
  return new Date(Date.parse(`${today}T12:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10)
}

/**
 * El `$match` de una consulta: vigentes (vistos en la ventana de frescura de la corrida), nunca un
 * sospechoso ni un aviso de Facebook que ya no está a la venta (`unavailable: null` coincide con
 * las filas sin marca: docs/app/FB_FOTOS.md), y los filtros puestos. Cada palabra del buscador
 * tiene que estar en el título.
 */
export function cortacespedMatch(
  query: CortacespedQuery,
  today: string,
  freshDays: number
): Record<string, unknown> {
  const and: Record<string, unknown>[] = [
    { lastSeen: { $gte: daysBefore(today, freshDays) } },
    { suspect: false },
    { unavailable: null },
  ]
  for (const word of query.q.split(/\s+/).filter(Boolean).slice(0, 6))
    and.push({ title: { $regex: accentInsensitive(word), $options: 'i' } })
  if (query.tipo) and.push({ kind: multiFilterMatch(query.tipo) })
  if (query.motor) and.push({ motor: multiFilterMatch(query.motor) })
  // Las dos a la vez son todas.
  if (query.estado === 'usado' || query.estado === 'nuevo')
    and.push({ condition: query.estado === 'usado' ? 'used' : 'new' })
  if (query.marca) and.push({ brandKey: multiFilterMatch(query.marca) })
  if (query.precioMinUsd != null) and.push({ priceUsd: { $gte: query.precioMinUsd } })
  if (query.precioMaxUsd != null) and.push({ priceUsd: { $lte: query.precioMaxUsd } })
  if (query.corte) {
    const ranges = multiFilterList(query.corte).map(corte => {
      const { min, max } = CORTACESPED_CUT_RANGES[corte as CortacespedCutRange]
      return {
        cutCm: { ...(min != null && { $gte: min }), ...(max != null && { $lte: max }) },
      }
    })
    and.push(ranges.length === 1 ? ranges[0]! : { $or: ranges })
  }
  if (query.hpMin != null) and.push({ hp: { $gte: query.hpMin } })
  if (query.recolector) and.push({ collector: true })
  if (query.autopropulsada) and.push({ selfPropelled: true })
  if (query.mulching) and.push({ mulching: true })
  if (query.arranque) and.push({ electricStart: true })
  if (query.giroCero) and.push({ zeroTurn: true })
  if (query.motorMarca) and.push({ engineBrand: multiFilterMatch(query.motorMarca) })
  if (query.fuente) {
    const sources = multiFilterList(query.fuente).map(item => SOURCE_BY_PARAM[item]!)
    and.push({ source: multiFilterMatch(sources.join(',')) })
  }
  if (query.vendedor) and.push({ sellerKey: multiFilterMatch(query.vendedor) })
  if (query.departamento) and.push({ department: multiFilterMatch(query.departamento) })
  if (query.conFoto) and.push({ image: { $nin: [null, ''] } })
  if (query.descuento) and.push({ discountPct: { $gte: 3 } })
  if (query.envioGratis) and.push({ freeShipping: true })
  if (query.dias != null) and.push({ firstSeen: { $gte: daysBefore(today, query.dias - 1) } })
  return { $and: and }
}

/** El orden de Mongo de cada opción. El desempate por `listingId` hace estable la paginación. */
export function cortacespedSortSpec(orden: CortacespedSort): Record<string, 1 | -1> {
  switch (orden) {
    case 'precio_desc':
      return { priceUsd: -1, listingId: 1 }
    case 'recientes':
      return { firstSeen: -1, priceUsd: 1, listingId: 1 }
    case 'corte':
      return { cutCm: -1, priceUsd: 1, listingId: 1 }
    case 'potencia':
      return { hp: -1, priceUsd: 1, listingId: 1 }
    case 'descuento':
      return { discountPct: -1, priceUsd: 1, listingId: 1 }
    default:
      return { priceUsd: 1, listingId: 1 }
  }
}

/**
 * Un orden por un dato que no todos tienen (corte, potencia, descuento) deja afuera a los que no lo
 * tienen: si no, el primer resultado de «mayor ancho de corte» sería cualquiera sin el dato.
 */
export function cortacespedSortMatch(orden: CortacespedSort): Record<string, unknown> | null {
  if (orden === 'corte') return { cutCm: { $gte: 1 } }
  if (orden === 'potencia') return { hp: { $gte: 0.5 } }
  if (orden === 'descuento') return { discountPct: { $gte: 3 } }
  return null
}

export function cortacespedListMatch(
  query: CortacespedQuery,
  today: string,
  freshDays: number
): Record<string, unknown> {
  const match = cortacespedMatch(query, today, freshDays)
  const extra = cortacespedSortMatch(query.orden)
  return extra ? { $and: [...(match.$and as Record<string, unknown>[]), extra] } : match
}

// ── Respuesta ──────────────────────────────────────────────────────────────

export interface CortacespedListResponse {
  status: 'ok' | 'preparing' | 'unavailable'
  generatedAt: string
  total: number
  page: number
  perPage: number
  items: CortacespedPublicListing[]
  facets: CortacespedFacets
  coverage: CortacespedCoverage | null
  /** Sólo en la página de lo que ya no se ofrece (server/utils/closedDirectory.ts). */
  closed?: ClosedFacets
}

export function cortacespedEmptyList(
  query: Pick<CortacespedQuery, 'pagina'>,
  status: CortacespedListResponse['status']
): CortacespedListResponse {
  return {
    status,
    generatedAt: '',
    total: 0,
    page: query.pagina,
    perPage: CORTACESPED_PER_PAGE,
    items: [],
    facets: { ...CORTACESPED_EMPTY_FACETS },
    coverage: null,
  }
}

/** Los cuatro tramos de corte, cada uno contado con el resto de los filtros puestos. */
export function cortacespedCutFacet(counts: readonly number[]): CortacespedFacet[] {
  return (Object.keys(CORTACESPED_CUT_RANGES) as CortacespedCutRange[]).map((value, index) => ({
    value,
    label: CORTACESPED_CUT_RANGES[value].label,
    count: counts[index] ?? 0,
  }))
}

/**
 * La misma respuesta que la ruta, armada en memoria sobre el JSON del dry-run del job: la vista
 * previa de dev (`CORTACESPED_PREVIEW_FILE`). Usa `cortacespedMatch` y el evaluador de filtros de
 * Mongo de computadoras, así que filtra exactamente lo que filtraría la base.
 */
export function cortacespedListInMemory(
  rows: readonly CortacespedPublicListing[],
  meta: CortacespedMetaDoc | null,
  query: CortacespedQuery,
  today: string
): CortacespedListResponse {
  const coverage = cortacespedCoverageOf(meta)
  const freshDays = coverage?.freshDays ?? CORTACESPED_FRESH_DAYS_FALLBACK
  const matched = computerSortRows(
    rows.filter(row => computerFilterMatches(cortacespedListMatch(query, today, freshDays), row)),
    cortacespedSortSpec(query.orden)
  )
  const facets: CortacespedFacets = { ...CORTACESPED_EMPTY_FACETS }
  for (const spec of CORTACESPED_FACET_SPECS) {
    facets[spec.name] = cortacespedLabelFacet(
      spec.name,
      computerFacetRowsInMemory(
        rows,
        cortacespedMatch(spec.relax(query), today, freshDays),
        spec.field,
        spec.limit,
        spec.labelField
      )
    )
  }
  facets.cuts = cortacespedCutFacet(
    (Object.keys(CORTACESPED_CUT_RANGES) as CortacespedCutRange[]).map(
      corte =>
        rows.filter(row =>
          computerFilterMatches(cortacespedMatch({ ...query, corte }, today, freshDays), row)
        ).length
    )
  )
  const start = (query.pagina - 1) * CORTACESPED_PER_PAGE
  return {
    status: meta ? 'ok' : 'preparing',
    generatedAt: coverage?.generatedAt ?? '',
    total: matched.length,
    page: query.pagina,
    perPage: CORTACESPED_PER_PAGE,
    items: matched.slice(start, start + CORTACESPED_PER_PAGE),
    facets,
    coverage,
  }
}

// ── Chips ──────────────────────────────────────────────────────────────────

export interface CortacespedFilterChip {
  key: string
  keys: CortacespedQueryKey[]
  label: string
}

/** Los filtros activos, en el orden en que se piensa una máquina: qué es, con qué anda, cuánto sale. */
export function cortacespedFilterChips(
  query: CortacespedQuery,
  facets?: CortacespedFacets
): CortacespedFilterChip[] {
  const chips: Array<Omit<CortacespedFilterChip, 'key'>> = []
  const named = (list: readonly CortacespedFacet[] | undefined, values: string) =>
    multiFilterLabel(values, value => list?.find(facet => facet.value === value)?.label ?? value)
  if (query.q) chips.push({ keys: ['q'], label: `"${query.q}"` })
  const labelled = (labels: Readonly<Record<string, string>>, values: string) =>
    multiFilterLabel(values, value => labels[value] ?? value)
  if (query.tipo)
    chips.push({ keys: ['tipo'], label: labelled(CORTACESPED_KIND_PLURAL, query.tipo) })
  if (query.motor)
    chips.push({ keys: ['motor'], label: labelled(CORTACESPED_MOTOR_LABEL, query.motor) })
  if (query.estado)
    chips.push({ keys: ['estado'], label: labelled(CORTACESPED_CONDITION_LABEL, query.estado) })
  if (query.marca) chips.push({ keys: ['marca'], label: named(facets?.brands, query.marca) })
  if (query.precioMinUsd != null && query.precioMaxUsd != null)
    chips.push({
      keys: ['precioMinUsd', 'precioMaxUsd'],
      label: `${cortacespedUsd(query.precioMinUsd)}–${cortacespedUsd(query.precioMaxUsd)}`,
    })
  else if (query.precioMinUsd != null)
    chips.push({ keys: ['precioMinUsd'], label: `Desde ${cortacespedUsd(query.precioMinUsd)}` })
  else if (query.precioMaxUsd != null)
    chips.push({ keys: ['precioMaxUsd'], label: `Hasta ${cortacespedUsd(query.precioMaxUsd)}` })
  if (query.corte)
    chips.push({
      keys: ['corte'],
      label: `Corte ${multiFilterLabel(query.corte, corte =>
        CORTACESPED_CUT_RANGES[corte as CortacespedCutRange].label.toLowerCase()
      )}`,
    })
  if (query.hpMin != null) chips.push({ keys: ['hpMin'], label: `${query.hpMin} HP o más` })
  if (query.recolector) chips.push({ keys: ['recolector'], label: 'Con recolector' })
  if (query.autopropulsada) chips.push({ keys: ['autopropulsada'], label: 'Autopropulsada' })
  if (query.mulching) chips.push({ keys: ['mulching'], label: 'Con mulching' })
  if (query.arranque) chips.push({ keys: ['arranque'], label: 'Arranque eléctrico' })
  if (query.giroCero) chips.push({ keys: ['giroCero'], label: 'Giro cero' })
  if (query.motorMarca)
    chips.push({ keys: ['motorMarca'], label: `Motor ${labelled({}, query.motorMarca)}` })
  if (query.fuente)
    chips.push({
      keys: ['fuente'],
      label: multiFilterLabel(
        query.fuente,
        item => CORTACESPED_SOURCE_LABEL[SOURCE_BY_PARAM[item]!]
      ),
    })
  if (query.vendedor)
    chips.push({ keys: ['vendedor'], label: named(facets?.sellers, query.vendedor) })
  if (query.departamento)
    chips.push({ keys: ['departamento'], label: labelled({}, query.departamento) })
  if (query.conFoto) chips.push({ keys: ['conFoto'], label: 'Con foto' })
  if (query.descuento) chips.push({ keys: ['descuento'], label: 'Con descuento' })
  if (query.envioGratis) chips.push({ keys: ['envioGratis'], label: 'Envío gratis' })
  if (query.dias != null)
    chips.push({
      keys: ['dias'],
      label: query.dias === 1 ? 'Publicado hoy' : `Publicado en los últimos ${query.dias} días`,
    })
  return chips.map(chip => ({ ...chip, key: chip.keys.join('+') }))
}

// ── La tarjeta ─────────────────────────────────────────────────────────────

const decimal = (value: number) =>
  value.toLocaleString('es-UY', { maximumFractionDigits: 1, minimumFractionDigits: 0 })

/** Lo que dice el aviso, en el orden en que se compara una máquina: motor, potencia, corte, extras. */
export function cortacespedSpecChips(row: CortacespedPublicListing): string[] {
  const chips: string[] = []
  if (row.motor && row.kind !== 'robot') chips.push(CORTACESPED_MOTOR_LABEL[row.motor])
  if (row.hp) chips.push(`${decimal(row.hp)} HP`)
  else if (row.cc) chips.push(`${row.cc} cc`)
  if (row.watts) chips.push(`${row.watts.toLocaleString('es-UY')} W`)
  if (row.volts) chips.push(`${row.volts} V`)
  if (row.cutCm) chips.push(`Corte ${row.cutCm} cm`)
  if (row.engineBrand && row.engineBrand !== row.brand) chips.push(`Motor ${row.engineBrand}`)
  if (row.zeroTurn) chips.push('Giro cero')
  if (row.selfPropelled) chips.push('Autopropulsada')
  if (row.collector) chips.push('Recolector')
  if (row.mulching) chips.push('Mulching')
  if (row.electricStart) chips.push('Arranque eléctrico')
  return chips
}

/** La cifra del aviso, y su equivalente en dólares cuando está en pesos (lo comparable). */
export function cortacespedPriceLine(
  row: Pick<CortacespedPublicListing, 'price' | 'currency' | 'priceUsd' | 'listPrice'>
): {
  main: string
  usd: string | null
  before: string | null
} {
  return {
    main: cortacespedMoney(row.price, row.currency),
    usd: row.currency === 'UYU' && row.priceUsd > 0 ? `≈ ${cortacespedUsd(row.priceUsd)}` : null,
    before:
      row.listPrice && row.listPrice > row.price
        ? cortacespedMoney(row.listPrice, row.currency)
        : null,
  }
}

/** «Tienda · Sodimac», «Mercado Libre · tienda oficial», «Facebook Marketplace». */
export function cortacespedSourceLine(
  row: Pick<CortacespedPublicListing, 'source' | 'sellerName' | 'officialStore'>
): string {
  if (row.source === 'store') return row.sellerName
  if (row.source === 'mercadolibre')
    return row.officialStore ? 'Mercado Libre · tienda oficial' : 'Mercado Libre'
  return CORTACESPED_SOURCE_LABEL[row.source]
}

// ── Fuentes ────────────────────────────────────────────────────────────────

/** El nombre de cada fuente que la corrida lee (`runs[].key`). Espejo de classes/retail/stores.ts. */
export const CORTACESPED_RUN_NAMES: Readonly<Record<string, string>> = Object.freeze({
  mercadolibre: 'Mercado Libre',
  facebook: 'Facebook Marketplace',
  sodimac: 'Sodimac',
  elsue: 'Elsue',
  kroser: 'Kroser',
  equus: 'Equus',
  grupodos: 'Grupo Dos',
})

/** «Mercado Libre (869) · Sodimac (18) · …»: las fuentes que trajeron avisos en la última corrida. */
export function cortacespedSourcesLine(coverage: CortacespedCoverage | null): string {
  return (coverage?.runs ?? [])
    .filter(run => run.ok && run.listings > 0)
    .map(
      run =>
        `${CORTACESPED_RUN_NAMES[run.key] ?? run.key} (${run.listings.toLocaleString('es-UY')})`
    )
    .join(' · ')
}

// ── Preguntas frecuentes ───────────────────────────────────────────────────

/** El nombre de una fila del resumen en una frase: «una cortadora a nafta», «un tractor a nafta». */
function summaryName(row: CortacespedSummaryRow): string {
  if (row.kind === 'robot') return 'un robot cortacésped'
  if (row.kind === 'tractor')
    return row.variant === 'zero-turn' ? 'un tractor de giro cero' : `un ${row.label.toLowerCase()}`
  return `una cortadora ${row.label.toLowerCase().replace(/ \(helicoidal\)$/, '')}`
}

/**
 * La respuesta a «¿cuánto sale?», escrita con el resumen de la última corrida: la mediana de lo
 * nuevo de cada tipo y motor con muestra suficiente (sin el grupo «motor sin declarar», que no
 * describe ninguna máquina). Sin resumen, la regla y no un número inventado.
 */
export function cortacespedPrecioTipicoAnswer(coverage: CortacespedCoverage | null): string {
  const rows = (coverage?.summary ?? []).filter(
    row => row.newMedianUyu && row.variant !== 'sin-dato'
  )
  if (!rows.length)
    return 'Depende sobre todo del tipo y del motor: una cortadora eléctrica con cable es lo más barato, una a nafta de empuje cuesta varias veces más y un tractor cortacésped está en otra escala. Cuando el relevamiento diario tenga suficientes avisos, acá va a estar la mediana de cada tipo.'
  const usdUyu = coverage?.usdUyu || null
  const parts = rows.map(row => {
    const pesos = cortacespedMoney(row.newMedianUyu!, 'UYU')
    const dollars = usdUyu ? ` (unos ${cortacespedUsd(row.newMedianUyu! / usdUyu)})` : ''
    return `${summaryName(row)} ${row.kind === 'cortadora' ? 'nueva' : 'nuevo'}, ${pesos}${dollars}`
  })
  const date = cortacespedLongDate(coverage?.generatedAt)
  return `Según los avisos vigentes${date ? ` al ${date}` : ''}, la mitad de las máquinas nuevas se piden por debajo de: ${parts.join('; ')}. Son precios pedidos en avisos, no precios de venta cerrados.`
}
