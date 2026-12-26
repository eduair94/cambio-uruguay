// /casas-contenedor-uruguay y /contenedores-uruguay: casas contenedor, contenedores marítimos y
// refrigerados, oficinas y módulos, en venta y en alquiler, de Mercado Libre, Facebook Marketplace y
// las listas de precios de empresas uruguayas.
//
// Lo escribe `sync_contenedores.ts` (classes/contenedores/) en la APP DB: una fila por aviso
// (`contenedorlistings`) y un documento por corrida (`contenedormetas`). Son unas decenas o cientos de
// filas, así que la ruta las lee todas y este archivo filtra, cuenta y pagina en memoria: una sola
// definición de qué cumple cada filtro (la forma de utils/solarEquipment.ts).
//
// Las dos páginas son dos ámbitos de los mismos datos y ningún aviso está en las dos.
//
// `app/utils` es un espacio de auto-import plano: todo lleva el prefijo `contenedor`/`CONTENEDOR_`.
import { foldSearchText } from './bankosSearch'
import type { DirectoryPriceTile } from './directoryPriceTiles'
import { multiFilterLabel, multiFilterLike, multiFilterList, multiFilterOf } from './multiFilter'
import { orderedRange } from './orderedRange'
import { directoryPage } from './pageWithinResults'
import { solarUsd as usd, solarUsdRange as usdRange } from './solarFormat'

/** Espejo de `CONTENEDOR_META_KEY` en classes/contenedores/store.ts. */
export const CONTENEDOR_META_ID = 'contenedores-uruguay'
export const CONTENEDOR_PER_PAGE = 24
/** El encabezado de la lista: adonde llevan una cifra y la paginación. */
export const CONTENEDOR_ANCHOR = 'contenedores-resultados'
/** Tope de filas que lee la ruta: varias veces lo que publica una corrida. */
export const CONTENEDOR_MAX_ROWS = 3_000
/** Si la corrida no dice su ventana de frescura, la del job. */
export const CONTENEDOR_FRESH_DAYS_FALLBACK = 3

// ── Forma pública ──────────────────────────────────────────────────────────

export const CONTENEDOR_KINDS = ['casa', 'maritimo', 'refrigerado', 'modulo'] as const
export type ContenedorKind = (typeof CONTENEDOR_KINDS)[number]
export const CONTENEDOR_OPS = ['venta', 'alquiler'] as const
export type ContenedorOp = (typeof CONTENEDOR_OPS)[number]
export const CONTENEDOR_USES = [
  'oficina',
  'local',
  'bano',
  'vestuario',
  'barbacoa',
  'deposito',
  'obrador',
] as const
export type ContenedorUse = (typeof CONTENEDOR_USES)[number]

/** Una de las dos páginas. */
export type ContenedorScope = 'casas' | 'contenedores'
export const CONTENEDOR_PATHS: Readonly<Record<ContenedorScope, string>> = Object.freeze({
  casas: '/casas-contenedor-uruguay',
  contenedores: '/contenedores-uruguay',
})
export const contenedorScopeOf = (value: unknown): ContenedorScope =>
  value === 'casas' ? 'casas' : 'contenedores'
const inScope = (scope: ContenedorScope, kind: ContenedorKind) =>
  (kind === 'casa') === (scope === 'casas')

/** Una fila tal como la sirve la API (`CONTENEDOR_PROJECTION`). */
export interface ContenedorListing {
  listingId: string
  kind: ContenedorKind
  op: ContenedorOp
  source: 'store' | 'mercadolibre' | 'facebook'
  sellerKey: string
  sellerName: string
  officialStore: boolean
  title: string
  url: string
  image: string | null
  price: number
  currency: 'UYU' | 'USD'
  priceUsd: number
  /** Facebook dijo pesos y el monto sólo cierra en dólares. */
  currencyInferred: boolean
  /** Lista de precios de una empresa: desde cuánto sale ese modelo. */
  fromPrice: boolean
  /** El vendedor publica el precio «+ IVA». */
  plusVat: boolean
  department: string | null
  neighborhood: string | null
  location: string | null
  firstSeen: string
  feet: 10 | 20 | 40 | 45 | null
  modules: number | null
  highCube: boolean
  state: 'nuevo' | 'usado' | null
  oneTrip: boolean
  m2: number | null
  /** 0 = monoambiente. */
  bedrooms: number | null
  bathrooms: number | null
  uses: ContenedorUse[]
  insulated: boolean
  equipped: boolean
  financing: boolean
  delivery: boolean
  unfinished: boolean
  /** El precio incluye el terreno (true), dice que no (false) o no lo dice (null). */
  land: boolean | null
  /** Casa en venta que el aviso ubica en un lugar sin decir si el precio incluye el terreno. */
  sited: boolean
}

