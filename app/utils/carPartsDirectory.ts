// /repuestos-de-autos-uruguay: piezas usadas y nuevas, y autos que se venden por partes, publicados en
// Uruguay e identificados con el mismo diccionario que /autos-usados-uruguay.
//
// Lo escribe `sync_repuestos.ts` (classes/repuestos/) en la APP DB: una fila por aviso
// (`carpartlistings`) y los conteos de la última corrida (`carpartmetas`, `docId: 'public'`). Este
// archivo es la ÚNICA definición de qué cumple cada filtro: la ruta (`/api/repuestos`) manda
// `carPartsMatch` a Mongo y la vista previa de dev lo evalúa en memoria con el evaluador de filtros
// de computadoras. Ver docs/app/REPUESTOS.md.
import {
  computerFacetMatch,
  computerFilterMatches,
  computerSortRows,
  type ComputerFacetRow,
} from './computadoras'
import type { ClosedFacets, MaybeClosed } from './closedScope'
import { CAR_PART_PIECES, CAR_PART_SYSTEMS, type CarPartSystem } from './carPartsTaxonomy'
import {
  multiFilterLabel,
  multiFilterLike,
  multiFilterList,
  multiFilterMatch,
  multiFilterOf,
} from './multiFilter'
import { orderedRange } from './orderedRange'
import { directoryPage } from './pageWithinResults'
import { photoUrlExpired } from './photoSizes'

export const CAR_PARTS_PATH = '/repuestos-de-autos-uruguay'
export const CAR_PARTS_PER_PAGE = 24
/** Una marca con menos avisos es una página flaca: existe, pero no se ofrece a los buscadores. */
export const CAR_PARTS_BRAND_MIN_INDEX = 60
/** Con menos precios que esto no se publica un precio típico. */
export const CAR_PARTS_MEDIAN_MIN = 5

// ── Forma pública ──────────────────────────────────────────────────────────

export type CarPartSource = 'gil' | 'aler' | 'diego' | 'mercadolibre' | 'facebook'
export type CarPartCondition = 'usado' | 'nuevo'
export type CarPartKind = 'pieza' | 'vehiculo'
export type CarPartSide = 'izquierdo' | 'derecho'
export type CarPartPosition = 'delantero' | 'trasero'

/** Una fila tal como la sirve la API (`CAR_PARTS_ROW_PROJECTION`). */
export interface CarPartPublicListing extends MaybeClosed {
  listingId: string
  kind: CarPartKind
  source: CarPartSource
  /** Sólo comercios: el nombre de un particular no se guarda. */
  sellerName: string | null
  title: string
  url: string
  image: string | null
  system: CarPartSystem
  piece: string | null
  side: CarPartSide | null
  position: CarPartPosition | null
  condition: CarPartCondition
  price: number | null
  currency: 'UYU' | 'USD'
  /** null = «A consultar». */
  priceUyu: number | null
  brandSlug: string
  brand: string
  /** El `marketSlug` del directorio de autos; una pieza puede servir para varios modelos. */
  modelSlugs: string[]
  modelNames: string[]
  /** Lo que escribió la fuente, cuando el diccionario no reconoce el modelo. */
  modelLabel: string | null
  yearFrom: number | null
  yearTo: number | null
  oem: string | null
  department: string | null
}

/** Los campos que viajan al navegador. */
export const CAR_PARTS_ROW_PROJECTION: Readonly<Record<string, 0 | 1>> = Object.freeze({
  _id: 0,
  listingId: 1,
  kind: 1,
  source: 1,
  sellerName: 1,
  title: 1,
  url: 1,
  image: 1,
  system: 1,
  piece: 1,
  side: 1,
  position: 1,
  condition: 1,
  price: 1,
  currency: 1,
  priceUyu: 1,
  brandSlug: 1,
  brand: 1,
  modelSlugs: 1,
  modelNames: 1,
  modelLabel: 1,
  yearFrom: 1,
  yearTo: 1,
  oem: 1,
  department: 1,
})

/** Una foto de Marketplace está firmada por días: vencida, la tarjeta mostraría una imagen rota. */
export function carPartsPublicRow(row: CarPartPublicListing, now: number): CarPartPublicListing {
  return row.image && photoUrlExpired(row.image, now) ? { ...row, image: null } : row
}

interface MetaCount {
  slug: string
  count: number
}

/** Lo que guarda el job en `data` (classes/repuestos/store.ts, `PartsPublicMeta`). */
export interface CarPartsMetaData {
  total: number
  sources: MetaCount[]
  kinds: MetaCount[]
  brands: Array<MetaCount & { name: string }>
  models: Array<MetaCount & { brandSlug: string }>
  runs: Array<{ source: CarPartSource; ok: boolean; at?: string }>
}

export interface CarPartMetaDoc {
  docId: string
  generatedAt: string
  data: Partial<CarPartsMetaData>
}

export interface CarPartsCoverage {
  generatedAt: string
  total: number
  brands: CarPartsFacet[]
  sources: Array<{ id: CarPartSource; listings: number; ok: boolean; lastReadAt: string | null }>
}

