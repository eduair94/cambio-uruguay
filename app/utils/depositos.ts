// /depositos-y-galpones-en-alquiler-uruguay y /depositos-y-galpones-en-venta-uruguay: depósitos,
// galpones, locales industriales y bauleras de InfoCasas, Casasweb y Mercado Libre.
//
// Lo escribe `sync_depositos.ts` (classes/depositos/) en la APP DB: una fila por propiedad
// (`depositolistings`) y un documento por corrida (`depositometas`). Son ~1.500 filas: el servidor las
// tiene en memoria (server/utils/depositoIndex.ts) y este archivo filtra, cuenta y pagina, con una sola
// definición de qué cumple cada filtro. Las dos páginas son dos ámbitos de los mismos datos: un
// alquiler y una venta nunca comparten lista ni cifra.
import { foldSearchText } from './bankosSearch'
import type { DirectoryPriceTile } from './directoryPriceTiles'
import { multiFilterLabel, multiFilterLike, multiFilterList, multiFilterOf } from './multiFilter'
import { orderedRange } from './orderedRange'
import { directoryPage } from './pageWithinResults'
import { solarUsd as usd, solarUsdRange as usdRange } from './solarFormat'

export const DEPOSITO_PER_PAGE = 24
/** El encabezado de la lista: adonde llevan una cifra y la paginación. */
export const DEPOSITO_ANCHOR = 'depositos-resultados'

// ── Forma pública ──────────────────────────────────────────────────────────

export const DEPOSITO_OPS = ['alquiler', 'venta'] as const
/** También es el ámbito: cada operación tiene su página. */
export type DepositoOp = (typeof DEPOSITO_OPS)[number]
export const DEPOSITO_PATHS: Readonly<Record<DepositoOp, string>> = Object.freeze({
  alquiler: '/depositos-y-galpones-en-alquiler-uruguay',
  venta: '/depositos-y-galpones-en-venta-uruguay',
})
export const depositoOpOf = (value: unknown): DepositoOp =>
  value === 'venta' ? 'venta' : 'alquiler'

export const DEPOSITO_KINDS = ['galpon', 'deposito', 'industrial', 'baulera'] as const
export type DepositoKind = (typeof DEPOSITO_KINDS)[number]
export const DEPOSITO_SOURCES = ['infocasas', 'casasweb', 'mercadolibre'] as const
export type DepositoSource = (typeof DEPOSITO_SOURCES)[number]

/** Lo que el aviso dice (true), niega (false) o calla (null). Espejo de classes/depositos/types.ts. */
type Said = boolean | null
export interface DepositoFacts {
  trucks: Said
  office: Said
  bathroom: Said
  changingRoom: Said
  guard: Said
  alarm: Said
  threePhase: Said
  dock: Said
  yard: Said
  mezzanine: Said
  hoist: Said
  coldRoom: Said
  fire: Said
  parking: Said
  park: Said
  brandNew: Said
  toRefurbish: Said
  tenant: Said
  heightM: number | null
}

/** Una propiedad tal como la sirve la API. */
export interface DepositoListing extends DepositoFacts {
  listingId: string
  op: DepositoOp
  kind: DepositoKind
  source: DepositoSource
  url: string
  title: string
  /** El comienzo de la descripción: el texto entero queda en el servidor, para buscar en él. */
  description: string
  image: string | null
  images: string[]
  /** null = a consultar. */
  price: number | null
  currency: 'USD' | 'UYU'
  priceUsd: number | null
  /** El aviso pide por m²; `price` ya es el total. */
  perM2: boolean
  plusVat: boolean
  expensesUsd: number | null
  m2: number | null
  landM2: number | null
  usdM2: number | null
  department: string
  place: string | null
  within: string | null
  /** Sólo de inmobiliarias. */
  sellerName: string | null
  ownerDirect: boolean
  others: Array<{ source: DepositoSource; url: string }>
  publishedAt: string | null
  /** El día en que salió: el del portal o, si ya lo leíamos, el primero en que lo vimos. null = no se sabe. */
  since: string | null
  firstSeen: string
}
/** Lo que guarda el job. */
export interface StoredDeposito extends DepositoListing {
  lastSeen: string
}