/** Los campos que viajan al navegador: nada de lo que el job guarda sólo para sí. */
export const CONTENEDOR_PROJECTION: Readonly<Record<keyof ContenedorListing | '_id', 0 | 1>> =
  Object.freeze({
    _id: 0,
    listingId: 1,
    kind: 1,
    op: 1,
    source: 1,
    sellerKey: 1,
    sellerName: 1,
    officialStore: 1,
    title: 1,
    url: 1,
    image: 1,
    price: 1,
    currency: 1,
    priceUsd: 1,
    currencyInferred: 1,
    fromPrice: 1,
    plusVat: 1,
    department: 1,
    neighborhood: 1,
    location: 1,
    firstSeen: 1,
    feet: 1,
    modules: 1,
    highCube: 1,
    state: 1,
    oneTrip: 1,
    m2: 1,
    bedrooms: 1,
    bathrooms: 1,
    uses: 1,
    insulated: 1,
    equipped: 1,
    financing: 1,
    delivery: 1,
    unfinished: 1,
    land: 1,
    sited: 1,
  })

/** El precio pedido típico de un corte (tipo × operación × tamaño, dormitorios o estado), en dólares. */
export interface ContenedorSummaryRow {
  kind: ContenedorKind
  op: ContenedorOp
  dim: 'total' | 'tamano' | 'dormitorios' | 'estado'
  key: string
  label: string
  medianUsd: number
  p25Usd: number
  p75Usd: number
  minUsd: number
  n: number
}

/** El documento de la última corrida, tal como lo guarda el job. */
export interface ContenedorMetaDoc {
  key: string
  generatedAt: string
  usdUyu: number
  listings: number
  counts: Record<string, number>
  runs: Array<{ key: string; ok: boolean; listings: number; note?: string }>
  summary: ContenedorSummaryRow[]
  freshDays: number
}

/** Lo que la página necesita de la corrida: sin las notas internas de cada fuente. */
export interface ContenedorCoverage {
  generatedAt: string
  /** Avisos publicados en ESTA página, sin filtros. */
  listings: number
  summary: ContenedorSummaryRow[]
  runs: Array<{ key: string; ok: boolean; listings: number }>
}

/** Cada fuente de la corrida (`runs[].key`, sync_contenedores.ts). */
export const CONTENEDOR_RUN_NAMES: Readonly<Record<string, string>> = Object.freeze({
  mercadolibre: 'Mercado Libre',
  facebook: 'Facebook Marketplace',
  empresas: 'Listas de precios de empresas',
})
/** Las empresas cuya lista se lee (`sellerKey` de classes/contenedores/companies.ts). */
export const CONTENEDOR_COMPANIES: Readonly<Record<string, string>> = Object.freeze({
  multicontainer: 'Multicontainer',
  contenedorescasas: 'Contenedores Casas',
  cacontainers: 'CA Containers UY',
  misterconstrucciones: 'Mister Construcciones',
})

// ── Vocabulario ────────────────────────────────────────────────────────────

export const CONTENEDOR_KIND_LABEL: Readonly<Record<ContenedorKind, string>> = Object.freeze({
  casa: 'Casa contenedor',
  maritimo: 'Contenedor marítimo',
  refrigerado: 'Contenedor refrigerado',
  modulo: 'Oficina o módulo',
})
export const CONTENEDOR_KIND_PLURAL: Readonly<Record<ContenedorKind, string>> = Object.freeze({
  casa: 'Casas contenedor',
  maritimo: 'Contenedores marítimos',
  refrigerado: 'Contenedores refrigerados',
  modulo: 'Oficinas y módulos',
})
export const CONTENEDOR_KIND_ICON: Readonly<Record<ContenedorKind, string>> = Object.freeze({
  casa: 'mdi-home-variant-outline',
  maritimo: 'mdi-truck-cargo-container',
  refrigerado: 'mdi-snowflake',
  modulo: 'mdi-office-building-outline',
})
const OP_LABEL: Readonly<Record<ContenedorOp, string>> = Object.freeze({
  venta: 'En venta',
  alquiler: 'En alquiler',
})
const USE_LABEL: Readonly<Record<ContenedorUse, string>> = Object.freeze({
  oficina: 'Oficina',
  local: 'Local comercial',
  bano: 'Baño o sanitario',
  vestuario: 'Vestuario',
  barbacoa: 'Barbacoa',
  deposito: 'Depósito',
  obrador: 'Obrador',
})
const FEET = ['10', '20', '40', '45'] as const
const STATE_LABEL = { nuevo: 'Nuevo o de un solo viaje', usado: 'Usado' } as const
const BEDROOM_LABEL = {
  '0': 'Monoambiente',
  '1': '1 dormitorio',
  '2': '2 dormitorios',
  '3': '3 o más',
} as const
const LAND_LABEL = { con: 'Con terreno', sin: 'Sin terreno', nodice: 'No lo dice' } as const
const SOURCE_LABEL: Readonly<Record<string, string>> = Object.freeze({
  mercadolibre: 'Mercado Libre',
  facebook: 'Facebook Marketplace',
  ...CONTENEDOR_COMPANIES,
})