export function carPartsCoverageOf(doc: CarPartMetaDoc | null): CarPartsCoverage | null {
  if (!doc) return null
  const counts = new Map((doc.data.sources ?? []).map(row => [row.slug, row.count]))
  const runs = new Map((doc.data.runs ?? []).map(run => [run.source, run]))
  return {
    generatedAt: doc.generatedAt,
    total: doc.data.total ?? 0,
    brands: (doc.data.brands ?? []).map(row => ({
      value: row.slug,
      label: row.name,
      count: row.count,
    })),
    sources: CAR_PARTS_SOURCES.filter(id => counts.has(id) || runs.has(id)).map(id => {
      const run = runs.get(id)
      return {
        id,
        listings: counts.get(id) ?? 0,
        ok: run?.ok ?? true,
        // Sólo una lectura buena tiene fecha: la de una fallida diría que se leyó.
        lastReadAt: run?.ok ? (run.at ?? null) : null,
      }
    }),
  }
}

/** Las marcas con página propia para los buscadores: el sitemap y el `robots` de la página. */
export function carPartsIndexableBrands(
  brands: readonly CarPartsFacet[]
): readonly CarPartsFacet[] {
  return brands.filter(brand => brand.count >= CAR_PARTS_BRAND_MIN_INDEX)
}

// ── Vocabulario ────────────────────────────────────────────────────────────

export const CAR_PARTS_SOURCES: readonly CarPartSource[] = Object.freeze([
  'gil',
  'aler',
  'diego',
  'mercadolibre',
  'facebook',
])
export const CAR_PARTS_SOURCE_LABEL: Readonly<Record<CarPartSource, string>> = Object.freeze({
  gil: 'Autopartes Gil',
  aler: 'Grupo Aler',
  diego: 'Diego Radiadores',
  mercadolibre: 'Mercado Libre',
  facebook: 'Facebook Marketplace',
})

const PIECE_LABEL = new Map(CAR_PART_PIECES.map(piece => [piece.slug, piece.label]))
const PIECE_SYSTEM = new Map(CAR_PART_PIECES.map(piece => [piece.slug, piece.system]))
const SYSTEM_LABEL = new Map<string, string>(CAR_PART_SYSTEMS.map(row => [row.slug, row.label]))
export const carPartsPieceLabel = (slug: string): string => PIECE_LABEL.get(slug) ?? slug
export const carPartsSystemLabel = (slug: string): string => SYSTEM_LABEL.get(slug) ?? slug

export const CAR_PARTS_SYSTEM_ICON: Readonly<Record<CarPartSystem, string>> = Object.freeze({
  carroceria: 'mdi-car-door',
  iluminacion: 'mdi-car-light-high',
  vidrios: 'mdi-car-windshield-outline',
  motor: 'mdi-engine-outline',
  transmision: 'mdi-car-shift-pattern',
  suspension: 'mdi-car-traction-control',
  frenos: 'mdi-car-brake-alert',
  electricidad: 'mdi-car-battery',
  climatizacion: 'mdi-radiator',
  interior: 'mdi-car-seat',
  ruedas: 'mdi-tire',
  otros: 'mdi-car-wrench',
})
export const carPartsIcon = (row: Pick<CarPartPublicListing, 'kind' | 'system'>): string =>
  row.kind === 'vehiculo'
    ? 'mdi-car-outline'
    : (CAR_PARTS_SYSTEM_ICON[row.system] ?? 'mdi-car-wrench')

export type CarPartsSort = 'recientes' | 'precio_asc' | 'precio_desc'
export const CAR_PARTS_SORT_ITEMS: ReadonlyArray<{
  title: string
  value: CarPartsSort
  short: string
}> = Object.freeze([
  { title: 'Más recientes', value: 'recientes', short: 'Más recientes' },
  { title: 'Menor precio', value: 'precio_asc', short: 'Menor precio' },
  { title: 'Mayor precio', value: 'precio_desc', short: 'Mayor precio' },
])
export const CAR_PARTS_DEFAULT_SORT: CarPartsSort = 'recientes'
const SORTS = new Set<string>(CAR_PARTS_SORT_ITEMS.map(item => item.value))

const CONDITIONS = ['usado', 'nuevo'] as const
const SIDES = ['izquierdo', 'derecho'] as const
const POSITIONS = ['delantero', 'trasero'] as const
const SYSTEM_SLUGS = CAR_PART_SYSTEMS.map(row => row.slug)
const PIECE_SLUGS = CAR_PART_PIECES.map(row => row.slug)

/** What analytics may say besides a filter's name (utils/directoryFilterTracking.ts): fixed lists only. */
export const CAR_PARTS_TRACKED_VALUES: Readonly<Record<string, readonly string[]>> = {
  tipo: ['vehiculos'],
  sistema: SYSTEM_SLUGS,
  pieza: PIECE_SLUGS,
  estado: CONDITIONS,
  lado: SIDES,
  posicion: POSITIONS,
  vendedor: CAR_PARTS_SOURCES,
}
export const CAR_PARTS_TRACKED_SORTS: readonly string[] = CAR_PARTS_SORT_ITEMS.map(
  item => item.value
)

// ── Consulta ───────────────────────────────────────────────────────────────

/**
 * Los filtros de lista aceptan varios valores y los llevan como en la URL, separados por coma
 * (`estado=usado,nuevo`; ver utils/multiFilter.ts). La marca es una sola: es la ruta de la página.
 */
