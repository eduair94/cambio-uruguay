// `/avisos-vendidos-uruguay`: lo que dejó de ofrecerse en cada directorio. Lo escribe
// `sync_closed_listings.ts` (docs/app/AVISOS_VENDIDOS.md); rubros y estados son espejo de
// `classes/closedlistings/types.ts` (tests/closedlistings/build.test.ts compara las dos listas).
import { dateLocale, siteTimeZone } from './format'
import { multiFilterList, multiFilterOf } from './multiFilter'

export const CLOSED_PATH = '/avisos-vendidos-uruguay'
export const CLOSED_PER_PAGE = 24
export const CLOSED_WINDOW_DAYS = 60

export const CLOSED_RUBROS = [
  'computadoras',
  'alquileres',
  'viviendas',
  'autos',
  'motos',
  'equipar',
  'movilidad',
  'cortadoras',
  'repuestos',
] as const
export type ClosedRubro = (typeof CLOSED_RUBROS)[number]

export const CLOSED_STATES = ['sold', 'reserved', 'paused', 'removed', 'unlisted'] as const
export type ClosedState = (typeof CLOSED_STATES)[number]

/** Cada rubro: cómo se lee, su ícono y el directorio donde está lo que sigue a la venta. */
export const CLOSED_RUBRO: Readonly<
  Record<ClosedRubro, { label: string; icon: string; to: string; open: string }>
> = {
  computadoras: {
    label: 'Computadoras',
    icon: 'mdi-laptop',
    to: '/computadoras-usadas-uruguay',
    open: 'Computadoras en venta',
  },
  alquileres: {
    label: 'Alquileres',
    icon: 'mdi-home-city-outline',
    to: '/alquileres-uruguay',
    open: 'Alquileres vigentes',
  },
  viviendas: {
    label: 'Viviendas en venta',
    icon: 'mdi-home-outline',
    to: '/venta-viviendas-uruguay',
    open: 'Viviendas en venta',
  },
  autos: {
    label: 'Autos usados',
    icon: 'mdi-car-outline',
    to: '/autos-usados-uruguay',
    open: 'Autos en venta',
  },
  motos: {
    label: 'Motos usadas',
    icon: 'mdi-motorbike',
    to: '/motos-usadas-uruguay',
    open: 'Motos en venta',
  },
  equipar: {
    label: 'Cosas para la casa',
    icon: 'mdi-sofa-outline',
    to: '/equipar-casa-uruguay/productos',
    open: 'Cosas para la casa en venta',
  },
  movilidad: {
    label: 'Monopatines y bicis eléctricas',
    icon: 'mdi-scooter-electric',
    to: '/monopatines-electricos-uruguay',
    open: 'Monopatines en venta',
  },
  cortadoras: {
    label: 'Cortadoras de césped',
    icon: 'mdi-mower',
    to: '/cortadoras-de-cesped-uruguay',
    open: 'Cortadoras en venta',
  },
  repuestos: {
    label: 'Repuestos de autos',
    icon: 'mdi-car-wrench',
    to: '/repuestos-de-autos-uruguay',
    open: 'Repuestos en venta',
  },
}

/**
 * Lo que se elige en la página. «Ya no está publicado» junta dos estados guardados: el aviso que
 * Facebook dio por retirado y el que su portal dejó de publicar. Para quien mira son lo mismo: se fue
 * y nadie dijo por qué.
 */
export const CLOSED_ESTADOS = ['vendido', 'reservado', 'pausado', 'retirado'] as const
export type ClosedEstado = (typeof CLOSED_ESTADOS)[number]
export const CLOSED_ESTADO: Readonly<
  Record<ClosedEstado, { label: string; states: readonly ClosedState[] }>
> = {
  vendido: { label: 'Vendido o alquilado', states: ['sold'] },
  reservado: { label: 'Reservado', states: ['reserved'] },
  pausado: { label: 'Pausado', states: ['paused'] },
  retirado: { label: 'Ya no está publicado', states: ['removed', 'unlisted'] },
}

export const CLOSED_SORTS = ['', 'recientes'] as const
export type ClosedSort = (typeof CLOSED_SORTS)[number]
export const CLOSED_SORT_ITEMS = [
  { title: 'Vendidos primero', value: '' },
  { title: 'Más recientes', value: 'recientes' },
] as const

export interface ClosedPublicListing {
  id: string
  rubro: ClosedRubro
  state: ClosedState
  since: string
  title: string
  price: number | null
  currency: 'UYU' | 'USD' | null
  image: string | null
  url: string | null
  place: string
  source: string
  facts: {
    year?: number
    km?: number
    bedrooms?: number
    area?: number
    propertyType?: string
  }
}
export const CLOSED_ROW_PROJECTION = {
  _id: 0,
  id: 1,
  rubro: 1,
  state: 1,
  since: 1,
  title: 1,
  price: 1,
  currency: 1,
  image: 1,
  url: 1,
  place: 1,
  source: 1,
  facts: 1,
} as const