export interface DepositoSummaryRow {
  op: DepositoOp
  size: string
  label: string
  usdM2: { p25: number; median: number; p75: number }
  usd: { p25: number; median: number; p75: number }
  n: number
}
/** Lo que se pide por m² en un barrio o localidad con muestra. */
export interface DepositoZoneRow {
  op: DepositoOp
  department: string
  place: string
  usdM2: number
  m2: number
  n: number
}
export interface DepositoMetaDoc {
  generatedAt: string
  runs: Array<{ key: string; ok: boolean; listings: number; note?: string }>
  summary: DepositoSummaryRow[]
  zones: DepositoZoneRow[]
  freshDays: number
}
export interface DepositoCoverage {
  generatedAt: string
  /** Propiedades de ESTA página, sin filtros. */
  listings: number
  summary: DepositoSummaryRow[]
  zones: DepositoZoneRow[]
  runs: Array<{ key: string; ok: boolean; listings: number }>
}

// ── Vocabulario ────────────────────────────────────────────────────────────

export const DEPOSITO_KIND_LABEL: Readonly<Record<DepositoKind, string>> = Object.freeze({
  galpon: 'Galpón',
  deposito: 'Depósito',
  industrial: 'Local industrial',
  baulera: 'Baulera o box',
})
const KIND_PLURAL: Readonly<Record<DepositoKind, string>> = Object.freeze({
  galpon: 'Galpones',
  deposito: 'Depósitos',
  industrial: 'Locales industriales',
  baulera: 'Bauleras y boxes',
})
export const DEPOSITO_ICON = 'mdi-warehouse'
export const DEPOSITO_SOURCE_LABEL: Readonly<Record<string, string>> = Object.freeze({
  infocasas: 'InfoCasas',
  casasweb: 'Casasweb',
  mercadolibre: 'Mercado Libre',
})

type Has = (row: DepositoListing) => boolean
type Options = Readonly<Record<string, readonly [label: string, has: Has]>>
/**
 * Tres listas donde elegir varias exige todas. Una opción que ningún aviso cumple no aparece, así que
 * «Se vende con renta» no se ofrece entre los alquileres.
 */
const DEMANDS = {
  carga: {
    camiones: ['Entrada para camiones', row => row.trucks === true],
    muelle: ['Muelle o rampa de carga', row => row.dock === true],
    playa: ['Playa de maniobras', row => row.yard === true],
    trifasica: ['Corriente trifásica', row => row.threePhase === true],
    entrepiso: ['Entrepiso', row => row.mezzanine === true],
    montacargas: ['Montacargas o puente grúa', row => row.hoist === true],
    frio: ['Cámara de frío', row => row.coldRoom === true],
    bomberos: ['Medidas contra incendios', row => row.fire === true],
  },
  comodidades: {
    oficina: ['Oficina', row => row.office === true],
    bano: ['Baño', row => row.bathroom === true],
    vestuario: ['Vestuario', row => row.changingRoom === true],
    estacionamiento: ['Estacionamiento', row => row.parking === true],
    vigilancia: ['Vigilancia', row => row.guard === true],
    camaras: ['Alarma o cámaras', row => row.alarm === true],
  },
  condicion: {
    conprecio: ['Con precio publicado', row => row.price !== null],
    confoto: ['Con foto', row => row.image !== null],
    parque: ['En parque industrial o logístico', row => row.park === true],
    estrenar: ['A estrenar', row => row.brandNew === true],
    reciclar: ['A reciclar', row => row.toRefurbish === true],
    renta: ['Se vende con renta', row => row.op === 'venta' && row.tenant === true],
    dueno: ['Dueño directo', row => row.ownerDirect],
  },
} as const satisfies Record<string, Options>
const DEMAND_LISTS = Object.keys(DEMANDS) as Array<keyof typeof DEMANDS>
const isDemand = (name: string): name is keyof typeof DEMANDS => name in DEMANDS
const optionsOf = (name: keyof typeof DEMANDS): Options => DEMANDS[name]