export const CAR_PARTS_MULTI_KEYS = Object.freeze([
  'modelo',
  'sistema',
  'pieza',
  'estado',
  'lado',
  'posicion',
  'vendedor',
] as const)

export interface CarPartsQuery {
  q: string
  /** '' = piezas sueltas; 'vehiculos' = autos enteros que se venden por partes. */
  tipo: '' | 'vehiculos'
  marca: string
  /** Uno o más `marketSlug`; sólo dentro de su marca. */
  modelo: string
  anio: number | null
  sistema: string
  pieza: string
  estado: string
  lado: string
  posicion: string
  /** En pesos: las tiendas publican casi todo en pesos. */
  precioMin: number | null
  precioMax: number | null
  vendedor: string
  orden: CarPartsSort
  pagina: number
}
export type CarPartsQueryKey = keyof CarPartsQuery

const first = (value: unknown): unknown => (Array.isArray(value) ? value[0] : value)
const text = (value: unknown, max = 80): string => {
  const raw = first(value)
  return typeof raw === 'string' ? raw.trim().slice(0, max) : ''
}
const SLUG_RE = /^[a-z0-9][a-z0-9.+-]*$/
const slug = (value: unknown): string => {
  const raw = text(value).toLowerCase()
  return SLUG_RE.test(raw) ? raw : ''
}
const oneOf = <T extends string>(value: unknown, allowed: readonly T[]): T | '' => {
  const raw = text(value, 40) as T
  return allowed.includes(raw) ? raw : ''
}
const positive = (value: unknown, max: number): number | null => {
  const raw = text(value, 12).replace(/[.\s]/g, '').replace(',', '.')
  const number = Number(raw)
  return raw && Number.isFinite(number) && number > 0 ? Math.min(Math.round(number), max) : null
}

export const CAR_PARTS_FIRST_YEAR = 1970
const lastYear = () => new Date().getUTCFullYear() + 1
/** Los años que ofrece el filtro, del más nuevo al más viejo. */
export function carPartsYears(): number[] {
  const last = lastYear()
  return Array.from({ length: last - CAR_PARTS_FIRST_YEAR + 1 }, (_, index) => last - index)
}

export function carPartsNormalizeQuery(raw: Record<string, unknown>): CarPartsQuery {
  const tipo = oneOf(raw.tipo, ['vehiculos'] as const)
  const marca = slug(raw.marca)
  const anio = positive(raw.anio, 9_999)
  const orden = text(raw.orden, 16)
  const sistema = multiFilterOf(raw.sistema, SYSTEM_SLUGS)
  const systems = multiFilterList(sistema)
  // Con partes del auto elegidas, sólo valen las piezas de esas partes.
  const pieza = multiFilterOf(
    raw.pieza,
    systems.length
      ? PIECE_SLUGS.filter(piece => systems.includes(PIECE_SYSTEM.get(piece)!))
      : PIECE_SLUGS
  )
  const [precioMin, precioMax] = orderedRange(
    positive(raw.precioMin, 5_000_000),
    positive(raw.precioMax, 5_000_000)
  )
  const pieces = tipo === ''
  return {
    q: text(raw.q),
    tipo,
    marca,
    // Un modelo de otra marca quedó de la búsqueda anterior: no puede dejar la lista vacía.
    modelo: marca
      ? multiFilterList(multiFilterLike(raw.modelo, SLUG_RE, true))
          .filter(model => model.startsWith(`${marca}-`))
          .join(',')
      : '',
    anio: anio !== null && anio >= CAR_PARTS_FIRST_YEAR && anio <= lastYear() ? anio : null,
    // Un auto por partes no es de ningún sistema, lado ni precio: esos filtros no lo alcanzan.
    sistema: pieces ? sistema : '',
    pieza: pieces ? pieza : '',
    estado: pieces ? multiFilterOf(raw.estado, CONDITIONS) : '',
    lado: pieces ? multiFilterOf(raw.lado, SIDES) : '',
    posicion: pieces ? multiFilterOf(raw.posicion, POSITIONS) : '',
    precioMin: pieces ? precioMin : null,
    precioMax: pieces ? precioMax : null,
    vendedor: multiFilterOf(raw.vendedor, CAR_PARTS_SOURCES),
    orden: pieces && SORTS.has(orden) ? (orden as CarPartsSort) : CAR_PARTS_DEFAULT_SORT,
    pagina: directoryPage(raw.pagina),
  }
}

/** La consulta como parámetros de URL: sólo lo que difiere de la vista por defecto. */
export function carPartsQueryParams(query: CarPartsQuery): Record<string, string> {
  const params: Record<string, string> = {}
  const put = (name: string, value: string | number | null) => {
    if (value !== null && value !== '') params[name] = String(value)
  }
  put('q', query.q)
  put('tipo', query.tipo)
  put('marca', query.marca)
  put('modelo', query.modelo)
  put('anio', query.anio)
  put('sistema', query.sistema)
  put('pieza', query.pieza)
  put('estado', query.estado)
  put('lado', query.lado)
  put('posicion', query.posicion)
  put('precioMin', query.precioMin)
  put('precioMax', query.precioMax)
  put('vendedor', query.vendedor)
  if (query.orden !== CAR_PARTS_DEFAULT_SORT) params.orden = query.orden
  if (query.pagina > 1) params.pagina = String(query.pagina)
  return params
}

