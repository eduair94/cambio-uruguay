// /consolas-uruguay, /tablets-uruguay, /monitores-uruguay, /smartwatches-uruguay,
// /lectores-de-libros-uruguay, /proyectores-uruguay and /cuatriciclos-uruguay: one engine. Each page is a
// category of the same collection (`tecnologialistings`, written by sync_tecnologia.ts), and what it can
// filter by is a row of `TECNOLOGIA_PAGES`: a monitor has Hz, a console has storage.
//
// This file is the ONLY definition of what each filter means: `/api/tecnologia` sends
// `tecnologiaMatch` to Mongo and the dev preview evaluates the same object in memory.
//
// `app/utils` is a flat auto-import space: everything here starts with `tecnologia`/`TECNOLOGIA_`.
import {
  computerFacetRowsInMemory,
  computerFilterMatches,
  computerSortRows,
  type ComputerFacetRow,
} from './computadoras'
import { equiparMoney } from './equipar'
import {
  multiFilterLabel,
  multiFilterLike,
  multiFilterList,
  multiFilterMatch,
  multiFilterOf,
} from './multiFilter'
import { orderedRange } from './orderedRange'
import { directoryPage } from './pageWithinResults'
import { allWordsPattern } from './searchText'

export const TECNOLOGIA_META_ID = 'tecnologia-uruguay'
export const TECNOLOGIA_ANCHOR = 'tec-resultados'
export const TECNOLOGIA_PER_PAGE = 24
/** When the run does not say its freshness window: the job's own. */
export const TECNOLOGIA_FRESH_DAYS_FALLBACK = 3

// ── Rows ───────────────────────────────────────────────────────────────────

/** The last one is no technology: the same engine, with its own words (`vehicle`). */
export type TecnologiaCategory =
  'consola' | 'tablet' | 'monitor' | 'smartwatch' | 'ereader' | 'proyector' | 'cuatriciclo'
export type TecnologiaSource = 'store' | 'mercadolibre' | 'facebook'

/** What the title says about the machine. Mirror of classes/tecnologia/types.ts. */
export interface TecnologiaSpecs {
  almacenamientoGb?: number
  pulgadas?: number
  resolucion?: 'fhd' | 'qhd' | '4k'
  /** Largest advertised rate, not necessarily at the highest resolution. */
  hz?: number
  modosPantalla?: Partial<Record<'fhd' | 'qhd' | '4k', number | null>>
  panel?: 'oled' | 'ips' | 'va'
  curvo?: true
  celular?: true
  /** Quads: the engine, in cubic centimetres. */
  cc?: number
}

export interface TecnologiaPublicListing {
  listingId: string
  category: TecnologiaCategory
  variant: string
  variantLabel: string
  condition: 'new' | 'used'
  source: TecnologiaSource
  sellerKey: string
  sellerName: string
  officialStore: boolean
  brand: string
  brandKey: string
  /** '' when the title names no model we know. */
  model: string
  modelLabel: string
  title: string
  url: string
  image: string | null
  price: number
  currency: 'UYU' | 'USD'
  priceUyu: number
  listPrice: number | null
  discountPct: number | null
  department: string | null
  location: string | null
  freeShipping: boolean | null
  /** Facebook said pesos and the amount only makes sense in dollars: the card says so. */
  currencyInferred?: boolean
  firstSeen: string
  lastSeen: string
  specs: TecnologiaSpecs | null
}

const PUBLIC_FIELDS = [
  'listingId',
  'category',
  'variant',
  'variantLabel',
  'condition',
  'source',
  'sellerKey',
  'sellerName',
  'officialStore',
  'brand',
  'brandKey',
  'model',
  'modelLabel',
  'title',
  'url',
  'image',
  'price',
  'currency',
  'priceUyu',
  'listPrice',
  'discountPct',
  'department',
  'location',
  'freeShipping',
  'currencyInferred',
  'firstSeen',
  'lastSeen',
  'specs',
] as const satisfies ReadonlyArray<keyof TecnologiaPublicListing>

/** The fields that travel to the browser: nothing the job keeps for itself. */
export const TECNOLOGIA_ROW_PROJECTION: Readonly<Record<string, 0 | 1>> = Object.freeze({
  _id: 0,
  ...Object.fromEntries(PUBLIC_FIELDS.map(field => [field, 1 as const])),
})

/** The asking price of one kind of machine. Mirror of classes/tecnologia/types.ts. */
export interface TecnologiaSummaryRow {
  category: TecnologiaCategory
  variant: string
  label: string
  newMedianUyu: number | null
  newN: number
  usedMedianUyu: number | null
  usedN: number
}

export interface TecnologiaRun {
  key: string
  /** The name of the source as the reader knows it. */
  label: string
  ok: boolean
  listings: number
}

export interface TecnologiaMetaDoc {
  key: string
  generatedAt: string
  usdUyu: number
  listings: number
  counts: Partial<Record<TecnologiaCategory, number>>
  runs: Array<TecnologiaRun & { note?: string }>
  summary: TecnologiaSummaryRow[]
  freshDays: number
}

/** What a page needs from the run: its own category, and no internal notes. */
export interface TecnologiaCoverage {
  generatedAt: string
  usdUyu: number
  runs: TecnologiaRun[]
  summary: TecnologiaSummaryRow[]
  freshDays: number
}