/** Lo que el aviso tiene que decir para cumplir cada opción de «Tiene que incluir». */
const EXTRAS = {
  aislado: { label: 'Aislación', has: (row: ContenedorListing) => row.insulated },
  equipado: { label: 'Equipado', has: (row: ContenedorListing) => row.equipped },
  bano: {
    label: 'Baño',
    has: (row: ContenedorListing) => (row.bathrooms ?? 0) > 0 || row.uses.includes('bano'),
  },
  highcube: { label: 'High Cube', has: (row: ContenedorListing) => row.highCube },
  entrega: { label: 'Entrega o flete', has: (row: ContenedorListing) => row.delivery },
  financia: { label: 'Financiación', has: (row: ContenedorListing) => row.financing },
} as const
type ContenedorExtra = keyof typeof EXTRAS
const EXTRA_KEYS = Object.keys(EXTRAS) as ContenedorExtra[]

export type ContenedorSort = 'precio_asc' | 'precio_desc' | 'm2' | 'recientes'
export const CONTENEDOR_DEFAULT_SORT: ContenedorSort = 'precio_asc'
export const CONTENEDOR_SORT_ITEMS: ReadonlyArray<{
  title: string
  value: ContenedorSort
  short: string
}> = Object.freeze([
  { title: 'Menor precio', value: 'precio_asc', short: 'Menor precio' },
  { title: 'Mayor precio', value: 'precio_desc', short: 'Mayor precio' },
  { title: 'Menor precio por m²', value: 'm2', short: 'Precio por m²' },
  { title: 'Más recientes', value: 'recientes', short: 'Más recientes' },
])

/** Lo que puede viajar a la medición: opciones de una lista fija, nunca texto, precio ni lugar. */
export const CONTENEDOR_TRACKED_VALUES: Readonly<Record<string, readonly string[]>> = Object.freeze(
  {
    op: CONTENEDOR_OPS,
    tipo: CONTENEDOR_KINDS,
    tamano: FEET,
    dormitorios: Object.keys(BEDROOM_LABEL),
    estado: Object.keys(STATE_LABEL),
    uso: CONTENEDOR_USES,
    incluye: EXTRA_KEYS,
    terreno: Object.keys(LAND_LABEL),
    vende: Object.keys(SOURCE_LABEL),
  }
)
export const CONTENEDOR_TRACKED_SORTS: readonly string[] = CONTENEDOR_SORT_ITEMS.map(
  item => item.value
)

// ── Consulta ───────────────────────────────────────────────────────────────

/** Los filtros de lista: cada uno acepta varias opciones separadas por coma. */
export const CONTENEDOR_LISTS = [
  'op',
  'tipo',
  'dormitorios',
  'tamano',
  'uso',
  'estado',
  'incluye',
  'terreno',
  'departamento',
  'vende',
] as const
export type ContenedorListName = (typeof CONTENEDOR_LISTS)[number]
const NUMBERS = ['precioMinUsd', 'precioMaxUsd', 'm2Min', 'm2Max'] as const

export type ContenedorQuery = Record<ContenedorListName, string> &
  Record<(typeof NUMBERS)[number], number | null> & {
    q: string
    orden: ContenedorSort
    pagina: number
  }
export type ContenedorQueryKey = keyof ContenedorQuery