/**
 * Dónde vive una consulta: la marca va en la ruta (`/repuestos-de-autos-uruguay/fiat`), que es la
 * página que se comparte y se indexa, y el resto en la query. Dentro de una marca, la búsqueda
 * nunca cambia de página.
 */
export function carPartsLocation(query: CarPartsQuery): {
  path: string
  query: Record<string, string>
} {
  const { marca, ...params } = carPartsQueryParams(query)
  return { path: marca ? carPartsBrandPath(marca) : CAR_PARTS_PATH, query: params }
}
export const carPartsBrandPath = (brandSlug: string): string => `${CAR_PARTS_PATH}/${brandSlug}`

/**
 * La consulta de `/repuestos-de-autos-uruguay/vendidos`: siempre autos por partes. Sólo Facebook dice
 * qué se vendió (classes/closedlistings/sources.ts) y de ahí el directorio no toma piezas sueltas.
 */
export const carPartsClosedRaw = (raw: Record<string, unknown>): Record<string, unknown> => ({
  ...raw,
  tipo: 'vehiculos',
})

/** ¿Hay algún filtro además de la marca de la ruta? Esas URLs son copias finas: `noindex, follow`. */
export function carPartsFiltered(query: CarPartsQuery): boolean {
  return Object.keys(carPartsLocation(query).query).some(name => name !== 'orden')
}

const EMPTY_QUERY = carPartsNormalizeQuery({})

/** Saca uno o varios filtros sin tocar el resto. Siempre vuelve a la página 1. */
export function carPartsQueryWithout(
  query: CarPartsQuery,
  keys: readonly CarPartsQueryKey[]
): CarPartsQuery {
  const next = { ...query, pagina: 1 } as Record<string, unknown>
  for (const key of keys) next[key] = EMPTY_QUERY[key]
  return next as unknown as CarPartsQuery
}

// ── Filtro ─────────────────────────────────────────────────────────────────

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const SEARCH_NOISE = new Set([
  'de',
  'del',
  'la',
  'el',
  'los',
  'las',
  'para',
  'con',
  'un',
  'una',
  'y',
])

/**
 * Cómo se pide una pieza en el mostrador cuando los avisos la escriben de otra manera: «óptica» está
 * publicada como «Semióptica» o «Faro». La palabra encuentra además lo que el job clasificó como esa
 * pieza. Van sin tilde, y valen desde que están escritas enteras («opti» sigue siendo un prefijo).
 */
export const CAR_PARTS_SEARCH_ALIASES: ReadonlyArray<{ pattern: RegExp; pieces: string[] }> = [
  { pattern: /^(?:semi)?optica$/, pieces: ['faro-delantero'] },
  { pattern: /^farol(?:es)?$/, pieces: ['faro', 'faro-delantero', 'farol-trasero'] },
  { pattern: /^(?:calavera|stop)$/, pieces: ['farol-trasero'] },
  { pattern: /^(?:burro|arranque)$/, pieces: ['motor-de-arranque'] },
  { pattern: /^(?:parachoque|paragolpe)$/, pieces: ['paragolpes'] },
  { pattern: /^(?:retrovisor|espejo)$/, pieces: ['espejo'] },
  { pattern: /^(?:valija|baul|porton)$/, pieces: ['porton'] },
  { pattern: /^(?:levanta|alza)(?:vidrio|cristal)$/, pieces: ['levantavidrios'] },
  { pattern: /^(?:culata|tapacilindro)$/, pieces: ['tapa-cilindros'] },
  { pattern: /^(?:ecu|centralita|computadora)$/, pieces: ['computadora'] },
  { pattern: /^(?:homocinetica|semieje|palier)$/, pieces: ['semieje'] },
  { pattern: /^(?:neumatico|cubierta)$/, pieces: ['cubierta'] },
  { pattern: /^(?:silenciador|catalizador|escape)$/, pieces: ['escape'] },
]

/**
 * Las palabras del buscador como prefijos sobre `words` (el job las guarda sin tildes y en
 * minúsculas): un prefijo anclado usa el índice. «Ópticas» busca «optica», que también está en
 * «opticas». Y un número OEM pegado con guiones o espacios se busca además de corrido.
 */
export function carPartsSearchMatch(q: string): Record<string, unknown> | null {
  const plain = q
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
  const prefix = (word: string) => ({ words: { $regex: `^${escapeRegex(word)}` } })
  const words = [...new Set(plain.split(/[^a-z0-9]+/))]
    .filter(word => word.length >= 2 && !SEARCH_NOISE.has(word))
    .slice(0, 6)
    .map(word => (/^[a-z]{4,}s$/.test(word) ? word.slice(0, -1) : word))
  if (!words.length) return null
  const all = {
    $and: words.map(word => {
      const pieces = CAR_PARTS_SEARCH_ALIASES.find(alias => alias.pattern.test(word))?.pieces
      return pieces ? { $or: [prefix(word), { piece: { $in: pieces } }] } : prefix(word)
    }),
  }
  const code = plain.replace(/[^a-z0-9]+/g, '')
  return words.length > 1 && /\d{4}/.test(code) && !/[a-z]{4}/.test(code)
    ? { $or: [all, prefix(code)] }
    : all
}