export function tecnologiaCoverageOf(
  meta: TecnologiaMetaDoc | null,
  category: TecnologiaCategory
): TecnologiaCoverage | null {
  if (!meta) return null
  return {
    generatedAt: meta.generatedAt,
    usdUyu: meta.usdUyu,
    runs: (meta.runs ?? []).map(({ key, label, ok, listings }) => ({
      key,
      label,
      ok,
      listings,
    })),
    summary: (meta.summary ?? []).filter(row => row.category === category),
    freshDays: meta.freshDays || TECNOLOGIA_FRESH_DAYS_FALLBACK,
  }
}

// ── The pages ──────────────────────────────────────────────────────────

interface Range {
  label: string
  min: number | null
  max: number | null
}
type Ranges = Readonly<Record<string, Range>>

/** Ranges and not sizes: «1 TB» is written 1000 and 1024, and «500 GB» 480, 500 and 512. */
const STORAGE: Ranges = Object.freeze({
  '64': { label: 'Hasta 64 GB', min: null, max: 64 },
  '128': { label: '128 GB', min: 65, max: 160 },
  '256': { label: '256 GB', min: 161, max: 400 },
  '512': { label: '512 GB', min: 401, max: 900 },
  '1tb': { label: '1 TB', min: 901, max: 1100 },
  '2tb': { label: 'Más de 1 TB', min: 1101, max: null },
})
const pickRanges = (ranges: Ranges, keys: readonly string[]): Ranges =>
  Object.freeze(Object.fromEntries(keys.map(key => [key, ranges[key]!])))

export interface TecnologiaPageConfig {
  category: TecnologiaCategory
  path: string
  /** H1 and list label: «Consolas de videojuegos». */
  name: string
  one: string
  many: string
  feminine: boolean
  icon: string
  /** What `variant` is here: «Consola», «Línea». */
  variantLabel: string
  /** Every variant of the category, in the order it is read. Mirror of classes/tecnologia/registry.ts. */
  variants: Readonly<Record<string, string>>
  /** An example of a model for the search box. */
  modelExample: string
  storage?: Ranges
  screen?: Ranges
  /** Monitors: resolution, Hz, panel and curve. */
  display?: boolean
  /** The model may take a SIM. */
  sim?: boolean
  /** The engine, in cubic centimetres. */
  engine?: Ranges
  /** Not a device: other notes, other neighbours. */
  vehicle?: boolean
}

const page = (config: TecnologiaPageConfig): TecnologiaPageConfig => Object.freeze(config)