export type ClosedCounts = Partial<Record<ClosedRubro, Partial<Record<ClosedState, number>>>>

export interface ClosedListResponse {
  status: 'ok' | 'preparing' | 'unavailable'
  generatedAt: string
  total: number
  page: number
  perPage: number
  items: ClosedPublicListing[]
  /** Cuántos hay por rubro y estado con el texto buscado, sin los otros dos filtros. */
  counts: ClosedCounts
}

export interface ClosedQuery {
  q: string
  /** Varios, separados por coma (utils/multiFilter.ts). */
  rubro: string
  estado: string
  orden: ClosedSort
  pagina: number
}

const first = (value: unknown): string =>
  String((Array.isArray(value) ? value[0] : value) ?? '').trim()
const plain = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase()

export function closedNormalizeQuery(raw: Record<string, unknown>): ClosedQuery {
  const page = Number(first(raw.pagina))
  const orden = first(raw.orden) as ClosedSort
  return {
    q: first(raw.q).replace(/\s+/g, ' ').slice(0, 60),
    rubro: multiFilterOf(raw.rubro, CLOSED_RUBROS),
    estado: multiFilterOf(raw.estado, CLOSED_ESTADOS),
    orden: CLOSED_SORTS.includes(orden) ? orden : '',
    pagina: Number.isInteger(page) && page >= 1 && page <= 5_000 ? page : 1,
  }
}

/** Sólo lo que no es el valor por defecto: la misma búsqueda es siempre la misma dirección. */
export function closedQueryParams(query: ClosedQuery): Record<string, string> {
  const params: Record<string, string> = {}
  for (const key of ['q', 'rubro', 'estado', 'orden'] as const)
    if (query[key]) params[key] = query[key]
  if (query.pagina > 1) params.pagina = String(query.pagina)
  return params
}

export const closedFiltered = (query: ClosedQuery): boolean =>
  Object.keys(closedQueryParams(query)).length > 0

/** Los estados guardados que pide la búsqueda; todos si no pide ninguno. */
export const closedStatesOf = (estado: string): readonly ClosedState[] =>
  estado
    ? multiFilterList(estado).flatMap(item => CLOSED_ESTADO[item as ClosedEstado].states)
    : CLOSED_STATES

/** Cada palabra buscada, al principio de una palabra del título o del lugar (`words`, sin acentos). */
export function closedTextMatch(q: string): Record<string, unknown> {
  const words = plain(q)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .slice(0, 6)
  return words.length ? { $and: words.map(word => ({ words: { $regex: `\\b${word}` } })) } : {}
}

export function closedListMatch(query: ClosedQuery): Record<string, unknown> {
  return {
    ...closedTextMatch(query.q),
    ...(query.rubro ? { rubro: { $in: multiFilterList(query.rubro) } } : {}),
    ...(query.estado ? { state: { $in: [...closedStatesOf(query.estado)] } } : {}),
  }
}

export const closedSortSpec = (orden: ClosedSort): Record<string, 1 | -1> =>
  orden === 'recientes' ? { since: -1, id: 1 } : { certain: -1, since: -1, id: 1 }

/** Cuántos cumplen, sumados de la tabla de conteos: la lista no vuelve a contar. */
export function closedTotal(
  counts: ClosedCounts,
  query: Pick<ClosedQuery, 'rubro' | 'estado'>
): number {
  const rubros: readonly ClosedRubro[] = query.rubro
    ? (multiFilterList(query.rubro) as ClosedRubro[])
    : CLOSED_RUBROS
  const states = closedStatesOf(query.estado)
  return rubros.reduce(
    (sum, rubro) => sum + states.reduce((part, state) => part + (counts[rubro]?.[state] ?? 0), 0),
    0
  )
}

export const closedNumber = (value: number): string => value.toLocaleString('es-UY')

export interface ClosedOption {
  title: string
  value: string
  label: string
}
const option = (value: string, label: string, count: number): ClosedOption => ({
  title: `${label} (${closedNumber(count)})`,
  value,
  label,
})
/** Cada opción cuenta con el otro filtro puesto y sin el propio, como en los demás directorios. */
export const closedRubroOptions = (counts: ClosedCounts, query: ClosedQuery): ClosedOption[] =>
  CLOSED_RUBROS.map(rubro =>
    option(rubro, CLOSED_RUBRO[rubro].label, closedTotal(counts, { rubro, estado: query.estado }))
  )
export const closedEstadoOptions = (counts: ClosedCounts, query: ClosedQuery): ClosedOption[] =>
  CLOSED_ESTADOS.map(estado =>
    option(estado, CLOSED_ESTADO[estado].label, closedTotal(counts, { rubro: query.rubro, estado }))
  )