/** El filtro de una consulta sobre los avisos vigentes. */
export function carPartsMatch(query: CarPartsQuery, now: string): Record<string, unknown> {
  const and: Record<string, unknown>[] = [
    { freshUntil: { $gte: now } },
    { kind: query.tipo === 'vehiculos' ? 'vehiculo' : 'pieza' },
    // Vendido, reservado o pausado en Facebook (docs/app/FB_FOTOS.md); null coincide con el campo ausente.
    { unavailable: null },
  ]
  if (query.marca) and.push({ brandSlug: query.marca })
  if (query.modelo) and.push({ modelSlugs: multiFilterMatch(query.modelo) })
  // Un aviso que no declara los años puede servir: sale, y la tarjeta dice que no los declara.
  if (query.anio !== null)
    and.push({
      $or: [
        { yearFrom: null },
        // «Desde 2012»: sin final declarado, sirve para todos los años que siguen.
        {
          $and: [
            { yearFrom: { $lte: query.anio } },
            { $or: [{ yearTo: null }, { yearTo: { $gte: query.anio } }] },
          ],
        },
      ],
    })
  if (query.sistema) and.push({ system: multiFilterMatch(query.sistema) })
  if (query.pieza) and.push({ piece: multiFilterMatch(query.pieza) })
  if (query.estado) and.push({ condition: multiFilterMatch(query.estado) })
  if (query.lado) and.push({ side: multiFilterMatch(query.lado) })
  if (query.posicion) and.push({ position: multiFilterMatch(query.posicion) })
  if (query.precioMin !== null) and.push({ priceUyu: { $gte: query.precioMin } })
  if (query.precioMax !== null) and.push({ priceUyu: { $lte: query.precioMax, $gt: 0 } })
  if (query.vendedor) and.push({ source: multiFilterMatch(query.vendedor) })
  const search = carPartsSearchMatch(query.q)
  if (search) and.push(search)
  return { $and: and }
}

/** El filtro de la lista: al ordenar por precio sólo entran los avisos que lo publican. */
export function carPartsListMatch(query: CarPartsQuery, now: string): Record<string, unknown> {
  const match = carPartsMatch(query, now)
  return query.orden === 'recientes'
    ? match
    : { $and: [...(match.$and as Record<string, unknown>[]), { priceUyu: { $gt: 0 } }] }
}

/** El desempate por `listingId` hace estable la paginación. */
export function carPartsSortSpec(orden: CarPartsSort): Record<string, 1 | -1> {
  if (orden === 'precio_asc') return { priceUyu: 1, listingId: 1 }
  if (orden === 'precio_desc') return { priceUyu: -1, listingId: 1 }
  // Lo que no dice cuánto cuesta va al final también acá: es lo que menos sirve para comparar.
  return { priced: -1, firstSeen: -1, listingId: 1 }
}

// ── Facetas ────────────────────────────────────────────────────────────────

export interface CarPartsFacet {
  value: string
  label: string
  count: number
}
export interface CarPartsFacets {
  kinds: CarPartsFacet[]
  brands: CarPartsFacet[]
  models: CarPartsFacet[]
  systems: CarPartsFacet[]
  pieces: CarPartsFacet[]
  conditions: CarPartsFacet[]
  sides: CarPartsFacet[]
  positions: CarPartsFacet[]
  sources: CarPartsFacet[]
}
export type CarPartsFacetName = keyof CarPartsFacets

export const carPartsEmptyFacets = (): CarPartsFacets => ({
  kinds: [],
  brands: [],
  models: [],
  systems: [],
  pieces: [],
  conditions: [],
  sides: [],
  positions: [],
  sources: [],
})

/**
 * Cada faceta se cuenta con TODOS los filtros menos el suyo, así cada opción dice cuántos avisos
 * quedarían si se la elige.
 */
export const CAR_PARTS_FACET_SPECS: ReadonlyArray<{
  name: CarPartsFacetName
  field: string
  /** Los filtros que esta faceta suelta para contarse. */
  drops: readonly CarPartsQueryKey[]
  limit: number
}> = Object.freeze([
  {
    name: 'kinds',
    field: 'kind',
    drops: [
      'tipo',
      'sistema',
      'pieza',
      'estado',
      'lado',
      'posicion',
      'precioMin',
      'precioMax',
    ] as const,
    limit: 2,
  },
  { name: 'brands', field: 'brandSlug', drops: ['marca', 'modelo'] as const, limit: 120 },
  { name: 'models', field: 'modelSlugs', drops: ['modelo'] as const, limit: 200 },
  { name: 'systems', field: 'system', drops: ['sistema', 'pieza'] as const, limit: 12 },
  { name: 'pieces', field: 'piece', drops: ['pieza'] as const, limit: 120 },
  { name: 'conditions', field: 'condition', drops: ['estado'] as const, limit: 2 },
  { name: 'sides', field: 'side', drops: ['lado'] as const, limit: 2 },
  { name: 'positions', field: 'position', drops: ['posicion'] as const, limit: 2 },
  { name: 'sources', field: 'source', drops: ['vendedor'] as const, limit: 5 },
])