export const TECNOLOGIA_PAGES: Readonly<Record<TecnologiaCategory, TecnologiaPageConfig>> =
  Object.freeze({
    consola: page({
      category: 'consola',
      path: '/consolas-uruguay',
      name: 'Consolas de videojuegos',
      one: 'consola',
      many: 'consolas',
      feminine: true,
      icon: 'mdi-controller',
      variantLabel: 'Consola',
      variants: {
        ps5: 'PlayStation 5',
        ps4: 'PlayStation 4',
        ps3: 'PlayStation 3',
        ps2: 'PlayStation 2 y 1',
        psp: 'PSP, PS Vita y Portal',
        'xbox-series': 'Xbox Series X y S',
        'xbox-one': 'Xbox One',
        'xbox-360': 'Xbox 360 y la primera',
        'switch-2': 'Nintendo Switch 2',
        switch: 'Nintendo Switch',
        wii: 'Nintendo Wii y Wii U',
        'nintendo-ds': 'Nintendo DS y 3DS',
        'pc-portatil': 'Steam Deck y PC portátiles',
        retro: 'Retro',
        otra: 'Otras consolas',
      },
      modelExample: 'PS5 Slim, Switch OLED, Series S',
      storage: STORAGE,
    }),
    tablet: page({
      category: 'tablet',
      path: '/tablets-uruguay',
      name: 'Tablets',
      one: 'tablet',
      many: 'tablets',
      feminine: true,
      icon: 'mdi-tablet',
      variantLabel: 'Línea',
      variants: {
        ipad: 'iPad',
        'galaxy-tab': 'Samsung Galaxy Tab',
        otras: 'Otras tablets',
      },
      modelExample: 'iPad Air, Tab S9, Redmi Pad',
      storage: STORAGE,
      screen: Object.freeze({
        chica: { label: 'Hasta 9 pulgadas', min: null, max: 9.4 },
        mediana: { label: 'De 9,5 a 10,9', min: 9.5, max: 10.95 },
        grande: { label: 'De 11 a 11,9', min: 10.96, max: 11.99 },
        maxima: { label: '12 pulgadas o más', min: 12, max: null },
      }),
      sim: true,
    }),
    monitor: page({
      category: 'monitor',
      path: '/monitores-uruguay',
      name: 'Monitores',
      one: 'monitor',
      many: 'monitores',
      feminine: false,
      icon: 'mdi-monitor',
      variantLabel: 'Uso',
      variants: {
        oficina: 'Para trabajar',
        gamer: 'Gamer',
        ultraancho: 'Ultraancho',
      },
      modelExample: 'Odyssey G5, 24G2, 27 144 Hz',
      screen: Object.freeze({
        '22': { label: 'Hasta 22 pulgadas', min: null, max: 22.9 },
        '24': { label: '23 a 25 pulgadas', min: 23, max: 25.9 },
        '27': { label: '26 a 28 pulgadas', min: 26, max: 28.9 },
        '32': { label: '29 a 33 pulgadas', min: 29, max: 33.4 },
        '34': { label: '34 pulgadas o más', min: 33.5, max: null },
      }),
      display: true,
    }),
    smartwatch: page({
      category: 'smartwatch',
      path: '/smartwatches-uruguay',
      name: 'Smartwatches',
      one: 'reloj',
      many: 'relojes',
      feminine: false,
      icon: 'mdi-watch',
      variantLabel: 'Línea',
      variants: {
        'apple-watch': 'Apple Watch',
        'galaxy-watch': 'Samsung Galaxy Watch',
        garmin: 'Garmin',
        otros: 'Otros relojes',
      },
      modelExample: 'Apple Watch SE, Watch 8, Forerunner',
      sim: true,
    }),
    ereader: page({
      category: 'ereader',
      path: '/lectores-de-libros-uruguay',
      name: 'Lectores de libros electrónicos',
      one: 'lector',
      many: 'lectores',
      feminine: false,
      icon: 'mdi-book-open-page-variant-outline',
      variantLabel: 'Línea',
      variants: { kindle: 'Kindle', kobo: 'Kobo', otros: 'Otros lectores' },
      modelExample: 'Paperwhite, Kobo Clara, Boox',
      storage: pickRanges(STORAGE, ['64', '128']),
    }),
    proyector: page({
      category: 'proyector',
      path: '/proyectores-uruguay',
      name: 'Proyectores',
      one: 'proyector',
      many: 'proyectores',
      feminine: false,
      icon: 'mdi-projector',
      variantLabel: 'Tipo',
      variants: { proyector: 'Proyectores', mini: 'Miniproyectores' },
      modelExample: 'Epson, HY300, Freestyle',
    }),
    cuatriciclo: page({
      category: 'cuatriciclo',
      path: '/cuatriciclos-uruguay',
      name: 'Cuatriciclos y UTV',
      one: 'cuatriciclo',
      many: 'cuatriciclos',
      feminine: false,
      icon: 'mdi-atv',
      variantLabel: 'Tipo',
      variants: { cuatriciclo: 'Cuatriciclos', utv: 'UTV', infantil: 'Infantiles' },
      modelExample: 'TRX 420, CForce, Raptor',
      engine: Object.freeze({
        '125': { label: 'Hasta 125 cc', min: null, max: 125 },
        '300': { label: '126 a 300 cc', min: 126, max: 300 },
        '600': { label: '301 a 600 cc', min: 301, max: 600 },
        '1000': { label: 'Más de 600 cc', min: 601, max: null },
      }),
      vehicle: true,
    }),
  })
export const TECNOLOGIA_CATEGORIES = Object.freeze(
  Object.keys(TECNOLOGIA_PAGES) as TecnologiaCategory[]
)
export const isTecnologiaCategory = (value: unknown): value is TecnologiaCategory =>
  typeof value === 'string' && Object.hasOwn(TECNOLOGIA_PAGES, value)

/** «Nuevas» for a console, «Nuevos» for a monitor. */
export const tecnologiaConditionLabels = (
  category: TecnologiaCategory
): Readonly<Record<string, string>> =>
  TECNOLOGIA_PAGES[category].feminine
    ? { nuevo: 'Nuevas', usado: 'Usadas' }
    : { nuevo: 'Nuevos', usado: 'Usados' }
export const tecnologiaConditionLabel = (
  row: Pick<TecnologiaPublicListing, 'category' | 'condition'>
): string => {
  const ending = TECNOLOGIA_PAGES[row.category]?.feminine ? 'a' : 'o'
  return row.condition === 'used' ? `Usad${ending}` : `Nuev${ending}`
}

export const TECNOLOGIA_RESOLUTION_LABEL: Readonly<Record<string, string>> = Object.freeze({
  fhd: 'Full HD',
  qhd: '2K (QHD)',
  '4k': '4K',
})
export const TECNOLOGIA_PANEL_LABEL: Readonly<Record<string, string>> = Object.freeze({
  ips: 'IPS',
  va: 'VA',
  oled: 'OLED',
})
export const TECNOLOGIA_HZ_STEPS = Object.freeze([100, 144, 165, 240] as const)
export const TECNOLOGIA_SINCE_STEPS = Object.freeze([1, 3, 7, 30] as const)
export const TECNOLOGIA_SOURCE_LABEL: Readonly<Record<TecnologiaSource, string>> = Object.freeze({
  store: 'Tiendas',
  mercadolibre: 'Mercado Libre',
  facebook: 'Facebook Marketplace',
})
/** The URL says `tienda`; the stored row, `store`. */
const SOURCE_BY_PARAM: Readonly<Record<string, TecnologiaSource>> = Object.freeze({
  tienda: 'store',
  mercadolibre: 'mercadolibre',
  facebook: 'facebook',
})
const paramOfSource = (source: string): string => (source === 'store' ? 'tienda' : source)