export type DepositoSort = 'recientes' | 'precio_asc' | 'precio_desc' | 'm2_asc' | 'grande'
export const DEPOSITO_DEFAULT_SORT: DepositoSort = 'recientes'
export const DEPOSITO_SORT_ITEMS: ReadonlyArray<{
  title: string
  value: DepositoSort
  short: string
}> = Object.freeze([
  { title: 'Más recientes', value: 'recientes', short: 'Más recientes' },
  { title: 'Menor precio', value: 'precio_asc', short: 'Menor precio' },
  { title: 'Mayor precio', value: 'precio_desc', short: 'Mayor precio' },
  { title: 'Menor precio por m²', value: 'm2_asc', short: 'Precio por m²' },
  { title: 'Más grandes', value: 'grande', short: 'Más grandes' },
])
export const DEPOSITO_DAYS = ['7', '30', '90'] as const

/** Lo que puede viajar a la medición: opciones de una lista fija, nunca texto, precio ni lugar. */
export const DEPOSITO_TRACKED_VALUES: Readonly<Record<string, readonly string[]>> = Object.freeze({
  tipo: DEPOSITO_KINDS,
  ...Object.fromEntries(DEMAND_LISTS.map(name => [name, Object.keys(DEMANDS[name])])),
  fuente: DEPOSITO_SOURCES,
  dias: DEPOSITO_DAYS,
})
export const DEPOSITO_TRACKED_SORTS: readonly string[] = DEPOSITO_SORT_ITEMS.map(item => item.value)

// ── Consulta ───────────────────────────────────────────────────────────────

/** Los filtros de lista: cada uno acepta varias opciones separadas por coma. */
export const DEPOSITO_LISTS = [
  'tipo',
  'departamento',
  'zona',
  'carga',
  'comodidades',
  'condicion',
  'fuente',
] as const
export type DepositoListName = (typeof DEPOSITO_LISTS)[number]

/** Los rangos: qué mide cada uno, cómo se llama en el panel y cómo se lee en un chip. */
export const DEPOSITO_RANGES = {
  m2: { of: row => row.m2, label: 'Superficie en m²', unit: value => `${number(value)} m²` },
  precio: { of: row => row.priceUsd, label: 'Precio en dólares', unit: value => usd(value) },
  usdm2: {
    of: row => row.usdM2,
    label: 'Dólares por m²',
    unit: value => `${depositoUsdM2(value)} por m²`,
  },
  altura: {
    of: row => row.heightM,
    label: 'Altura libre en metros',
    unit: value => `${number(value)} m de altura`,
  },
  gastos: {
    of: row => row.expensesUsd,
    label: 'Gastos comunes en dólares',
    unit: value => `${usd(value)} de gastos comunes`,
  },
} as const satisfies Record<
  string,
  { of: (row: DepositoListing) => number | null; label: string; unit: (value: number) => string }
>
export type DepositoRange = keyof typeof DEPOSITO_RANGES
export const DEPOSITO_RANGE_NAMES = Object.keys(DEPOSITO_RANGES) as DepositoRange[]
type RangeKey = `${DepositoRange}Min` | `${DepositoRange}Max`

export type DepositoQuery = Record<DepositoListName, string> &
  Record<RangeKey, number | null> & {
    q: string
    dias: string
    orden: DepositoSort
    pagina: number
  }
export type DepositoQueryKey = keyof DepositoQuery