/** Las facetas que valen para una consulta: sin marca, los modelos serían mil opciones. */
export function carPartsFacetSpecs(query: CarPartsQuery) {
  return CAR_PARTS_FACET_SPECS.filter(
    spec =>
      (spec.name !== 'models' || !!query.marca) &&
      (query.tipo === '' || ['kinds', 'brands', 'models', 'sources'].includes(spec.name))
  )
}

/**
 * Qué cuenta cada faceta. `kinds` mira los dos tipos a la vez, así que su filtro suelta también el
 * `kind` que `carPartsMatch` siempre pone.
 */
export function carPartsFacetFilter(
  query: CarPartsQuery,
  spec: (typeof CAR_PARTS_FACET_SPECS)[number],
  now: string
): Record<string, unknown> {
  const match = carPartsMatch(carPartsQueryWithout(query, spec.drops), now)
  const conditions = match.$and as Record<string, unknown>[]
  return computerFacetMatch(
    { $and: spec.name === 'kinds' ? conditions.filter(row => !('kind' in row)) : conditions },
    spec.field
  )
}

export function carPartsFacetPipeline(
  query: CarPartsQuery,
  spec: (typeof CAR_PARTS_FACET_SPECS)[number],
  now: string
): Record<string, unknown>[] {
  const $match = carPartsFacetFilter(query, spec, now)
  const tail = [{ $sort: { count: -1, _id: 1 } }, { $limit: spec.limit }]
  // `modelNames` va en paralelo a `modelSlugs`: el nombre sale de la misma posición.
  if (spec.name === 'models')
    return [
      { $match },
      { $unwind: { path: '$modelSlugs', includeArrayIndex: 'at' } },
      {
        $group: {
          _id: '$modelSlugs',
          label: { $first: { $arrayElemAt: ['$modelNames', '$at'] } },
          count: { $sum: 1 },
        },
      },
      ...tail,
    ]
  return [
    { $match },
    {
      $group: {
        _id: `$${spec.field}`,
        ...(spec.name === 'brands' ? { label: { $first: '$brand' } } : {}),
        count: { $sum: 1 },
      },
    },
    ...tail,
  ]
}

const CONDITION_LABEL: Readonly<Record<string, string>> = { usado: 'Usados', nuevo: 'Nuevos' }
const SIDE_LABEL: Readonly<Record<string, string>> = {
  izquierdo: 'Izquierdo (conductor)',
  derecho: 'Derecho (acompañante)',
}
const POSITION_LABEL: Readonly<Record<string, string>> = {
  delantero: 'Delantero',
  trasero: 'Trasero',
}

const FACET_LABELERS: Readonly<
  Record<CarPartsFacetName, (value: string, label: string) => string>
> = {
  kinds: value => (value === 'vehiculo' ? 'Autos por partes' : 'Piezas'),
  brands: (value, label) => label || value,
  models: (value, label) => label || value,
  systems: carPartsSystemLabel,
  pieces: carPartsPieceLabel,
  conditions: value => CONDITION_LABEL[value] ?? value,
  sides: value => SIDE_LABEL[value] ?? value,
  positions: value => POSITION_LABEL[value] ?? value,
  sources: value => CAR_PARTS_SOURCE_LABEL[value as CarPartSource] ?? value,
}

export function carPartsLabelFacet(
  name: CarPartsFacetName,
  rows: readonly ComputerFacetRow[]
): CarPartsFacet[] {
  return rows
    .filter(row => row._id != null && row._id !== '')
    .map(row => ({
      value: String(row._id),
      label: FACET_LABELERS[name](String(row._id), typeof row.label === 'string' ? row.label : ''),
      count: row.count,
    }))
}

// ── Respuesta ──────────────────────────────────────────────────────────────

export interface CarPartsListResponse {
  status: 'ok' | 'preparing' | 'unavailable'
  generatedAt: string
  total: number
  page: number
  perPage: number
  items: CarPartPublicListing[]
  facets: CarPartsFacets
  coverage: CarPartsCoverage | null
  /** Los filtros propios de lo que ya no se ofrece; sólo en `/api/repuestos/vendidos`. */
  closed?: ClosedFacets
}

export function carPartsEmptyList(
  query: Pick<CarPartsQuery, 'pagina'>,
  status: CarPartsListResponse['status']
): CarPartsListResponse {
  return {
    status,
    generatedAt: '',
    total: 0,
    page: query.pagina,
    perPage: CAR_PARTS_PER_PAGE,
    items: [],
    facets: carPartsEmptyFacets(),
    coverage: null,
  }
}

/** Una fila como está en la base: con lo que el buscador y la frescura necesitan. */
export type CarPartStoredListing = CarPartPublicListing & {
  words: string[]
  priced: number
  firstSeen: string
  freshUntil: string
}