export type TecnologiaSort = 'precio_asc' | 'precio_desc' | 'recientes' | 'descuento'
export const TECNOLOGIA_SORT_ITEMS: ReadonlyArray<{
  title: string
  value: TecnologiaSort
  short: string
}> = Object.freeze([
  { title: 'Menor precio', value: 'precio_asc', short: 'Menor precio' },
  { title: 'Mayor precio', value: 'precio_desc', short: 'Mayor precio' },
  { title: 'Más recientes', value: 'recientes', short: 'Más recientes' },
  { title: 'Mayor descuento', value: 'descuento', short: 'Más descuento' },
])
export const TECNOLOGIA_DEFAULT_SORT: TecnologiaSort = 'precio_asc'

const unique = (values: readonly string[]): string[] => [...new Set(values)]
const everyPage = Object.values(TECNOLOGIA_PAGES)
/**
 * What the analytics may say besides the name of a filter: only options of fixed lists the query
 * checks against. Brands, models, prices, places and text travel without a value.
 */
export const TECNOLOGIA_TRACKED_VALUES: Readonly<Record<string, readonly string[]>> = {
  tipo: unique(everyPage.flatMap(item => Object.keys(item.variants))),
  estado: ['nuevo', 'usado'],
  memoria: Object.keys(STORAGE),
  pantalla: unique(everyPage.flatMap(item => Object.keys(item.screen ?? {}))),
  cilindrada: unique(everyPage.flatMap(item => Object.keys(item.engine ?? {}))),
  resolucion: Object.keys(TECNOLOGIA_RESOLUTION_LABEL),
  hzMin: TECNOLOGIA_HZ_STEPS.map(String),
  panel: Object.keys(TECNOLOGIA_PANEL_LABEL),
  fuente: Object.keys(SOURCE_BY_PARAM),
  dias: TECNOLOGIA_SINCE_STEPS.map(String),
}
export const TECNOLOGIA_TRACKED_SORTS: readonly string[] = TECNOLOGIA_SORT_ITEMS.map(
  item => item.value
)

// ── Query ──────────────────────────────────────────────────────────────────

/** List filters: one or several values separated by commas (utils/multiFilter.ts). */
export const TECNOLOGIA_MULTI_KEYS = Object.freeze([
  'tipo',
  'modelo',
  'marca',
  'estado',
  'memoria',
  'pantalla',
  'cilindrada',
  'resolucion',
  'panel',
  'fuente',
  'vendedor',
  'departamento',
] as const)
export const TECNOLOGIA_FLAG_KEYS = Object.freeze([
  'curvo',
  'chip',
  'conFoto',
  'descuento',
  'envioGratis',
] as const)

type MultiKey = (typeof TECNOLOGIA_MULTI_KEYS)[number]
type FlagKey = (typeof TECNOLOGIA_FLAG_KEYS)[number]

export type TecnologiaQuery = Record<MultiKey, string> &
  Record<FlagKey, boolean> & {
    /** The page, not a filter: it never travels in the page's own URL. */
    categoria: TecnologiaCategory
    q: string
    precioMin: number | null
    precioMax: number | null
    hzMin: number | null
    dias: number | null
    orden: TecnologiaSort
    pagina: number
  }
export type TecnologiaQueryKey = Exclude<keyof TecnologiaQuery, 'categoria'>

const text = (value: unknown, max = 80): string => {
  const raw = Array.isArray(value) ? value[0] : value
  return typeof raw === 'string' ? raw.trim().slice(0, max) : ''
}
const flag = (value: unknown): boolean => ['1', 'true'].includes(text(value, 5))
const amount = (value: unknown): number | null => {
  const raw = text(value, 12).replace(/[.\s]/g, '')
  return /^\d{1,8}$/.test(raw) && Number(raw) > 0 ? Number(raw) : null
}
const step = (value: unknown, steps: readonly number[]): number | null => {
  const number = amount(value)
  return number != null && steps.includes(number) ? number : null
}
const SLUG_RE = /^[\p{L}\p{N} .&+:_-]{1,80}$/u

/** The query of one directory. A filter its category does not have is dropped, never applied. */
export function tecnologiaNormalizeQuery(
  raw: Record<string, unknown>,
  category: TecnologiaCategory
): TecnologiaQuery {
  const config = TECNOLOGIA_PAGES[category]
  const orden = text(raw.orden, 16)
  const [precioMin, precioMax] = orderedRange(amount(raw.precioMin), amount(raw.precioMax))
  return {
    categoria: category,
    q: text(raw.q),
    tipo: multiFilterOf(raw.tipo, Object.keys(config.variants)),
    modelo: multiFilterLike(raw.modelo, SLUG_RE, true),
    marca: multiFilterLike(raw.marca, SLUG_RE, true),
    estado: multiFilterOf(raw.estado, ['nuevo', 'usado']),
    precioMin,
    precioMax,
    memoria: multiFilterOf(raw.memoria, Object.keys(config.storage ?? {})),
    pantalla: multiFilterOf(raw.pantalla, Object.keys(config.screen ?? {})),
    cilindrada: multiFilterOf(raw.cilindrada, Object.keys(config.engine ?? {})),
    resolucion: config.display
      ? multiFilterOf(raw.resolucion, Object.keys(TECNOLOGIA_RESOLUTION_LABEL))
      : '',
    hzMin: config.display ? step(raw.hzMin, TECNOLOGIA_HZ_STEPS) : null,
    panel: config.display ? multiFilterOf(raw.panel, Object.keys(TECNOLOGIA_PANEL_LABEL)) : '',
    curvo: Boolean(config.display) && flag(raw.curvo),
    chip: Boolean(config.sim) && flag(raw.chip),
    fuente: multiFilterOf(raw.fuente, Object.keys(SOURCE_BY_PARAM)),
    vendedor: multiFilterLike(raw.vendedor, SLUG_RE, true),
    departamento: multiFilterLike(raw.departamento, SLUG_RE),
    conFoto: flag(raw.conFoto),
    descuento: flag(raw.descuento),
    envioGratis: flag(raw.envioGratis),
    dias: step(raw.dias, TECNOLOGIA_SINCE_STEPS),
    orden: TECNOLOGIA_TRACKED_SORTS.includes(orden)
      ? (orden as TecnologiaSort)
      : TECNOLOGIA_DEFAULT_SORT,
    pagina: directoryPage(raw.pagina),
  }
}