const text = (value: unknown, max: number): string => {
  const raw = Array.isArray(value) ? value[0] : value
  return typeof raw === 'string' ? raw.trim().slice(0, max) : ''
}
/** «1.500» son mil quinientos y «4,5» cuatro y medio: nadie escribe el precio por m² sin coma. */
const positive = (value: unknown): number | null => {
  const raw = text(value, 14).replace(/\s/g, '')
  const plain = /^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(raw) ? raw.replace(/\./g, '') : raw
  const found = Number(plain.replace(',', '.'))
  return Number.isFinite(found) && found > 0
    ? Math.min(Math.round(found * 100) / 100, 100_000_000)
    : null
}
const PLACE = /^[\p{L}\d .'’()/-]{2,60}$/u

export function depositoNormalize(raw: Record<string, unknown>): DepositoQuery {
  const ranges = Object.fromEntries(
    DEPOSITO_RANGE_NAMES.flatMap(name => {
      const [min, max] = orderedRange(positive(raw[`${name}Min`]), positive(raw[`${name}Max`]))
      return [
        [`${name}Min`, min],
        [`${name}Max`, max],
      ]
    })
  ) as Record<RangeKey, number | null>
  const lists = Object.fromEntries(
    DEPOSITO_LISTS.map(name => [
      name,
      DEPOSITO_TRACKED_VALUES[name]
        ? multiFilterOf(raw[name], DEPOSITO_TRACKED_VALUES[name])
        : multiFilterLike(raw[name], PLACE),
    ])
  ) as Record<DepositoListName, string>
  const dias = text(raw.dias, 3)
  const orden = text(raw.orden, 16)
  return {
    ...lists,
    ...ranges,
    q: text(raw.q, 80),
    dias: (DEPOSITO_DAYS as readonly string[]).includes(dias) ? dias : '',
    orden: DEPOSITO_TRACKED_SORTS.includes(orden) ? (orden as DepositoSort) : DEPOSITO_DEFAULT_SORT,
    pagina: directoryPage(raw.pagina),
  }
}

/** Los parámetros de la dirección, en su orden. */
export const DEPOSITO_PARAMS: readonly string[] = [
  'q',
  ...DEPOSITO_LISTS,
  ...DEPOSITO_RANGE_NAMES.flatMap(name => [`${name}Min`, `${name}Max`]),
  'dias',
  'orden',
  'pagina',
]
const EMPTY_QUERY = depositoNormalize({})

/** La consulta como parámetros de URL: sólo lo que difiere de la vista por defecto. */
export const depositoParams = (query: DepositoQuery): Record<string, string> =>
  Object.fromEntries(
    DEPOSITO_PARAMS.flatMap(name => {
      const value = query[name as DepositoQueryKey]
      return value === EMPTY_QUERY[name as DepositoQueryKey] ? [] : [[name, String(value)]]
    })
  )

/** Sin filtros, orden ni página: la única vista que se indexa. */
export const depositoPristine = (query: DepositoQuery): boolean =>
  !Object.keys(depositoParams(query)).length

/** Saca uno o varios filtros sin tocar el resto (los chips). Siempre vuelve a la página 1. */
export function depositoWithout(
  query: DepositoQuery,
  keys: readonly DepositoQueryKey[]
): DepositoQuery {
  return { ...query, ...Object.fromEntries(keys.map(key => [key, EMPTY_QUERY[key]])), pagina: 1 }
}

// ── Etiquetas ──────────────────────────────────────────────────────────────

const NUMBER = new Intl.NumberFormat('es-UY', { maximumFractionDigits: 1 })
export const depositoNumber = (value: number): string => NUMBER.format(value)
const number = depositoNumber
/** El precio por m² de un alquiler se mueve por decimales; el de una venta, no. */
export const depositoUsdM2 = (value: number): string =>
  value < 100 ? `US$\u00A0${NUMBER.format(value)}` : usd(value)

export interface DepositoPriceLine {
  main: string
  notes: string[]
}
export function depositoPriceLine(
  row: Pick<
    DepositoListing,
    'op' | 'price' | 'currency' | 'priceUsd' | 'perM2' | 'plusVat' | 'usdM2' | 'expensesUsd'
  >
): DepositoPriceLine {
  const notes: string[] = []
  if (row.price === null) {
    if (row.usdM2 !== null) notes.push(`${depositoUsdM2(row.usdM2)} por m²`)
    return { main: 'Precio a consultar', notes }
  }
  if (row.op === 'alquiler') notes.push('por mes')
  if (row.plusVat) notes.push('+ IVA')
  if (row.currency === 'UYU' && row.priceUsd !== null) notes.push(`unos ${usd(row.priceUsd)}`)
  if (row.usdM2 !== null) notes.push(`${depositoUsdM2(row.usdM2)} por m²`)
  // El aviso pide por metro: el total es una cuenta nuestra.
  if (row.perM2) notes.push('el aviso da el precio por m²')
  if (row.expensesUsd !== null) notes.push(`gastos comunes ${usd(row.expensesUsd)}`)
  return {
    main:
      row.currency === 'USD'
        ? usd(row.price)
        : `$\u00A0${Math.round(row.price).toLocaleString('es-UY')}`,
    notes,
  }
}

/** «Galpón · 750 m²»: lo primero que se compara. */
export const depositoKindLine = (row: Pick<DepositoListing, 'kind' | 'm2'>): string =>
  [DEPOSITO_KIND_LABEL[row.kind], row.m2 === null ? '' : `${number(row.m2)} m²`]
    .filter(Boolean)
    .join(' · ')

/** Todo lo que el aviso afirma, en el orden en que decide quien busca. */
export function depositoSpecs(row: DepositoListing): string[] {
  const said = (name: keyof typeof DEMANDS, skip: readonly string[] = []) =>
    Object.entries(optionsOf(name)).flatMap(([key, [label, has]]) =>
      !skip.includes(key) && has(row) ? [label] : []
    )
  return [
    row.heightM === null ? '' : `${number(row.heightM)} m de altura`,
    ...said('carga'),
    ...said('comodidades'),
    ...said('condicion', ['conprecio', 'confoto', 'dueno']),
    row.landM2 === null ? '' : `Terreno de ${number(row.landM2)} m²`,
  ].filter(Boolean)
}

export const depositoPlace = (
  row: Pick<DepositoListing, 'place' | 'within' | 'department'>
): string =>
  [...new Set([row.place, row.within, row.department])].filter(value => Boolean(value)).join(', ')

export const depositoSeller = (
  row: Pick<DepositoListing, 'source' | 'sellerName' | 'ownerDirect'>
): string =>
  [row.sellerName ?? (row.ownerDirect ? 'Dueño directo' : ''), DEPOSITO_SOURCE_LABEL[row.source]]
    .filter(Boolean)
    .join(' · ')

export function depositoDate(value: string | null | undefined): string {
  // Un día suelto se lee al mediodía: a medianoche UTC todavía es el día anterior en Uruguay.
  const date = new Date(
    /^\d{4}-\d\d-\d\d$/.test(value ?? '') ? `${value}T12:00:00Z` : (value ?? '')
  )
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Montevideo',
  })
}