export interface ClosedFilterChip {
  key: string
  label: string
  keys: string[]
  /** Lo que escribió la persona: no se traduce. */
  verbatim?: boolean
}
export function closedFilterChips(query: ClosedQuery): ClosedFilterChip[] {
  const chips: ClosedFilterChip[] = []
  if (query.q) chips.push({ key: 'q', label: `«${query.q}»`, keys: ['q'], verbatim: true })
  if (query.rubro)
    chips.push({
      key: 'rubro',
      label: multiFilterList(query.rubro)
        .map(item => CLOSED_RUBRO[item as ClosedRubro].label)
        .join(' o '),
      keys: ['rubro'],
    })
  if (query.estado)
    chips.push({
      key: 'estado',
      label: multiFilterList(query.estado)
        .map(item => CLOSED_ESTADO[item as ClosedEstado].label)
        .join(' o '),
      keys: ['estado'],
    })
  return chips
}
export const closedQueryWithout = (query: ClosedQuery, keys: readonly string[]): ClosedQuery =>
  closedNormalizeQuery({
    ...closedQueryParams(query),
    ...Object.fromEntries(keys.map(key => [key, ''])),
    pagina: '',
  })

/** Lo que dice la etiqueta de la tarjeta. */
export function closedStateLabel(listing: Pick<ClosedPublicListing, 'state' | 'rubro'>): string {
  if (listing.state === 'sold') return listing.rubro === 'alquileres' ? 'Alquilado' : 'Vendido'
  if (listing.state === 'reserved') return 'Reservado'
  if (listing.state === 'paused') return 'Pausado'
  return 'Ya no está publicado'
}

/** «24 de diciembre», en el idioma del lector y en hora de Uruguay. */
export function closedDay(value: string, locale = 'es'): string {
  const at = Date.parse(value)
  if (!Number.isFinite(at)) return ''
  return new Intl.DateTimeFormat(dateLocale(locale), {
    day: 'numeric',
    month: 'long',
    timeZone: siteTimeZone(value),
  }).format(at)
}
/**
 * Lo que va delante de la fecha: el día que lo vimos así, o el último que estuvo publicado. Aparte de
 * ella, porque la frase entera es otra cada día y la traducción por máquina nunca la tendría. Es una
 * etiqueta completa y no media frase: «Desde el» suelto salía «De la part de» en francés.
 */
export const closedSinceLabel = ({ state }: Pick<ClosedPublicListing, 'state'>): string =>
  state === 'unlisted' ? 'Publicado por última vez:' : 'Cambio detectado:'

export const closedPriceLine = (
  listing: Pick<ClosedPublicListing, 'price' | 'currency'>
): string =>
  listing.price === null || !listing.currency
    ? ''
    : `${listing.currency === 'USD' ? 'US$' : '$'} ${closedNumber(listing.price)}`

const PROPERTY_TYPE: Readonly<Record<string, string>> = {
  apartamento: 'Apartamento',
  casa: 'Casa',
  habitacion: 'Habitación',
  local: 'Local',
  oficina: 'Oficina',
  garaje: 'Garaje',
  terreno: 'Terreno',
}
export function closedFactsLine({ facts }: Pick<ClosedPublicListing, 'facts'>): string {
  return [
    facts.propertyType ? PROPERTY_TYPE[facts.propertyType] : '',
    facts.year ? String(facts.year) : '',
    facts.km ? `${closedNumber(facts.km)} km` : '',
    facts.bedrooms
      ? `${facts.bedrooms} ${facts.bedrooms === 1 ? 'dormitorio' : 'dormitorios'}`
      : '',
    facts.area ? `${closedNumber(Math.round(facts.area))} m²` : '',
  ]
    .filter(Boolean)
    .join(' · ')
}

const SOURCE: Readonly<Record<string, string>> = {
  facebook: 'Facebook Marketplace',
  mercadolibre: 'Mercado Libre',
  infocasas: 'InfoCasas',
  casasweb: 'Casasweb',
  elpais: 'El País Inmuebles',
  alquileresuy: 'alquileres.uy',
  tiktok: 'TikTok',
  instagram: 'Instagram',
  facebookreels: 'Facebook',
}
/** Las webs de automotoras no se nombran una por una. */
export const closedSourceLabel = (listing: Pick<ClosedPublicListing, 'source'>): string =>
  SOURCE[listing.source] ?? 'Web del vendedor'

export function closedEmptyList(
  query: ClosedQuery,
  status: ClosedListResponse['status']
): ClosedListResponse {
  return {
    status,
    generatedAt: '',
    total: 0,
    page: query.pagina,
    perPage: CLOSED_PER_PAGE,
    items: [],
    counts: {},
  }
}