/** Every parameter of the URL, in the order it is written. */
export const TECNOLOGIA_PARAMS = Object.freeze([
  'q',
  'tipo',
  'modelo',
  'marca',
  'estado',
  'precioMin',
  'precioMax',
  'memoria',
  'pantalla',
  'cilindrada',
  'resolucion',
  'hzMin',
  'panel',
  'curvo',
  'chip',
  'fuente',
  'vendedor',
  'departamento',
  'conFoto',
  'descuento',
  'envioGratis',
  'dias',
  'orden',
  'pagina',
] as const satisfies readonly TecnologiaQueryKey[])

/** The query as URL parameters: only what differs from the default view. */
export function tecnologiaQueryParams(query: TecnologiaQuery): Record<string, string> {
  const params: Record<string, string> = {}
  for (const key of TECNOLOGIA_PARAMS) {
    const value = query[key]
    if (value === null || value === '' || value === false) continue
    if (key === 'orden' && value === TECNOLOGIA_DEFAULT_SORT) continue
    if (key === 'pagina' && value === 1) continue
    params[key] = value === true ? '1' : String(value)
  }
  return params
}

/** Is any filter set? The order is not one. */
export const tecnologiaFiltered = (query: TecnologiaQuery): boolean =>
  Object.keys(tecnologiaQueryParams(query)).some(name => name !== 'orden')

/** Without some filters, on page 1. */
export function tecnologiaQueryWithout(
  query: TecnologiaQuery,
  keys: readonly TecnologiaQueryKey[]
): TecnologiaQuery {
  const empty = tecnologiaNormalizeQuery({}, query.categoria)
  return {
    ...query,
    pagina: 1,
    ...Object.fromEntries(keys.map(key => [key, empty[key]])),
  }
}

// ── Match and sort ─────────────────────────────────────────────────────────