/** La respuesta de la ruta armada en memoria, para la vista previa de dev (`REPUESTOS_PREVIEW_FILE`). */
export function carPartsListInMemory(
  rows: readonly CarPartStoredListing[],
  meta: CarPartMetaDoc | null,
  query: CarPartsQuery,
  now: string
): CarPartsListResponse {
  const matches = (filter: Record<string, unknown>) =>
    rows.filter(row => carPartsStoredMatches(filter, row))
  const matched = computerSortRows(
    matches(carPartsListMatch(query, now)),
    carPartsSortSpec(query.orden)
  )
  const facets = carPartsEmptyFacets()
  for (const spec of carPartsFacetSpecs(query)) {
    const groups = new Map<string, ComputerFacetRow>()
    for (const row of matches(carPartsFacetFilter(query, spec, now))) {
      const ids = [row[spec.field as keyof CarPartStoredListing]].flat() as string[]
      ids.forEach((id, index) => {
        const label = spec.name === 'models' ? row.modelNames[index] : row.brand
        const group = groups.get(id) ?? { _id: id, label, count: 0 }
        group.count += 1
        groups.set(id, group)
      })
    }
    facets[spec.name] = carPartsLabelFacet(
      spec.name,
      [...groups.values()].sort((a, b) => b.count - a.count).slice(0, spec.limit)
    )
  }
  const start = (query.pagina - 1) * CAR_PARTS_PER_PAGE
  const coverage = carPartsCoverageOf(meta)
  return {
    status: meta ? 'ok' : 'preparing',
    generatedAt: coverage?.generatedAt ?? '',
    total: matched.length,
    page: query.pagina,
    perPage: CAR_PARTS_PER_PAGE,
    items: matched.slice(start, start + CAR_PARTS_PER_PAGE),
    facets,
    coverage,
  }
}

/** El evaluador compartido lee `$regex` sobre textos; acá `words` es un arreglo. */
export function carPartsStoredMatches(
  filter: Record<string, unknown>,
  row: CarPartStoredListing
): boolean {
  if (Array.isArray(filter.$and))
    return (filter.$and as Record<string, unknown>[]).every(sub => carPartsStoredMatches(sub, row))
  if (Array.isArray(filter.$or))
    return (filter.$or as Record<string, unknown>[]).some(sub => carPartsStoredMatches(sub, row))
  if ('words' in filter) {
    const pattern = new RegExp(String((filter.words as { $regex: string }).$regex))
    return row.words.some(word => pattern.test(word))
  }
  return computerFilterMatches(filter, row)
}

// ── Resumen de una marca o de un modelo ────────────────────────────────────

export interface CarPartsPiecePrice {
  piece: string
  label: string
  count: number
  /** Mediana de lo que se pide, en pesos; null con menos de `CAR_PARTS_MEDIAN_MIN` precios. */
  usedMedian: number | null
  newMedian: number | null
}

/** `/api/repuestos/resumen`: lo que hay para una marca, o para un modelo y su año. */
export interface CarPartsSummary {
  brand: string
  brandSlug: string
  model: string | null
  modelSlug: string | null
  year: number | null
  /** Piezas sueltas vigentes, con los avisos sin año declarado. */
  total: number
  used: number
  fresh: number
  vehicles: number
  pieces: CarPartsPiecePrice[]
  /** Autos de esa marca o modelo en venta en /autos-usados-uruguay. */
  carsForSale: number
}

const median = (values: number[]): number | null => {
  if (values.length < CAR_PARTS_MEDIAN_MIN) return null
  const sorted = [...values].sort((a, b) => a - b)
  const middle = sorted.length >> 1
  return Math.round(
    sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2
  )
}

/** Usado y nuevo nunca se promedian juntos: son dos mercados. */
export function carPartsPiecePrices(
  rows: ReadonlyArray<Pick<CarPartPublicListing, 'piece' | 'condition' | 'priceUyu'>>
): CarPartsPiecePrice[] {
  const groups = new Map<string, { count: number; usado: number[]; nuevo: number[] }>()
  for (const row of rows) {
    if (!row.piece) continue
    const group = groups.get(row.piece) ?? { count: 0, usado: [], nuevo: [] }
    group.count += 1
    if (row.priceUyu) group[row.condition].push(row.priceUyu)
    groups.set(row.piece, group)
  }
  return [...groups]
    .map(([piece, group]) => ({
      piece,
      label: carPartsPieceLabel(piece),
      count: group.count,
      usedMedian: median(group.usado),
      newMedian: median(group.nuevo),
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'es'))
}

// ── Textos ─────────────────────────────────────────────────────────────────

export const carPartsNumber = (value: number): string => value.toLocaleString('es-UY')
export const carPartsMoney = (value: number, currency: 'UYU' | 'USD' = 'UYU'): string =>
  `${currency === 'USD' ? 'US$' : '$'}\u00A0${carPartsNumber(Math.round(value))}`

export function carPartsLongDate(value: string | null | undefined): string {
  const date = new Date(value ?? '')
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('es-UY', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'America/Montevideo',
      })
}

export function carPartsPriceLine(
  row: Pick<CarPartPublicListing, 'price' | 'currency' | 'priceUyu'>
): { main: string; pesos: string | null } {
  if (row.priceUyu === null) return { main: 'A consultar', pesos: null }
  return row.currency === 'USD' && row.price
    ? { main: carPartsMoney(row.price, 'USD'), pesos: `≈ ${carPartsMoney(row.priceUyu)}` }
    : { main: carPartsMoney(row.priceUyu), pesos: null }
}

/** «Faro delantero u óptica · Usado», «Auto por partes». */
export function carPartsKindLine(row: CarPartPublicListing): string {
  if (row.kind === 'vehiculo') return 'Auto por partes'
  const name = row.piece ? carPartsPieceLabel(row.piece) : carPartsSystemLabel(row.system)
  return `${name} · ${row.condition === 'usado' ? 'Usado' : 'Nuevo'}`
}