const text = (value: unknown, max: number): string => {
  const raw = Array.isArray(value) ? value[0] : value
  return typeof raw === 'string' ? raw.trim().slice(0, max) : ''
}
const positive = (value: unknown): number | null => {
  const raw = Number(text(value, 12).replace(/[.\s]/g, '').replace(',', '.'))
  return Number.isFinite(raw) && raw > 0 ? Math.min(Math.round(raw), 10_000_000) : null
}
const PLACE = /^[\p{L} .'-]{2,40}$/u

export function contenedorNormalize(raw: Record<string, unknown>): ContenedorQuery {
  const [precioMinUsd, precioMaxUsd] = orderedRange(
    positive(raw.precioMinUsd),
    positive(raw.precioMaxUsd)
  )
  const [m2Min, m2Max] = orderedRange(positive(raw.m2Min), positive(raw.m2Max))
  const closed = (name: keyof typeof CONTENEDOR_TRACKED_VALUES) =>
    multiFilterOf(raw[name], CONTENEDOR_TRACKED_VALUES[name]!)
  const op = closed('op')
  const terreno = closed('terreno')
  const asked = text(raw.orden, 16) as ContenedorSort
  // Un alquiler y una casa con terreno no tienen precio por m²: ese orden dejaría la lista vacía.
  const orden = asked === 'm2' && (op === 'alquiler' || terreno === 'con') ? '' : asked
  return {
    q: text(raw.q, 80),
    op,
    tipo: closed('tipo'),
    dormitorios: closed('dormitorios'),
    tamano: closed('tamano'),
    uso: closed('uso'),
    estado: closed('estado'),
    incluye: closed('incluye'),
    terreno,
    departamento: multiFilterLike(raw.departamento, PLACE),
    vende: closed('vende'),
    precioMinUsd,
    precioMaxUsd,
    m2Min,
    m2Max,
    orden: orden && CONTENEDOR_TRACKED_SORTS.includes(orden) ? orden : CONTENEDOR_DEFAULT_SORT,
    pagina: directoryPage(raw.pagina),
  }
}

/** La consulta como parámetros de URL: sólo lo que difiere de la vista por defecto. */
export function contenedorParams(query: ContenedorQuery): Record<string, string> {
  const params: Record<string, string> = {}
  for (const name of ['q', ...CONTENEDOR_LISTS] as const)
    if (query[name]) params[name] = query[name]
  for (const name of NUMBERS) if (query[name] != null) params[name] = String(query[name])
  if (query.orden !== CONTENEDOR_DEFAULT_SORT) params.orden = query.orden
  if (query.pagina > 1) params.pagina = String(query.pagina)
  return params
}

/** Sin filtros, orden ni página: la única vista que se indexa. */
export const contenedorPristine = (query: ContenedorQuery): boolean =>
  !Object.keys(contenedorParams(query)).length

const EMPTY_QUERY = contenedorNormalize({})

/** Saca uno o varios filtros sin tocar el resto (los chips). Siempre vuelve a la página 1. */
export function contenedorWithout(
  query: ContenedorQuery,
  keys: readonly ContenedorQueryKey[]
): ContenedorQuery {
  const reset = Object.fromEntries(keys.map(key => [key, EMPTY_QUERY[key]]))
  return { ...query, ...reset, pagina: 1 }
}

// ── Etiquetas ──────────────────────────────────────────────────────────────

/** La superficie que dice el aviso o, si no la dice, la de las cajas que la forman (20 pies ≈ 15 m²). */
export function contenedorM2(
  row: Pick<ContenedorListing, 'm2' | 'feet' | 'modules'>
): { value: number; approx: boolean } | null {
  if (row.m2 != null) return { value: row.m2, approx: false }
  if (row.feet !== 20 && row.feet !== 40) return null
  return { value: (row.feet === 40 ? 30 : 15) * (row.modules ?? 1), approx: true }
}

/** Dólares por m²: sólo una venta cuyo precio no incluye, ni parece incluir, un terreno. */
export function contenedorUsdPerM2(row: ContenedorListing): number | null {
  const size = contenedorM2(row)
  return row.op === 'venta' && !row.land && !row.sited && size ? row.priceUsd / size.value : null
}

export interface ContenedorPriceLine {
  main: string
  /** «desde», «por mes», «+ IVA»: lo que cambia qué se está comparando. */
  notes: string[]
}
export function contenedorPriceLine(
  row: Pick<
    ContenedorListing,
    'price' | 'currency' | 'priceUsd' | 'op' | 'fromPrice' | 'plusVat' | 'currencyInferred'
  >
): ContenedorPriceLine {
  const amount =
    row.currency === 'USD'
      ? usd(row.price)
      : `$\u00A0${Math.round(row.price).toLocaleString('es-UY')}`
  const notes: string[] = []
  if (row.op === 'alquiler') notes.push('por mes')
  if (row.plusVat) notes.push('+ IVA')
  if (row.currency === 'UYU') notes.push(`unos ${usd(row.priceUsd)}`)
  return { main: row.fromPrice ? `Desde ${amount}` : amount, notes }
}

const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`

/** «Casa contenedor · En alquiler»: qué es, y la operación cuando no es la de siempre. */
export const contenedorKindLine = (row: Pick<ContenedorListing, 'kind' | 'op'>): string =>
  [CONTENEDOR_KIND_LABEL[row.kind], row.op === 'alquiler' ? OP_LABEL.alquiler : '']
    .filter(Boolean)
    .join(' · ')

/** Lo que dice el aviso, en el orden en que se compara. */
export function contenedorSpecs(row: ContenedorListing): string[] {
  const chips: string[] = []
  const size = contenedorM2(row)
  if (row.feet)
    chips.push(
      `${row.modules && row.modules > 1 ? `${row.modules} × ` : ''}${row.feet} pies${row.highCube ? ' High Cube' : ''}`
    )
  else if (row.highCube) chips.push('High Cube')
  if (size && row.kind !== 'maritimo') chips.push(`${size.approx ? '≈ ' : ''}${size.value} m²`)
  if (row.bedrooms != null)
    chips.push(row.bedrooms ? count(row.bedrooms, 'dormitorio', 'dormitorios') : 'Monoambiente')
  if (row.bathrooms) chips.push(count(row.bathrooms, 'baño', 'baños'))
  if (row.oneTrip) chips.push('Un solo viaje')
  else if (row.state) chips.push(row.state === 'nuevo' ? 'Nuevo' : 'Usado')
  if (row.kind === 'modulo')
    chips.push(
      ...row.uses.filter(use => use !== 'bano' || !row.bathrooms).map(use => USE_LABEL[use])
    )
  if (row.unfinished) chips.push('A terminar')
  if (row.insulated) chips.push('Aislado')
  if (row.equipped) chips.push('Equipado')
  if (row.land) chips.push('Con terreno')
  if (row.delivery) chips.push('Con entrega')
  if (row.financing) chips.push('Financia')
  return chips
}

export const contenedorSeller = (
  row: Pick<ContenedorListing, 'source' | 'sellerName' | 'officialStore'>
): string => {
  if (row.source === 'store') return row.sellerName
  if (row.source === 'facebook') return SOURCE_LABEL.facebook!
  return row.officialStore ? 'Mercado Libre · tienda oficial' : SOURCE_LABEL.mercadolibre!
}

export const contenedorPlace = (
  row: Pick<ContenedorListing, 'department' | 'neighborhood' | 'location'>
): string => [row.neighborhood, row.department].filter(Boolean).join(', ') || (row.location ?? '')

export function contenedorDate(value: string | null | undefined): string {
  const date = new Date(value ?? '')
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Montevideo',
  })
}

// ── Filtro ─────────────────────────────────────────────────────────────────

/** Cada empresa por separado; Mercado Libre y Facebook, una sola opción cada uno. */
const sellerOf = (row: ContenedorListing) => (row.source === 'store' ? row.sellerKey : row.source)

/** Qué opciones de cada filtro cumple un aviso. Lo que el aviso no dice no cumple ninguna. */
const VALUES: Readonly<Record<ContenedorListName, (row: ContenedorListing) => string[]>> =
  Object.freeze({
    op: row => [row.op],
    tipo: row => [row.kind],
    dormitorios: row => (row.bedrooms == null ? [] : [String(Math.min(row.bedrooms, 3))]),
    tamano: row => (row.feet == null ? [] : [String(row.feet)]),
    uso: row => row.uses,
    estado: row => (row.state ? [row.state] : []),
    incluye: row => EXTRA_KEYS.filter(extra => EXTRAS[extra].has(row)),
    terreno: row => [row.land == null ? 'nodice' : row.land ? 'con' : 'sin'],
    departamento: row => (row.department ? [row.department] : []),
    vende: row => [sellerOf(row)],
  })

const LABELS: Readonly<Record<ContenedorListName, (value: string) => string>> = Object.freeze({
  op: value => OP_LABEL[value as ContenedorOp],
  tipo: value => CONTENEDOR_KIND_PLURAL[value as ContenedorKind],
  dormitorios: value => BEDROOM_LABEL[value as keyof typeof BEDROOM_LABEL],
  tamano: value => `${value} pies`,
  uso: value => USE_LABEL[value as ContenedorUse],
  estado: value => STATE_LABEL[value as keyof typeof STATE_LABEL],
  incluye: value => EXTRAS[value as ContenedorExtra].label,
  terreno: value => LAND_LABEL[value as keyof typeof LAND_LABEL],
  departamento: value => value,
  vende: value => SOURCE_LABEL[value] ?? value,
})

function matchesList(row: ContenedorListing, name: ContenedorListName, chosen: string): boolean {
  if (!chosen) return true
  const values = VALUES[name](row)
  const wanted = multiFilterList(chosen)
  // «Aislación» y «Baño» son dos exigencias; «20 pies» y «40 pies», dos alternativas.
  return name === 'incluye'
    ? wanted.every(value => values.includes(value))
    : wanted.some(value => values.includes(value))
}

export function contenedorMatches(row: ContenedorListing, query: ContenedorQuery): boolean {
  if (!CONTENEDOR_LISTS.every(name => matchesList(row, name, query[name]))) return false
  if (query.precioMinUsd != null && row.priceUsd < query.precioMinUsd) return false
  if (query.precioMaxUsd != null && row.priceUsd > query.precioMaxUsd) return false
  if (query.m2Min != null || query.m2Max != null) {
    const size = contenedorM2(row)
    if (!size) return false
    if (query.m2Min != null && size.value < query.m2Min) return false
    if (query.m2Max != null && size.value > query.m2Max) return false
  }
  // El orden por m² sólo tiene sentido entre los que lo tienen.
  if (query.orden === 'm2' && contenedorUsdPerM2(row) == null) return false
  if (!query.q) return true
  const haystack = foldSearchText(`${row.title} ${row.sellerName} ${contenedorPlace(row)}`)
  return foldSearchText(query.q)
    .split(' ')
    .every(word => haystack.includes(word))
}

/**
 * Una venta y un alquiler mensual no se comparan por precio: primero las ventas, después los
 * alquileres. El desempate por `listingId` hace estable la paginación.
 */
function compare(orden: ContenedorSort) {
  return (a: ContenedorListing, b: ContenedorListing): number => {
    const op = CONTENEDOR_OPS.indexOf(a.op) - CONTENEDOR_OPS.indexOf(b.op)
    const tie = op || a.priceUsd - b.priceUsd || a.listingId.localeCompare(b.listingId)
    if (orden === 'recientes') return b.firstSeen.localeCompare(a.firstSeen) || tie
    if (orden === 'precio_desc') return op || b.priceUsd - a.priceUsd || tie
    if (orden === 'm2') return contenedorUsdPerM2(a)! - contenedorUsdPerM2(b)! || tie
    return tie
  }
}

// ── Facetas y respuesta ────────────────────────────────────────────────────

/** La forma que pide `DirectoryManySelect`: `title` con el conteo en la lista, `label` en la ficha. */
export interface ContenedorFacet {
  value: string
  label: string
  title: string
}
export type ContenedorFacets = Record<ContenedorListName, ContenedorFacet[]>

/** Las opciones que se ordenan por su lista y no por cuántos avisos tienen. */
const ORDERED = new Set<ContenedorListName>(['op', 'dormitorios', 'tamano', 'terreno'])

/**
 * Cada opción con cuántos avisos quedarían al elegirla. Una lista de alternativas se cuenta sin su
 * propio filtro; «Tiene que incluir» suma exigencias, así que se cuenta con las ya puestas.
 */
function facetOf(
  rows: readonly ContenedorListing[],
  query: ContenedorQuery,
  name: ContenedorListName
): ContenedorFacet[] {
  const relaxed = name === 'incluye' ? { ...query } : { ...query, [name]: '' }
  // Elegir un alquiler o «con terreno» apaga el orden por m²: sus conteos no lo aplican.
  if (name === 'op' || name === 'terreno') relaxed.orden = CONTENEDOR_DEFAULT_SORT
  const found = new Map<string, number>()
  for (const row of rows) {
    if (!contenedorMatches(row, relaxed)) continue
    for (const value of VALUES[name](row)) found.set(value, (found.get(value) ?? 0) + 1)
  }
  const order = CONTENEDOR_TRACKED_VALUES[name] ?? []
  return [...found]
    .map(([value, total]) => ({ value, total, label: LABELS[name](value) }))
    .sort((a, b) =>
      ORDERED.has(name)
        ? order.indexOf(a.value) - order.indexOf(b.value)
        : b.total - a.total || a.label.localeCompare(b.label, 'es')
    )
    .map(({ value, total, label }) => ({ value, label, title: `${label} (${total})` }))
}

const facetsWith = (build: (name: ContenedorListName) => ContenedorFacet[]): ContenedorFacets =>
  Object.fromEntries(CONTENEDOR_LISTS.map(name => [name, build(name)])) as ContenedorFacets

export interface ContenedorResponse {
  status: 'ok' | 'preparing' | 'unavailable'
  total: number
  page: number
  perPage: number
  items: ContenedorListing[]
  facets: ContenedorFacets
  coverage: ContenedorCoverage | null
  /** La lista de precios de las empresas para esta página, sin filtros. */
  companies: ContenedorListing[]
}

export function contenedorEmpty(
  query: Pick<ContenedorQuery, 'pagina'>,
  status: ContenedorResponse['status']
): ContenedorResponse {
  return {
    status,
    total: 0,
    page: query.pagina,
    perPage: CONTENEDOR_PER_PAGE,
    items: [],
    facets: facetsWith(() => []),
    coverage: null,
    companies: [],
  }
}

/**
 * Las filas vigentes: vistas en la ventana de la corrida, sin precio sospechoso y que Facebook no
 * marque vendidas o reservadas (`unavailable`, docs/app/FB_FOTOS.md).
 */
export function contenedorFresh(today: string, freshDays: number): Record<string, unknown> {
  const since = new Date(Date.parse(`${today}T12:00:00Z`) - freshDays * 86_400_000)
  return {
    lastSeen: { $gte: since.toISOString().slice(0, 10) },
    suspect: false,
    unavailable: null,
  }
}

export function contenedorList(
  all: readonly ContenedorListing[],
  meta: ContenedorMetaDoc | null,
  query: ContenedorQuery,
  scope: ContenedorScope
): ContenedorResponse {
  const rows = all.filter(row => inScope(scope, row.kind))
  const matched = rows.filter(row => contenedorMatches(row, query)).sort(compare(query.orden))
  const start = (query.pagina - 1) * CONTENEDOR_PER_PAGE
  return {
    status: meta ? 'ok' : 'preparing',
    total: matched.length,
    page: query.pagina,
    perPage: CONTENEDOR_PER_PAGE,
    items: matched.slice(start, start + CONTENEDOR_PER_PAGE),
    facets: facetsWith(name => facetOf(rows, query, name)),
    coverage: meta && {
      generatedAt: meta.generatedAt,
      listings: rows.length,
      summary: (meta.summary ?? []).filter(row => inScope(scope, row.kind)),
      runs: (meta.runs ?? []).map(({ key, ok, listings }) => ({ key, ok, listings })),
    },
    companies: rows.filter(row => row.source === 'store').sort(compare('precio_asc')),
  }
}

// ── Chips ──────────────────────────────────────────────────────────────────

export interface ContenedorChip {
  key: string
  keys: ContenedorQueryKey[]
  label: string
}

/** Los filtros activos, en el orden de la columna. */
export function contenedorChips(query: ContenedorQuery): ContenedorChip[] {
  const chips: ContenedorChip[] = []
  const add = (keys: ContenedorQueryKey[], label: string) =>
    chips.push({ key: keys.join('+'), keys, label })
  if (query.q) add(['q'], `"${query.q}"`)
  for (const name of CONTENEDOR_LISTS) {
    if (!query[name]) continue
    add(
      [name],
      name === 'incluye'
        ? multiFilterList(query[name]).map(LABELS[name]).join(' y ')
        : multiFilterLabel(query[name], LABELS[name])
    )
  }
  const range = (
    low: 'precioMinUsd' | 'm2Min',
    high: 'precioMaxUsd' | 'm2Max',
    one: (value: number) => string,
    both: (min: number, max: number) => string
  ) => {
    const [min, max] = [query[low], query[high]]
    if (min != null && max != null) add([low, high], both(min, max))
    else if (min != null) add([low], `Desde ${one(min)}`)
    else if (max != null) add([high], `Hasta ${one(max)}`)
  }
  range('precioMinUsd', 'precioMaxUsd', usd, usdRange)
  range(
    'm2Min',
    'm2Max',
    value => `${value} m²`,
    (min, max) => `${min} a ${max} m²`
  )
  return chips
}

// ── Lo que dicen los datos ─────────────────────────────────────────────────

/** Una cifra de «Cuánto se pide hoy» con los filtros que pone al tocarla. */
export interface ContenedorPriceTile extends DirectoryPriceTile {
  params: Record<string, string>
}

/**
 * Los cortes que muestra cada página. Casas: por dormitorios, que es como se buscan. Cajas y módulos:
 * por tamaño. El total de un tipo sólo va cuando ninguno de sus cortes tiene muestra: con los dos, los
 * mismos avisos contarían dos veces.
 */
function tileCuts(coverage: ContenedorCoverage | null): ContenedorSummaryRow[] {
  const summary = coverage?.summary ?? []
  const cut = (row: ContenedorSummaryRow) =>
    row.dim === (row.kind === 'casa' ? 'dormitorios' : 'tamano')
  const group = (row: ContenedorSummaryRow) => `${row.kind}-${row.op}`
  const split = new Set(summary.filter(cut).map(group))
  return summary.filter(row => cut(row) || (row.dim === 'total' && !split.has(group(row))))
}

const TILE_LABEL: Readonly<Record<ContenedorKind, string>> = Object.freeze({
  casa: '',
  maritimo: 'Marítimo',
  refrigerado: 'Refrigerado',
  modulo: 'Oficina o módulo',
})
function tileLabel(row: ContenedorSummaryRow): string {
  const size = row.dim === 'total' ? '' : row.label
  const name =
    row.kind === 'casa'
      ? size || (row.op === 'venta' ? 'Casa en venta' : 'Casa')
      : [TILE_LABEL[row.kind], size].filter(Boolean).join(' de ')
  return row.op === 'alquiler' ? `${name}, alquiler por mes` : name
}

export function contenedorPriceTiles(
  coverage: ContenedorCoverage | null,
  query: ContenedorQuery
): ContenedorPriceTile[] {
  const current = contenedorParams({ ...query, orden: CONTENEDOR_DEFAULT_SORT, pagina: 1 })
  return tileCuts(coverage).map(row => {
    const params: Record<string, string> = { op: row.op }
    if (row.kind !== 'casa') params.tipo = row.kind
    if (row.dim !== 'total') params[row.dim] = row.key
    return {
      key: [row.kind, row.op, row.dim, row.key].join('-'),
      label: tileLabel(row),
      median: usd(row.medianUsd),
      range: `(${usdRange(row.p25Usd, row.p75Usd)})`,
      n: `${row.n} avisos`,
      params,
      active:
        Object.keys(current).length === Object.keys(params).length &&
        Object.entries(params).every(([name, value]) => current[name] === value),
    }
  })
}

const found = (
  coverage: ContenedorCoverage | null,
  kind: ContenedorKind,
  op: ContenedorOp,
  dim: ContenedorSummaryRow['dim'],
  key: string
) =>
  (coverage?.summary ?? []).find(
    row => row.kind === kind && row.op === op && row.dim === dim && row.key === key
  )

const readOn = (coverage: ContenedorCoverage | null): string => {
  const date = contenedorDate(coverage?.generatedAt)
  return date ? ` al ${date}` : ''
}
const priced = (row: ContenedorSummaryRow) =>
  `${usd(row.medianUsd)} (la mitad del medio pide de ${usdRange(row.p25Usd, row.p75Usd)}, ${row.n} avisos)`

/** «¿Cuánto cuesta una casa contenedor?», con la última corrida; sin muestra, la regla y no un número. */
export function contenedorHomeAnswer(coverage: ContenedorCoverage | null): string {
  const cuts = (['0', '1', '2', '3'] as const)
    .map(key => found(coverage, 'casa', 'venta', 'dormitorios', key))
    .filter(row => row !== undefined)
  const total = found(coverage, 'casa', 'venta', 'total', 'total')
  if (!cuts.length && !total)
    return 'Depende del tamaño y de cuánto venga terminado. Mirá la lista de precios de las empresas: cada una dice desde cuánto sale cada modelo. El flete con grúa, la base, las conexiones y el permiso se pagan aparte.'
  const prices = cuts.length
    ? cuts.map(row => `${row.label.toLowerCase()}, ${priced(row)}`).join('; ')
    : `el precio del medio es ${priced(total!)}`
  return `Según los avisos y las listas de precios vigentes${readOn(coverage)}: ${prices}. No cuentan los avisos que incluyen un terreno o que ubican la casa en uno; el flete con grúa, la base, las conexiones y el permiso suelen ir aparte.`
}

/** «¿Cuánto sale un contenedor de 20 pies?» y el de 40. */
export function contenedorBoxAnswer(coverage: ContenedorCoverage | null, feet: 20 | 40): string {
  const row = found(coverage, 'maritimo', 'venta', 'tamano', String(feet))
  if (!row)
    return `Hoy no hay avisos suficientes de contenedores de ${feet} pies como para dar un precio típico. En la lista podés filtrar por tamaño y ver los que hay, con su precio.`
  return `El precio del medio de un contenedor marítimo de ${feet} pies en venta es ${priced(row)}, según los avisos vigentes${readOn(coverage)}. Es la caja vacía: el flete con grúa va aparte.`
}

/** «¿Cuánto sale alquilar un contenedor?»: caja vacía y oficina por separado. */
export function contenedorRentAnswer(coverage: ContenedorCoverage | null): string {
  const rows = (['maritimo', 'modulo'] as const)
    .map(kind => found(coverage, kind, 'alquiler', 'total', 'total'))
    .filter(row => row !== undefined)
  if (!rows.length)
    return 'Se publican pocos alquileres con precio: la mayoría se cotiza por obra. Al pedir presupuesto preguntá el mínimo de meses, el flete de ida y de vuelta y quién paga la grúa.'
  const prices = rows
    .map(row => `${CONTENEDOR_KIND_LABEL[row.kind].toLowerCase()}, ${priced(row)} por mes`)
    .join('; ')
  return `Según los avisos vigentes${readOn(coverage)}: ${prices}. Preguntá el mínimo de meses, el flete de ida y de vuelta y quién paga la grúa.`
}