// ── Filtro ─────────────────────────────────────────────────────────────────

/** Qué opciones de cada filtro cumple una propiedad. Lo que el aviso no dice no cumple ninguna. */
function valuesOf(row: DepositoListing, name: DepositoListName): string[] {
  if (isDemand(name))
    return Object.entries(optionsOf(name)).flatMap(([key, [, has]]) => (has(row) ? [key] : []))
  if (name === 'tipo') return [row.kind]
  if (name === 'departamento') return [row.department]
  if (name === 'zona') return row.place ? [row.place] : []
  // Publicada en dos portales, cumple los dos.
  return [...new Set([row.source, ...row.others.map(other => other.source)])]
}
function labelOf(name: DepositoListName, value: string): string {
  if (isDemand(name)) return optionsOf(name)[value]?.[0] ?? value
  if (name === 'tipo') return KIND_PLURAL[value as DepositoKind]
  return name === 'fuente' ? (DEPOSITO_SOURCE_LABEL[value] ?? value) : value
}

const daysBefore = (today: string, days: number): string =>
  new Date(Date.parse(`${today}T12:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10)

/** Lo que el servidor tiene en memoria: las propiedades y el texto de cada una para buscar. */
export interface DepositoIndex {
  rows: readonly StoredDeposito[]
  /** Todas las palabras de cada aviso, sin tildes ni mayúsculas, por `listingId`. */
  texts: ReadonlyMap<string, string>
  meta: DepositoMetaDoc
}
export const depositoWords = (row: DepositoListing): string =>
  foldSearchText([row.title, row.description, depositoPlace(row), row.sellerName].join(' '))

type Test = readonly [key: DepositoListName | '', test: Has]
/** Una condición por filtro puesto; `key` dice cuál, para que su propia faceta la deje de lado. */
function conditions(
  query: DepositoQuery,
  texts: DepositoIndex['texts'],
  today: string
): readonly Test[] {
  const tests: Test[] = []
  for (const name of DEPOSITO_LISTS) {
    const wanted = multiFilterList(query[name])
    if (!wanted.length) continue
    tests.push([
      isDemand(name) ? '' : name,
      row => {
        const values = valuesOf(row, name)
        // «Oficina» y «Baño» son dos exigencias; «Aguada» y «Unión», dos alternativas.
        return isDemand(name)
          ? wanted.every(value => values.includes(value))
          : wanted.some(value => values.includes(value))
      },
    ])
  }
  for (const name of DEPOSITO_RANGE_NAMES) {
    const [min, max] = [query[`${name}Min`], query[`${name}Max`]]
    if (min === null && max === null) continue
    const { of } = DEPOSITO_RANGES[name]
    tests.push([
      '',
      row => {
        const value = of(row)
        return value !== null && (min === null || value >= min) && (max === null || value <= max)
      },
    ])
  }
  if (query.dias) {
    const since = daysBefore(today, Number(query.dias))
    tests.push(['', row => row.since !== null && row.since >= since])
  }
  const words = foldSearchText(query.q).split(' ').filter(Boolean)
  if (words.length)
    tests.push(['', row => words.every(word => texts.get(row.listingId)?.includes(word))])
  return tests
}

const SORTS: Readonly<Record<DepositoSort, (row: DepositoListing) => number>> = Object.freeze({
  recientes: row => (row.since === null ? Infinity : -Date.parse(row.since)),
  precio_asc: row => row.priceUsd ?? Infinity,
  precio_desc: row => -(row.priceUsd ?? -Infinity),
  m2_asc: row => row.usdM2 ?? Infinity,
  grande: row => -(row.m2 ?? -Infinity),
})
/** Lo que no tiene el dato va al final; el desempate por id hace estable la paginación. */
function compare(orden: DepositoSort) {
  const rank = SORTS[orden]
  return (a: DepositoListing, b: DepositoListing): number => {
    const [first, second] = [rank(a), rank(b)]
    return first === second ? a.listingId.localeCompare(b.listingId) : first < second ? -1 : 1
  }
}

// ── Facetas y respuesta ────────────────────────────────────────────────────

/** La forma que pide `DirectoryManySelect`: `title` con el conteo en la lista, `label` en la ficha. */
export interface DepositoFacet {
  value: string
  label: string
  title: string
}
export type DepositoFacets = Record<DepositoListName, DepositoFacet[]>
const facetsWith = (build: (name: DepositoListName) => DepositoFacet[]): DepositoFacets =>
  Object.fromEntries(DEPOSITO_LISTS.map(name => [name, build(name)])) as DepositoFacets

export interface DepositoResponse {
  status: 'ok' | 'preparing' | 'unavailable'
  total: number
  page: number
  perPage: number
  items: DepositoListing[]
  facets: DepositoFacets
  coverage: DepositoCoverage | null
}
export function depositoEmpty(
  query: Pick<DepositoQuery, 'pagina'>,
  status: DepositoResponse['status']
): DepositoResponse {
  return {
    status,
    total: 0,
    page: query.pagina,
    perPage: DEPOSITO_PER_PAGE,
    items: [],
    facets: facetsWith(() => []),
    coverage: null,
  }
}

/** La tarjeta y la vista rápida muestran el comienzo del texto; entero, 24 avisos pesaban 40 KB. */
const TEXT_SHOWN = 600
function served({ lastSeen: _lastSeen, ...row }: StoredDeposito): DepositoListing {
  if (row.description.length <= TEXT_SHOWN) return row
  return { ...row, description: `${row.description.slice(0, TEXT_SHOWN).replace(/\s+\S*$/, '')}…` }
}

/** Una búsqueda: una pasada por las propiedades de la página, que cuenta también cada faceta. */
export function depositoList(
  { rows, texts, meta }: DepositoIndex,
  query: DepositoQuery,
  op: DepositoOp,
  today: string
): DepositoResponse {
  const since = daysBefore(today, meta.freshDays || 3)
  const scope = rows.filter(row => row.op === op && row.lastSeen >= since)
  const tests = conditions(query, texts, today)
  const counts = new Map(DEPOSITO_LISTS.map(name => [name, new Map<string, number>()]))
  const matched: StoredDeposito[] = []
  for (const row of scope) {
    const failed = tests.filter(([, test]) => !test(row))
    if (!failed.length) matched.push(row)
    // Una lista de alternativas se cuenta sin su propio filtro; con dos filtros fallados, ninguna.
    if (failed.length > 1 || failed[0]?.[0] === '') continue
    const names: readonly DepositoListName[] = failed.length
      ? [failed[0]![0] as DepositoListName]
      : DEPOSITO_LISTS
    for (const name of names) {
      const count = counts.get(name)!
      for (const value of valuesOf(row, name)) count.set(value, (count.get(value) ?? 0) + 1)
    }
  }
  matched.sort(compare(query.orden))
  const start = (query.pagina - 1) * DEPOSITO_PER_PAGE
  return {
    // Nada vigente es un job caído, no un mercado vacío: la página no se indexa así.
    status: scope.length ? 'ok' : 'unavailable',
    total: matched.length,
    page: query.pagina,
    perPage: DEPOSITO_PER_PAGE,
    items: matched.slice(start, start + DEPOSITO_PER_PAGE).map(served),
    facets: facetsWith(name =>
      [...counts.get(name)!]
        .map(([value, total]) => ({ value, total, label: labelOf(name, value) }))
        .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, 'es'))
        .map(({ value, total, label }) => ({ value, label, title: `${label} (${total})` }))
    ),
    coverage: {
      generatedAt: meta.generatedAt,
      listings: scope.length,
      summary: meta.summary.filter(row => row.op === op),
      zones: meta.zones.filter(row => row.op === op),
      runs: meta.runs.map(({ key, ok, listings }) => ({ key, ok, listings })),
    },
  }
}

// ── Chips ──────────────────────────────────────────────────────────────────

export interface DepositoChip {
  key: string
  keys: DepositoQueryKey[]
  label: string
}
/** Los filtros activos, en el orden de la columna. */
export function depositoChips(query: DepositoQuery): DepositoChip[] {
  const chips: DepositoChip[] = []
  const add = (keys: DepositoQueryKey[], label: string) =>
    chips.push({ key: keys.join('+'), keys, label })
  if (query.q) add(['q'], `"${query.q}"`)
  for (const name of DEPOSITO_LISTS) {
    if (!query[name]) continue
    const label = (value: string) => labelOf(name, value)
    add(
      [name],
      isDemand(name)
        ? multiFilterList(query[name]).map(label).join(' y ')
        : multiFilterLabel(query[name], label)
    )
  }
  for (const name of DEPOSITO_RANGE_NAMES) {
    const [min, max] = [query[`${name}Min`], query[`${name}Max`]]
    const { unit } = DEPOSITO_RANGES[name]
    if (min !== null && max !== null)
      add([`${name}Min`, `${name}Max`], `${number(min)} a ${unit(max)}`)
    else if (min !== null) add([`${name}Min`], `Desde ${unit(min)}`)
    else if (max !== null) add([`${name}Max`], `Hasta ${unit(max)}`)
  }
  if (query.dias) add(['dias'], `Últimos ${query.dias} días`)
  return chips
}

// ── Lo que dicen los datos ─────────────────────────────────────────────────

/** Los tamaños del resumen con los filtros que pone cada uno. Espejo de SIZES en classes/depositos/build.ts. */
export const DEPOSITO_SIZE_RANGE: Readonly<Record<string, Record<string, string>>> = Object.freeze({
  '150': { m2Max: '150' },
  '400': { m2Min: '151', m2Max: '400' },
  '1000': { m2Min: '401', m2Max: '1000' },
  '3000': { m2Min: '1001', m2Max: '3000' },
  mas: { m2Min: '3001' },
})
const sizesOf = (coverage: DepositoCoverage | null) =>
  (coverage?.summary ?? []).filter(row => row.size in DEPOSITO_SIZE_RANGE)

/** Una cifra de «Cuánto se pide hoy» con los filtros que pone al tocarla. */
export interface DepositoPriceTile extends DirectoryPriceTile {
  params: Record<string, string>
}
export function depositoPriceTiles(
  coverage: DepositoCoverage | null,
  query: DepositoQuery
): DepositoPriceTile[] {
  const current = depositoParams({ ...query, orden: DEPOSITO_DEFAULT_SORT, pagina: 1 })
  return sizesOf(coverage).map(row => {
    const params = DEPOSITO_SIZE_RANGE[row.size]!
    return {
      key: row.size,
      label: row.label,
      median: `${depositoUsdM2(row.usdM2.median)} por m²`,
      range: `(${row.op === 'venta' ? 'en total' : 'por mes'}, ${usdRange(row.usd.p25, row.usd.p75)})`,
      n: `${row.n} avisos con precio`,
      params,
      active:
        Object.keys(current).length === Object.keys(params).length &&
        Object.entries(params).every(([name, value]) => current[name] === value),
    }
  })
}

/** «¿Cuánto sale el m²?», con la última corrida; sin muestra, la regla y no un número. */
export function depositoPriceAnswer(coverage: DepositoCoverage | null, op: DepositoOp): string {
  const sizes = sizesOf(coverage)
  if (!sizes.length)
    return 'Todavía no hay avisos suficientes para dar un precio típico. En la lista, cada aviso con precio y superficie dice cuánto pide por m².'
  const date = depositoDate(coverage?.generatedAt)
  const prices = sizes
    .map(row => `${row.label.toLowerCase()}, ${depositoUsdM2(row.usdM2.median)} (${row.n} avisos)`)
    .join('; ')
  return `Es el precio del medio de lo que se pide${op === 'alquiler' ? ' por m² y por mes' : ' por m²'}${date ? `, al ${date}` : ''}: ${prices}. Cuanto más grande, más barato el metro. Las bauleras no cuentan.`
}
/** «¿Cuánto cuesta alquilar un galpón chico?»: el total, no el metro. */
export function depositoTotalAnswer(coverage: DepositoCoverage | null, op: DepositoOp): string {
  const sizes = sizesOf(coverage)
  if (!sizes.length)
    return 'Depende del tamaño, la zona y si entran camiones. Filtrá por superficie y ordená por precio para ver lo que se pide hoy.'
  const prices = sizes
    .map(row => `${row.label.toLowerCase()}, de ${usdRange(row.usd.p25, row.usd.p75)}`)
    .join('; ')
  return `La mitad del medio de los avisos pide${op === 'alquiler' ? ' por mes' : ''}: ${prices}. ${op === 'alquiler' ? 'Aparte van los gastos comunes, si hay, y el IVA si el aviso lo suma.' : 'Aparte van la escritura y la comisión.'}`
}