/** «Chevrolet Corsa, Agile»; lo que escribió la fuente si no se reconoce el modelo. */
export function carPartsCarLine(
  row: Pick<CarPartPublicListing, 'brand' | 'modelNames' | 'modelLabel'>
): string {
  const label = row.modelLabel ?? ''
  if (row.modelNames.length) return `${row.brand} ${row.modelNames.join(', ')}`
  return label.toLowerCase().includes(row.brand.toLowerCase())
    ? label
    : `${row.brand} ${label}`.trim()
}

export function carPartsYearsLine(row: Pick<CarPartPublicListing, 'yearFrom' | 'yearTo'>): string {
  if (row.yearFrom === null) return ''
  if (row.yearTo === null) return `Desde ${row.yearFrom}`
  return row.yearTo === row.yearFrom ? String(row.yearFrom) : `${row.yearFrom} a ${row.yearTo}`
}

/** «Delantero izquierdo». Vacío si el aviso no lo dice. */
export function carPartsPlaceLine(row: Pick<CarPartPublicListing, 'side' | 'position'>): string {
  const line = [row.position, row.side].filter(Boolean).join(' ')
  return line.charAt(0).toUpperCase() + line.slice(1)
}

export function carPartsSourceLine(
  row: Pick<CarPartPublicListing, 'source' | 'sellerName'>
): string {
  const source = CAR_PARTS_SOURCE_LABEL[row.source]
  return row.sellerName && row.sellerName !== source ? `${row.sellerName} · ${source}` : source
}

/** Qué lista es, al lado del conteo: «Frenos · Fiat Uno», «Autos por partes · Chevrolet». */
export function carPartsListLabel(query: CarPartsQuery, facets?: CarPartsFacets): string {
  const named = (rows: readonly CarPartsFacet[] | undefined, value: string) =>
    rows?.find(row => row.value === value)?.label ?? ''
  const models = multiFilterList(query.modelo)
    .map(model => named(facets?.models, model))
    .filter(Boolean)
    .join(' o ')
  const car = [named(facets?.brands, query.marca), models].filter(Boolean).join(' ')
  const what =
    query.tipo === 'vehiculos'
      ? 'Autos por partes'
      : query.pieza
        ? multiFilterLabel(query.pieza, carPartsPieceLabel)
        : query.sistema
          ? multiFilterLabel(query.sistema, carPartsSystemLabel)
          : 'Repuestos'
  return car ? `${what} · ${car}` : what
}

export interface CarPartsFilterChip {
  key: string
  keys: CarPartsQueryKey[]
  label: string
}

/** Los filtros puestos, en el orden en que se busca una pieza: el auto primero, la pieza después. */
export function carPartsFilterChips(
  query: CarPartsQuery,
  facets?: CarPartsFacets
): CarPartsFilterChip[] {
  const chips: Array<Omit<CarPartsFilterChip, 'key'>> = []
  const named = (rows: readonly CarPartsFacet[] | undefined, value: string) =>
    rows?.find(row => row.value === value)?.label ?? value
  if (query.q) chips.push({ keys: ['q'], label: `"${query.q}"` })
  if (query.marca)
    chips.push({ keys: ['marca', 'modelo'], label: named(facets?.brands, query.marca) })
  if (query.modelo)
    chips.push({
      keys: ['modelo'],
      label: multiFilterLabel(query.modelo, model => named(facets?.models, model)),
    })
  if (query.anio !== null) chips.push({ keys: ['anio'], label: `Año ${query.anio}` })
  if (query.sistema)
    chips.push({
      keys: ['sistema', 'pieza'],
      label: multiFilterLabel(query.sistema, carPartsSystemLabel),
    })
  if (query.pieza)
    chips.push({ keys: ['pieza'], label: multiFilterLabel(query.pieza, carPartsPieceLabel) })
  if (query.estado)
    chips.push({
      keys: ['estado'],
      label: multiFilterLabel(query.estado, item => FACET_LABELERS.conditions(item, '')),
    })
  if (query.lado)
    chips.push({ keys: ['lado'], label: `Lado ${multiFilterLabel(query.lado, side => side)}` })
  if (query.posicion)
    chips.push({
      keys: ['posicion'],
      label: multiFilterLabel(query.posicion, item => FACET_LABELERS.positions(item, '')),
    })
  if (query.precioMin !== null && query.precioMax !== null)
    chips.push({
      keys: ['precioMin', 'precioMax'],
      label: `${carPartsMoney(query.precioMin)} a ${carPartsMoney(query.precioMax)}`,
    })
  else if (query.precioMin !== null)
    chips.push({ keys: ['precioMin'], label: `Desde ${carPartsMoney(query.precioMin)}` })
  else if (query.precioMax !== null)
    chips.push({ keys: ['precioMax'], label: `Hasta ${carPartsMoney(query.precioMax)}` })
  if (query.vendedor)
    chips.push({
      keys: ['vendedor'],
      label: multiFilterLabel(query.vendedor, item => FACET_LABELERS.sources(item, '')),
    })
  return chips.map(chip => ({ ...chip, key: chip.keys.join('+') }))
}