const daysBefore = (today: string, days: number): string =>
  new Date(Date.parse(`${today}T12:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10)

function inRanges(field: string, ranges: Ranges | undefined, value: string) {
  const conditions = multiFilterList(value).map(key => {
    const { min, max } = ranges![key]!
    return { [field]: { ...(min != null && { $gte: min }), ...(max != null && { $lte: max }) } }
  })
  return conditions.length === 1 ? conditions[0]! : { $or: conditions }
}

/**
 * The `$match` of a query: seen within the run's freshness window, never a row whose price is in
 * doubt nor a Facebook advert already sold (`unavailable: null` matches rows without the mark:
 * docs/app/FB_FOTOS.md), plus the filters.
 */
export function tecnologiaMatch(
  query: TecnologiaQuery,
  today: string,
  freshDays: number
): Record<string, unknown> {
  const config = TECNOLOGIA_PAGES[query.categoria]
  const and: Record<string, unknown>[] = [
    { category: query.categoria },
    { lastSeen: { $gte: daysBefore(today, freshDays) } },
    { suspect: false },
    { unavailable: null },
  ]
  if (query.q) and.push({ title: { $regex: allWordsPattern(query.q), $options: 'i' } })
  if (query.tipo) and.push({ variant: multiFilterMatch(query.tipo) })
  if (query.modelo) and.push({ model: multiFilterMatch(query.modelo) })
  if (query.marca) and.push({ brandKey: multiFilterMatch(query.marca) })
  // Both at once are all of them.
  if (query.estado === 'usado' || query.estado === 'nuevo')
    and.push({ condition: query.estado === 'usado' ? 'used' : 'new' })
  if (query.precioMin != null) and.push({ priceUyu: { $gte: query.precioMin } })
  if (query.precioMax != null) and.push({ priceUyu: { $lte: query.precioMax } })
  if (query.memoria) and.push(inRanges('specs.almacenamientoGb', config.storage, query.memoria))
  if (query.pantalla) and.push(inRanges('specs.pulgadas', config.screen, query.pantalla))
  if (query.cilindrada) and.push(inRanges('specs.cc', config.engine, query.cilindrada))
  if (query.categoria === 'monitor' && query.resolucion) {
    const modes: Record<string, unknown>[] = multiFilterList(query.resolucion).map(resolution => ({
      [`specs.modosPantalla.${resolution}`]:
        query.hzMin != null ? { $gte: query.hzMin } : { $exists: true },
    }))
    // Prior imports have no matched modes. Keep resolution-only results, but never infer a
    // resolution/rate pair from their independent maximums until the import reparses the title.
    if (query.hzMin == null)
      modes.push({
        'specs.modosPantalla': { $exists: false },
        'specs.resolucion': multiFilterMatch(query.resolucion),
      })
    and.push({ $or: modes })
  } else {
    if (query.resolucion) and.push({ 'specs.resolucion': multiFilterMatch(query.resolucion) })
    if (query.hzMin != null) and.push({ 'specs.hz': { $gte: query.hzMin } })
  }
  if (query.panel) and.push({ 'specs.panel': multiFilterMatch(query.panel) })
  if (query.curvo) and.push({ 'specs.curvo': true })
  if (query.chip) and.push({ 'specs.celular': true })
  if (query.fuente)
    and.push({
      source: multiFilterMatch(
        multiFilterList(query.fuente)
          .map(item => SOURCE_BY_PARAM[item]!)
          .join(',')
      ),
    })
  if (query.vendedor) and.push({ sellerKey: multiFilterMatch(query.vendedor) })
  if (query.departamento) and.push({ department: multiFilterMatch(query.departamento) })
  if (query.conFoto) and.push({ image: { $nin: [null, ''] } })
  // A discount without a price before is not one: sorting by it leaves the rest out.
  if (query.descuento) and.push({ discountPct: { $gte: 3 } })
  if (query.envioGratis) and.push({ freeShipping: true })
  if (query.dias != null) and.push({ firstSeen: { $gte: daysBefore(today, query.dias - 1) } })
  return { $and: and }
}

export function tecnologiaListMatch(
  query: TecnologiaQuery,
  today: string,
  freshDays: number
): Record<string, unknown> {
  return tecnologiaMatch(
    query.orden === 'descuento' ? { ...query, descuento: true } : query,
    today,
    freshDays
  )
}

/** The tie-break by `listingId` keeps the pagination stable. */
export function tecnologiaSortSpec(orden: TecnologiaSort): Record<string, 1 | -1> {
  switch (orden) {
    case 'precio_desc':
      return { priceUyu: -1, listingId: 1 }
    case 'recientes':
      return { firstSeen: -1, priceUyu: 1, listingId: 1 }
    case 'descuento':
      return { discountPct: -1, priceUyu: 1, listingId: 1 }
    default:
      return { priceUyu: 1, listingId: 1 }
  }
}

// ── Facets ─────────────────────────────────────────────────────────────────

export interface TecnologiaFacet {
  value: string
  label: string
  count: number
}

const FACET_NAMES = [
  'tipo',
  'modelo',
  'marca',
  'estado',
  'resolucion',
  'panel',
  'fuente',
  'vendedor',
  'departamento',
  'memoria',
  'pantalla',
  'cilindrada',
] as const satisfies readonly MultiKey[]
/** Keyed by the filter each one belongs to. */
export type TecnologiaFacets = Record<(typeof FACET_NAMES)[number], TecnologiaFacet[]>
export const tecnologiaEmptyFacets = (): TecnologiaFacets =>
  Object.fromEntries(FACET_NAMES.map(name => [name, []])) as unknown as TecnologiaFacets

export interface TecnologiaFacetSpec {
  name: keyof TecnologiaFacets
  field: string
  labelField?: string
  limit: number
  /** Every filter but its own, so each option says how many adverts it would leave. */
  match: TecnologiaQuery
}

/** The grouped facets of a query. The ranges are counted apart (`tecnologiaRangeCounts`). */
export function tecnologiaFacetSpecs(query: TecnologiaQuery): TecnologiaFacetSpec[] {
  const spec = (
    name: keyof TecnologiaFacets,
    field: string,
    limit: number,
    labelField?: string,
    also: Partial<TecnologiaQuery> = {}
  ): TecnologiaFacetSpec => ({
    name,
    field,
    limit,
    ...(labelField && { labelField }),
    match: { ...query, [name]: '', ...also },
  })
  return [
    spec('tipo', 'variant', 20),
    spec('modelo', 'model', 80, 'modelLabel'),
    spec('marca', 'brandKey', 60, 'brand'),
    spec('estado', 'condition', 2),
    ...(TECNOLOGIA_PAGES[query.categoria].display ? [spec('panel', 'specs.panel', 3)] : []),
    spec('fuente', 'source', 3),
    // Shops only: the sellers of Mercado Libre and Facebook are hundreds of people.
    spec('vendedor', 'sellerKey', 20, 'sellerName', { fuente: 'tienda' }),
    spec('departamento', 'department', 19),
  ]
}

const FACET_LABEL: Partial<
  Record<keyof TecnologiaFacets, (value: string, category: TecnologiaCategory) => string>
> = {
  tipo: (value, category) => TECNOLOGIA_PAGES[category].variants[value] ?? value,
  estado: (value, category) => tecnologiaConditionLabels(category)[value] ?? value,
  resolucion: value => TECNOLOGIA_RESOLUTION_LABEL[value] ?? value,
  panel: value => TECNOLOGIA_PANEL_LABEL[value] ?? value,
  fuente: value => TECNOLOGIA_SOURCE_LABEL[SOURCE_BY_PARAM[value]!] ?? value,
}

export function tecnologiaLabelFacet(
  name: keyof TecnologiaFacets,
  category: TecnologiaCategory,
  rows: readonly ComputerFacetRow[]
): TecnologiaFacet[] {
  return rows
    .filter(row => row._id != null && row._id !== '')
    .map(row => {
      const raw = String(row._id)
      const value =
        name === 'fuente'
          ? paramOfSource(raw)
          : name === 'estado'
            ? raw === 'used'
              ? 'usado'
              : 'nuevo'
            : raw
      const stored = typeof row.label === 'string' ? row.label : ''
      return {
        value,
        label: FACET_LABEL[name]?.(value, category) ?? (stored || value),
        count: row.count,
      }
    })
}

type RangeFilter = 'memoria' | 'pantalla' | 'cilindrada' | 'resolucion'
/** One count per option of the storage, screen and engine filters. */
export function tecnologiaRangeCounts(
  query: TecnologiaQuery
): Array<{ name: RangeFilter; value: string; label: string; match: TecnologiaQuery }> {
  const config = TECNOLOGIA_PAGES[query.categoria]
  const ranges: Record<Exclude<RangeFilter, 'resolucion'>, Ranges | undefined> = {
    memoria: config.storage,
    pantalla: config.screen,
    cilindrada: config.engine,
  }
  const counts = (Object.keys(ranges) as Array<Exclude<RangeFilter, 'resolucion'>>).flatMap(name =>
    Object.entries(ranges[name] ?? {}).map(([value, { label }]) => ({
      name,
      value,
      label,
      match: { ...query, [name]: value },
    }))
  )
  // A dual-mode monitor may contribute once to each resolution. Count the same filter rather
  // than grouping the row's highest resolution (which would give the wrong Hz-filtered facets).
  return [
    ...counts,
    ...(config.display
      ? Object.entries(TECNOLOGIA_RESOLUTION_LABEL).map(([value, label]) => ({
          name: 'resolucion' as const,
          value,
          label,
          match: { ...query, resolucion: value },
        }))
      : []),
  ]
}

// ── Response ───────────────────────────────────────────────────────────────

export interface TecnologiaListResponse {
  status: 'ok' | 'preparing' | 'unavailable'
  total: number
  page: number
  perPage: number
  items: TecnologiaPublicListing[]
  facets: TecnologiaFacets
  coverage: TecnologiaCoverage | null
}

export const tecnologiaEmptyList = (
  query: Pick<TecnologiaQuery, 'pagina'>,
  status: TecnologiaListResponse['status']
): TecnologiaListResponse => ({
  status,
  total: 0,
  page: query.pagina,
  perPage: TECNOLOGIA_PER_PAGE,
  items: [],
  facets: tecnologiaEmptyFacets(),
  coverage: null,
})

/** The same answer as the route, built in memory from the job's `--json` (dev preview and tests). */
export function tecnologiaListInMemory(
  rows: readonly TecnologiaPublicListing[],
  meta: TecnologiaMetaDoc | null,
  query: TecnologiaQuery,
  today: string
): TecnologiaListResponse {
  const coverage = tecnologiaCoverageOf(meta, query.categoria)
  const freshDays = coverage?.freshDays ?? TECNOLOGIA_FRESH_DAYS_FALLBACK
  const matching = (match: Record<string, unknown>) =>
    rows.filter(row => computerFilterMatches(match, row))
  const found = computerSortRows(
    matching(tecnologiaListMatch(query, today, freshDays)),
    tecnologiaSortSpec(query.orden)
  )
  const facets = tecnologiaEmptyFacets()
  for (const spec of tecnologiaFacetSpecs(query))
    facets[spec.name] = tecnologiaLabelFacet(
      spec.name,
      query.categoria,
      computerFacetRowsInMemory(
        rows,
        tecnologiaMatch(spec.match, today, freshDays),
        spec.field,
        spec.limit,
        spec.labelField
      )
    )
  for (const { name, value, label, match } of tecnologiaRangeCounts(query))
    facets[name].push({
      value,
      label,
      count: matching(tecnologiaMatch(match, today, freshDays)).length,
    })
  const start = (query.pagina - 1) * TECNOLOGIA_PER_PAGE
  return {
    status: meta ? 'ok' : 'preparing',
    total: found.length,
    page: query.pagina,
    perPage: TECNOLOGIA_PER_PAGE,
    items: found.slice(start, start + TECNOLOGIA_PER_PAGE),
    facets,
    coverage,
  }
}

// ── Words on screen ────────────────────────────────────────────────────────

export interface TecnologiaFilterChip {
  key: string
  keys: TecnologiaQueryKey[]
  label: string
}

const rangeLabel = (query: TecnologiaQuery): string =>
  query.precioMin != null && query.precioMax != null
    ? `${equiparMoney(query.precioMin)}–${equiparMoney(query.precioMax)}`
    : query.precioMin != null
      ? `Desde ${equiparMoney(query.precioMin)}`
      : `Hasta ${equiparMoney(query.precioMax!)}`

/** The filters set, in the order one thinks of a machine: what it is, its state, what it costs. */
export function tecnologiaFilterChips(
  query: TecnologiaQuery,
  facets?: TecnologiaFacets
): TecnologiaFilterChip[] {
  const config = TECNOLOGIA_PAGES[query.categoria]
  const chips: Array<{ keys: TecnologiaQueryKey[]; label: string }> = []
  const add = (label: string, ...keys: TecnologiaQueryKey[]) => chips.push({ keys, label })
  const list = (name: MultiKey, labels: Readonly<Record<string, string>> = {}) => {
    if (!query[name]) return
    const found = facets?.[name as keyof TecnologiaFacets]
    const label = multiFilterLabel(
      query[name],
      value => labels[value] ?? found?.find(facet => facet.value === value)?.label ?? value
    )
    add(label, name)
  }
  const labelsOf = (ranges: Ranges | undefined) =>
    Object.fromEntries(Object.entries(ranges ?? {}).map(([key, { label }]) => [key, label]))

  if (query.q) add(`“${query.q}”`, 'q')
  list('tipo', config.variants)
  list('modelo')
  list('marca')
  list('estado', tecnologiaConditionLabels(query.categoria))
  if (query.precioMin != null || query.precioMax != null)
    add(
      rangeLabel(query),
      ...(['precioMin', 'precioMax'] as const).filter(key => query[key] != null)
    )
  list('memoria', labelsOf(config.storage))
  list('pantalla', labelsOf(config.screen))
  list('cilindrada', labelsOf(config.engine))
  list('resolucion', TECNOLOGIA_RESOLUTION_LABEL)
  if (query.hzMin != null) add(`${query.hzMin} Hz o más`, 'hzMin')
  list('panel', TECNOLOGIA_PANEL_LABEL)
  if (query.curvo) add('Curvo', 'curvo')
  if (query.chip) add('Con chip', 'chip')
  list('fuente', { ...TECNOLOGIA_SOURCE_LABEL, tienda: TECNOLOGIA_SOURCE_LABEL.store })
  list('vendedor')
  list('departamento')
  if (query.conFoto) add('Con foto', 'conFoto')
  if (query.descuento) add('Con descuento', 'descuento')
  if (query.envioGratis) add('Envío gratis', 'envioGratis')
  if (query.dias != null)
    add(query.dias === 1 ? 'Publicado hoy' : `Publicado en los últimos ${query.dias} días`, 'dias')
  return chips.map(chip => ({ ...chip, key: chip.keys.join('+') }))
}

const storageText = (gb: number): string =>
  gb >= 1000 ? `${Math.round(gb / 1000)} TB` : `${gb} GB`

/** What the title says, in the order one compares a machine. */
export function tecnologiaSpecChips(row: Pick<TecnologiaPublicListing, 'specs'>): string[] {
  const specs = row.specs ?? {}
  const modes = Object.entries(specs.modosPantalla ?? {})
  const display = modes.length
    ? modes
        .sort(([a], [b]) => ['4k', 'qhd', 'fhd'].indexOf(a) - ['4k', 'qhd', 'fhd'].indexOf(b))
        .map(
          ([resolution, hz]) =>
            `${TECNOLOGIA_RESOLUTION_LABEL[resolution]}${hz == null ? '' : ` / ${hz} Hz`}`
        )
    : specs.resolucion
      ? [TECNOLOGIA_RESOLUTION_LABEL[specs.resolucion]!]
      : []
  // If the title states a higher rate but does not identify its mode, say so explicitly.
  if (specs.hz && !modes.some(([, hz]) => hz === specs.hz))
    display.push(
      specs.resolucion || modes.length
        ? `${specs.hz} Hz máx. (modo sin confirmar)`
        : `${specs.hz} Hz`
    )
  return [
    specs.pulgadas ? `${specs.pulgadas.toLocaleString('es-UY')}″` : '',
    ...display,
    specs.panel ? TECNOLOGIA_PANEL_LABEL[specs.panel]! : '',
    specs.curvo ? 'Curvo' : '',
    specs.almacenamientoGb ? storageText(specs.almacenamientoGb) : '',
    specs.celular ? 'Con chip' : '',
    specs.cc ? `${specs.cc} cc` : '',
  ].filter(Boolean)
}

/** The seller's own figure, and pesos beside it when it is in dollars. */
export function tecnologiaPriceLine(
  row: Pick<TecnologiaPublicListing, 'price' | 'currency' | 'priceUyu' | 'listPrice'>
): { main: string; pesos: string | null; before: string | null } {
  const money = (value: number) =>
    row.currency === 'USD'
      ? `US$\u00A0${Math.round(value).toLocaleString('es-UY')}`
      : equiparMoney(value)
  return {
    main: money(row.price),
    pesos: row.currency === 'USD' ? `≈ ${equiparMoney(row.priceUyu)}` : null,
    before: row.listPrice && row.listPrice > row.price ? money(row.listPrice) : null,
  }
}

export function tecnologiaSourceLine(
  row: Pick<TecnologiaPublicListing, 'source' | 'sellerName' | 'officialStore'>
): string {
  if (row.source === 'store') return row.sellerName
  if (row.source === 'mercadolibre' && row.officialStore) return 'Mercado Libre · tienda oficial'
  return TECNOLOGIA_SOURCE_LABEL[row.source]
}
