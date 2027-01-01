// /negocios-uruguay: los negocios de cada rubro (dentistas, ferreterías…) que muestra Google Maps, con los
// servicios y los precios que cada uno publica en su propio sitio. Los arma el job `currency-negocios`;
// los tipos de abajo son espejo de classes/negocios/types.ts.
//
// Puro y sin Vue: lo usan la API, las páginas y vitest. Los textos fijos, en negociosContent.ts.
import { foldSearchText } from './bankosSearch'
import { EMPRENDIMIENTO_DEPARTAMENTOS } from './emprendimientos'
import { formatUSD, formatUYU } from './format'
import type { LinkRow } from './linkRows'
import {
  type ListChip,
  type ListFacets,
  type ListFilter,
  listChips,
  nearestTo,
  searchList,
} from './listSearch'
import { multiFilterLike, multiFilterList, multiFilterOf } from './multiFilter'
import {
  OPINION_TOPICS,
  PRICE_MIN,
  type PriceLevel,
  type PriceRange,
  isComparable,
  opinionHighlights,
  ownerOf,
  priceLevel,
  priceRange,
  valueScore,
} from './negocioQuality'
import { type NegocioRubro, negocioPlural, negocioServiceLabel } from './negociosRubros'
import type { NegocioOfficial } from './officialServices'
import { pageTitle } from './pageSeo'
import { directoryPage, pageWithinResults } from './pageWithinResults'

export const NEGOCIOS_PATH = '/negocios-uruguay'
export const NEGOCIOS_PER_PAGE = 24

// ---------------------------------------------------------------------------
// Lo que guarda el job
// ---------------------------------------------------------------------------

/** Cuándo abre, resumido de su ficha de Google. El horario completo se pide en vivo. */
export interface NegocioHours {
  open24: boolean
  saturday: boolean
  sunday: boolean
  /** Cierra a las 22 o más tarde algún día de semana. */
  late: boolean
  readAt: string
}
/**
 * `parte`: por etapa, por maxilar o por sesión, no el trabajo entero. `promo`: por tiempo limitado o con
 * condición. `mensual`: cuota o plan. Sólo `precio` y `desde` se comparan.
 */
export type NegocioPriceKind = 'precio' | 'desde' | 'parte' | 'promo' | 'mensual'
/** Un precio que el negocio publica en su propio sitio, con la frase que lo dice. */
export interface NegocioPrice {
  service: string
  /** Sólo en dentistas: el tratamiento de `DENTAL_TREATMENTS`, o null si no se sabe cuál es. */
  treatment?: string | null
  label: string
  amount: number
  currency: 'UYU' | 'USD'
  kind: NegocioPriceKind
  /** En uno cargado a mano, lo que hay que saber de él: puede faltar. */
  quote: string
  url: string
  /** Sólo en los que se cargaron a mano para la guía de precios: el último día en que se vio escrito. */
  seenAt?: string
}
export interface NegocioService {
  key: string
  /** `nombre`: lo dice su nombre en Google Maps. `sitio`: lo dice su sitio web, con esa frase. */
  from: 'nombre' | 'sitio'
  quote: string | null
}
/** Cuántas de las opiniones leídas hablan bien o mal de un tema (`OPINION_TOPICS`). */
export interface OpinionTopic {
  key: string
  good: number
  bad: number
}
/** De qué hablan sus opiniones de Google Maps, sin ningún texto. */
export interface PlaceOpinions {
  readAt: string
  /** Cuántas se leyeron: a lo sumo cinco, las que Google muestra primero. */
  read: number
  topics: OpinionTopic[]
}
export interface NegocioEntry {
  placeId: string
  /** Único en su rubro; no cambia una vez dado. */
  slug: string
  name: string
  address: string | null
  locality: string | null
  department: string
  /** Barrio del INE, sólo en Montevideo. */
  barrio: string | null
  lat: number
  lng: number
  rating: number | null
  reviews: number
  closedForNow: boolean
  website: string | null
  instagram: string | null
  facebook: string | null
  /** Subió una foto a Google Maps: la da `negocioPhotoPath`. */
  photo?: true
  /** Se le puede escribir por WhatsApp. */
  whatsapp?: true
  hours: NegocioHours | null
  services: NegocioService[]
  prices: NegocioPrice[]
  /** Sólo en talleres: las marcas de autos que lo publican como service oficial. */
  official?: NegocioOfficial[]
  /** Falta en lo publicado antes de que se leyeran. */
  opinions?: PlaceOpinions | null
  /** Día en que se leyó su sitio web; null si no tiene o no se pudo leer. */
  siteReadAt: string | null
  /** Día en que Google Maps lo mostró por última vez. */
  seenAt: string
}
/** Un documento por rubro (`businessdirectories`). */
export interface NegociosSnapshot {
  key: string
  generatedAt: string
  /** Día del último barrido completo. */
  sweptAt: string
  entries: NegocioEntry[]
}

// ---------------------------------------------------------------------------
// Lugares
// ---------------------------------------------------------------------------

const slugOf = (text: string): string => foldSearchText(text).replace(/ /g, '-')
// «Peñarol, Lavalleja» es UN barrio del INE: con la coma parecería el departamento de Lavalleja.
const placeLabel = (place: string): string => place.replace(/, /g, ' / ')

/** El barrio en Montevideo y la localidad en el resto. */
const localPlace = (entry: Pick<NegocioEntry, 'department' | 'barrio' | 'locality'>) =>
  entry.department === 'Montevideo' ? entry.barrio : entry.locality

/** «Pocitos, Montevideo», «Ciudad de la Costa, Canelones», «Salto». */
export function negocioPlace(
  entry: Pick<NegocioEntry, 'department' | 'barrio' | 'locality'>
): string {
  const local = localPlace(entry)
  return [...new Set([local && placeLabel(local), entry.department])].filter(Boolean).join(', ')
}

/** Un lugar con página propia en cada rubro. Se eligieron por búsquedas medidas. */
export interface NegocioZone {
  slug: string
  /** Como va después de «en»: «el Prado». */
  name: string
  kind: 'departamento' | 'ciudad' | 'barrio'
  department: string
  /** Las localidades o barrios que abarca, como los escribe el dato. */
  covers: readonly string[]
}
const ciudad = (name: string, department: string): NegocioZone => ({
  slug: slugOf(name),
  name,
  kind: 'ciudad',
  department,
  covers: [name],
})
const barrio = (slug: string, name: string, covers: readonly string[]): NegocioZone => ({
  slug,
  name,
  kind: 'barrio',
  department: 'Montevideo',
  covers,
})
/** «local» es la dirección de las fichas (`/<rubro>/local/<slug>`): ninguna zona puede llamarse así. */
export const NEGOCIO_ZONES: readonly NegocioZone[] = Object.freeze([
  ...EMPRENDIMIENTO_DEPARTAMENTOS.map(({ slug, label }): NegocioZone => ({
    slug,
    name: label,
    kind: 'departamento',
    department: label,
    covers: [],
  })),
  ciudad('Ciudad de la Costa', 'Canelones'),
  ciudad('Las Piedras', 'Canelones'),
  ciudad('Pando', 'Canelones'),
  ciudad('La Paz', 'Canelones'),
  ciudad('Atlántida', 'Canelones'),
  ciudad('Punta del Este', 'Maldonado'),
  ciudad('San Carlos', 'Maldonado'),
  ciudad('Piriápolis', 'Maldonado'),
  ciudad('Carmelo', 'Colonia'),
  barrio('pocitos', 'Pocitos', ['Pocitos']),
  barrio('tres-cruces', 'Tres Cruces', ['Tres Cruces']),
  barrio('colon', 'Colón', ['Colón Centro y Noroeste', 'Colón Sureste, Abayubá']),
  barrio('piedras-blancas', 'Piedras Blancas', ['Piedras Blancas']),
  barrio('carrasco', 'Carrasco', ['Carrasco', 'Carrasco Norte']),
  barrio('centro', 'el Centro', ['Centro']),
  barrio('malvin', 'Malvín', ['Malvín', 'Malvín Norte']),
  barrio('cerro', 'el Cerro', ['Cerro']),
  barrio('ciudad-vieja', 'Ciudad Vieja', ['Ciudad Vieja']),
  barrio('punta-carretas', 'Punta Carretas', ['Punta Carretas']),
  barrio('aguada', 'la Aguada', ['Aguada']),
  barrio('prado', 'el Prado', ['Prado, Nueva Savona']),
  barrio('sayago', 'Sayago', ['Sayago']),
  barrio('buceo', 'el Buceo', ['Buceo']),
  barrio('cordon', 'Cordón', ['Cordón']),
  barrio('la-blanqueada', 'La Blanqueada', ['La Blanqueada']),
  barrio('union', 'la Unión', ['Unión']),
])
export const negocioZone = (slug: unknown): NegocioZone | null =>
  NEGOCIO_ZONES.find(zone => zone.slug === slug) ?? null
/** «Prado», para una lista: sin el artículo. */
export const negocioZoneLabel = (zone: Pick<NegocioZone, 'name'>): string =>
  zone.name.replace(/^(?:el|la) /, '')

/** Con menos negocios que éstos la página de una zona no se indexa. */
export const NEGOCIO_ZONE_MIN = 4

function inZone(entry: NegocioEntry, zone: NegocioZone | null): boolean {
  if (!zone) return true
  if (entry.department !== zone.department) return false
  return zone.kind === 'departamento' || zone.covers.includes(localPlace(entry) ?? '')
}
/** Las zonas cuya página se indexa. */
export const negociosIndexedZones = (snapshot: NegociosSnapshot): NegocioZone[] =>
  NEGOCIO_ZONES.filter(
    zone => snapshot.entries.filter(entry => inZone(entry, zone)).length >= NEGOCIO_ZONE_MIN
  )
/** La zona más chica con página propia donde queda. */
export const negocioZoneOf = (entry: NegocioEntry): NegocioZone | null =>
  NEGOCIO_ZONES.find(zone => zone.kind !== 'departamento' && inZone(entry, zone)) ??
  NEGOCIO_ZONES.find(zone => inZone(entry, zone)) ??
  null

export const negociosRubroPath = (rubro: Pick<NegocioRubro, 'key'>): string =>
  `${NEGOCIOS_PATH}/${rubro.key}`
export const negociosZonePath = (
  rubro: Pick<NegocioRubro, 'key'>,
  zone: Pick<NegocioZone, 'slug'>
): string => `${negociosRubroPath(rubro)}/${zone.slug}`
export const negocioPath = (rubro: Pick<NegocioRubro, 'key'>, slug: string): string =>
  `${negociosRubroPath(rubro)}/local/${slug}`

/** El nombre de su lista: guardados, ocultos y «Anterior» y «Siguiente». Es la misma en cada zona. */
export const negociosFeed = (rubro: Pick<NegocioRubro, 'key'>): string => `negocios-${rubro.key}`
/** La foto que el negocio subió a Google Maps. */
export const negocioPhotoPath = (rubro: Pick<NegocioRubro, 'key'>, slug: string): string =>
  `/api/negocios/${rubro.key}/foto/${slug}.jpg`

export const negocioMapsUrl = (entry: { name: string; placeId: string }): string =>
  `https://www.google.com/maps/search/?${new URLSearchParams({
    api: '1',
    query: `${entry.name}, Uruguay`,
    query_place_id: entry.placeId,
  })}`
/** «clinica.com.uy», para nombrar un enlace. */
export const negocioHost = (url: string): string => new URL(url).hostname.replace(/^www\./, '')

// ---------------------------------------------------------------------------
// La búsqueda
// ---------------------------------------------------------------------------

export type NegociosFilterKey =
  'departamento' | 'lugar' | 'marca' | 'servicio' | 'opinan' | 'abre' | 'tiene'
/** Los filtros, tal como viajan en la URL. Los de lista llevan varios valores separados por coma. */
export type NegociosQuery = Record<NegociosFilterKey, string> & {
  q: string
  orden: string
  vista: 'lista' | 'mapa'
  pagina: number
}
export const NEGOCIOS_FILTERS: readonly { key: NegociosFilterKey; label: string; hint?: string }[] =
  [
    { key: 'departamento', label: 'Departamento' },
    { key: 'lugar', label: 'Barrio o localidad' },
    {
      key: 'marca',
      label: 'Service oficial de',
      hint: 'Los que la marca nombra en su sitio de Uruguay.',
    },
    {
      key: 'servicio',
      label: 'Servicio',
      hint: 'Sólo aparecen los que lo dicen en su nombre o en su sitio.',
    },
    {
      key: 'opinan',
      label: 'Qué destacan',
      hint: 'Lo que dicen sus opiniones de Google Maps, si tiene varias.',
    },
    {
      key: 'abre',
      label: 'Abre',
      hint: 'Sólo aparecen los que tienen horario en Google Maps.',
    },
    { key: 'tiene', label: 'Que tenga' },
  ]
export const NEGOCIOS_SORTS = [
  { value: 'destacados', title: 'Calidad y precio', short: 'Calidad y precio' },
  { value: 'opiniones', title: 'Con más opiniones', short: 'Más opiniones' },
  { value: 'nombre', title: 'De la A a la Z', short: 'A a Z' },
] as const

export const NEGOCIO_OPENINGS: Readonly<Record<string, string>> = Object.freeze({
  '24-horas': 'Las 24 horas',
  sabado: 'Los sábados',
  domingo: 'Los domingos',
  tarde: 'Hasta las 22 o más',
})
export const NEGOCIO_FEATURES: Readonly<Record<string, string>> = Object.freeze({
  whatsapp: 'WhatsApp',
  web: 'Sitio web',
  precios: 'Precios publicados',
  gratis: 'Primera consulta sin costo',
  opiniones: 'Opiniones en Google',
})
const openingsOf = (hours: NegocioHours | null): string[] =>
  !hours
    ? []
    : [
        ...(hours.open24 ? ['24-horas'] : []),
        ...(hours.saturday ? ['sabado'] : []),
        ...(hours.sunday ? ['domingo'] : []),
        ...(hours.late ? ['tarde'] : []),
      ]
/** Un precio publicado también dice que lo hace. */
const servicesOf = (entry: NegocioEntry): string[] => [
  ...new Set([
    ...entry.services.map(service => service.key),
    ...entry.prices.map(price => price.service),
  ]),
]
const featuresOf = (entry: NegocioEntry): string[] => [
  ...(entry.whatsapp ? ['whatsapp'] : []),
  ...(entry.website ? ['web'] : []),
  ...(entry.prices.some(price => price.amount) ? ['precios'] : []),
  ...(entry.prices.some(price => !price.amount) ? ['gratis'] : []),
  ...(entry.rating ? ['opiniones'] : []),
]

const departmentLabels = new Map(EMPRENDIMIENTO_DEPARTAMENTOS.map(item => [item.slug, item.label]))
/** Unos cientos de lugares para miles de negocios: cada uno se escribe una vez. */
const placeOptions = new Map<string, readonly [{ value: string; label: string }]>()
function placeOption(text: string | null): { value: string; label: string }[] {
  if (!text) return []
  const known = placeOptions.get(text) ?? [{ value: slugOf(text), label: placeLabel(text) }]
  placeOptions.set(text, known)
  return [...known]
}
type NegociosFilter = ListFilter<NegocioEntry, NegociosFilterKey>
/** Lo que un negocio cumple de un filtro no cambia mientras dure su documento: se calcula una vez. */
function once({ valuesOf, ...filter }: NegociosFilter): NegociosFilter {
  const known = new WeakMap<NegocioEntry, ReturnType<typeof valuesOf>>()
  return {
    ...filter,
    valuesOf: entry => {
      const values = known.get(entry) ?? valuesOf(entry)
      known.set(entry, values)
      return values
    },
  }
}
const filtersOf = new Map<string, readonly NegociosFilter[]>()
/** Los filtros de lista de un rubro: los servicios son los suyos. */
function listFilters(rubro: NegocioRubro): readonly NegociosFilter[] {
  const known = filtersOf.get(rubro.key) ?? rubroFilters(rubro).map(once)
  filtersOf.set(rubro.key, known)
  return known
}
function rubroFilters(rubro: NegocioRubro): readonly NegociosFilter[] {
  const named = (labels: Readonly<Record<string, string>>, keys: readonly string[]) =>
    keys.map(value => ({ value, label: labels[value]! }))
  return [
    {
      key: 'departamento',
      valuesOf: entry => placeOption(entry.department),
      labelOf: value => departmentLabels.get(value),
    },
    { key: 'lugar', valuesOf: entry => placeOption(localPlace(entry)) },
    {
      key: 'marca',
      valuesOf: entry =>
        (entry.official ?? []).map(({ brand, name }) => ({ value: brand, label: name })),
    },
    {
      key: 'servicio',
      all: true,
      order: rubro.services.map(service => service.key),
      valuesOf: entry =>
        servicesOf(entry).map(value => ({ value, label: negocioServiceLabel(rubro, value) })),
      labelOf: value => negocioServiceLabel(rubro, value),
    },
    {
      key: 'opinan',
      all: true,
      order: Object.keys(OPINION_TOPICS),
      valuesOf: entry =>
        opinionHighlights(entry).praise.map(value => ({
          value,
          label: OPINION_TOPICS[value]!.good,
        })),
      labelOf: value => OPINION_TOPICS[value]?.good,
    },
    {
      key: 'abre',
      all: true,
      order: Object.keys(NEGOCIO_OPENINGS),
      valuesOf: entry => named(NEGOCIO_OPENINGS, openingsOf(entry.hours)),
      labelOf: value => NEGOCIO_OPENINGS[value],
    },
    {
      key: 'tiene',
      all: true,
      order: Object.keys(NEGOCIO_FEATURES),
      valuesOf: entry => named(NEGOCIO_FEATURES, featuresOf(entry)),
      labelOf: value => NEGOCIO_FEATURES[value],
    },
  ]
}

/** Los filtros que tienen sentido en cada lista: en la de Pocitos no se elige departamento. */
export const negociosFilterKeys = (
  rubro: Pick<NegocioRubro, 'key'>,
  zone: NegocioZone | null
): NegociosFilterKey[] =>
  NEGOCIOS_FILTERS.map(filter => filter.key).filter(key => {
    if (key === 'marca') return rubro.key === 'talleres-mecanicos'
    if (key === 'departamento') return !zone
    return key !== 'lugar' || !zone || zone.kind === 'departamento'
  })

export function negociosNormalizeQuery(
  rubro: NegocioRubro,
  zone: NegocioZone | null,
  raw: Readonly<Record<string, unknown>>
): NegociosQuery {
  const keys = negociosFilterKeys(rubro, zone)
  return {
    q: typeof raw.q === 'string' ? raw.q.replace(/\s+/g, ' ').trim().slice(0, 60) : '',
    departamento: keys.includes('departamento')
      ? multiFilterOf(raw.departamento, [...departmentLabels.keys()])
      : '',
    lugar: keys.includes('lugar') ? multiFilterLike(raw.lugar, /^[a-z0-9-]{2,60}$/, true) : '',
    marca: keys.includes('marca') ? multiFilterLike(raw.marca, /^[a-z0-9-]{2,30}$/, true) : '',
    servicio: multiFilterOf(
      raw.servicio,
      rubro.services.map(service => service.key)
    ),
    opinan: multiFilterOf(raw.opinan, Object.keys(OPINION_TOPICS)),
    abre: multiFilterOf(raw.abre, Object.keys(NEGOCIO_OPENINGS)),
    tiene: multiFilterOf(raw.tiene, Object.keys(NEGOCIO_FEATURES)),
    orden: NEGOCIOS_SORTS.find(sort => sort.value === raw.orden)?.value ?? 'destacados',
    vista: raw.vista === 'mapa' ? 'mapa' : 'lista',
    pagina: directoryPage(raw.pagina),
  }
}

/** Lo que va en la URL: sin lo vacío ni lo que ya es el valor por defecto. */
export function negociosQueryParams(query: NegociosQuery): Record<string, string> {
  const params: Record<string, string> = {}
  if (query.q) params.q = query.q
  for (const { key } of NEGOCIOS_FILTERS) if (query[key]) params[key] = query[key]
  if (query.orden !== 'destacados') params.orden = query.orden
  if (query.vista !== 'lista') params.vista = query.vista
  if (query.pagina > 1) params.pagina = String(query.pagina)
  return params
}

export type NegociosChipKey = 'q' | NegociosFilterKey
/** La misma búsqueda sin esos filtros, desde la primera página. */
export function negociosQueryWithout(
  query: NegociosQuery,
  keys: readonly NegociosChipKey[]
): NegociosQuery {
  const next = { ...query, pagina: 1 }
  for (const key of keys) next[key] = ''
  return next
}

export type NegociosFacets = ListFacets<NegociosFilterKey>
export const negociosChips = (
  rubro: NegocioRubro,
  query: NegociosQuery,
  facets: NegociosFacets
): ListChip<NegociosFilterKey>[] => listChips(listFilters(rubro), query, facets)

const spanish = new Intl.Collator('es')
const byName = (a: NegocioEntry, b: NegocioEntry) => spanish.compare(a.name, b.name)
type Compare = (a: NegocioEntry, b: NegocioEntry) => number
const SORTERS: Record<string, Compare> = {
  opiniones: (a, b) => b.reviews - a.reviews || byName(a, b),
  nombre: byName,
}
/** Todos en un orden, con los cerrados al final. Una vez por documento: filtrar no cambia el orden. */
const sortedBy = new WeakMap<NegociosSnapshot, Map<string, NegocioEntry[]>>()
function entriesBy(snapshot: NegociosSnapshot, order: string): NegocioEntry[] {
  const orders = sortedBy.get(snapshot) ?? new Map<string, NegocioEntry[]>()
  sortedBy.set(snapshot, orders)
  const known = orders.get(order)
  if (known) return known
  const scores = new Map(snapshot.entries.map(entry => [entry, valueScore(snapshot, entry)]))
  const compare = SORTERS[order] ?? ((a, b) => scores.get(b)! - scores.get(a)! || byName(a, b))
  const sorted = [...snapshot.entries].sort(
    (a, b) => Number(a.closedForNow) - Number(b.closedForNow) || compare(a, b)
  )
  orders.set(order, sorted)
  return sorted
}

function searchNegocios(
  snapshot: NegociosSnapshot | null,
  rubro: NegocioRubro,
  zone: NegocioZone | null,
  query: NegociosQuery
) {
  const entries = (snapshot ? entriesBy(snapshot, query.orden) : []).filter(entry =>
    inZone(entry, zone)
  )
  const { found, facets } = searchList(entries, listFilters(rubro), query, entry =>
    [entry.name, entry.address, entry.barrio, entry.locality, entry.department]
      .filter(Boolean)
      .join(' ')
  )
  return { entries, found, facets }
}

// ---------------------------------------------------------------------------
// Lo que viaja a la lista y al mapa
// ---------------------------------------------------------------------------

/** Lo que dibuja una tarjeta. Lo que falta no viaja: un rubro puede tener mil puntos en el mapa. */
export interface NegocioCard {
  /** El slug de su página. */
  id: string
  placeId: string
  name: string
  address?: string
  place: string
  lat: number
  lng: number
  rating?: number
  reviews?: number
  closed?: true
  /** Claves de `NEGOCIO_OPENINGS`. */
  opens?: string[]
  /** Primero los que se buscan. */
  services?: string[]
  /** Las marcas de autos que lo publican como service oficial. */
  /** brand is the filter key. name is the compact caption used by the card, quick view and MCP. */
  official?: { brand: string; name: string; work: NegocioOfficial['work'] }[]
  photo?: true
  whatsapp?: true
  prices?: Pick<NegocioPrice, 'service' | 'amount' | 'currency' | 'kind'>[]
  /** Contra lo que publican los demás, y en qué tratamientos. */
  level?: { level: PriceLevel; of: string[] }
  /** Hasta tres temas de `OPINION_TOPICS`. */
  praise?: string[]
  complaints?: string[]
}
const CARD_PRICES = 2
const CARD_PRAISE = 3

export function negocioCard(
  entry: NegocioEntry,
  snapshot: NegociosSnapshot,
  wanted: readonly string[] = []
): NegocioCard {
  const first = <T>(items: readonly T[], keyOf: (item: T) => string): T[] => [
    ...items.filter(item => wanted.includes(keyOf(item))),
    ...items.filter(item => !wanted.includes(keyOf(item))),
  ]
  const services = first(servicesOf(entry), key => key)
  const prices = first(entry.prices, price => price.service).slice(0, CARD_PRICES)
  const opens = openingsOf(entry.hours)
  const level = priceLevel(snapshot, entry)
  const { praise, complaints } = opinionHighlights(entry)
  return {
    id: entry.slug,
    placeId: entry.placeId,
    name: entry.name,
    ...(entry.address ? { address: entry.address } : {}),
    place: negocioPlace(entry),
    lat: entry.lat,
    lng: entry.lng,
    ...(entry.rating ? { rating: entry.rating, reviews: entry.reviews } : {}),
    ...(entry.closedForNow ? { closed: true } : {}),
    ...(level && level.level !== 'medio' ? { level } : {}),
    ...(praise.length ? { praise: praise.slice(0, CARD_PRAISE) } : {}),
    ...(complaints.length ? { complaints } : {}),
    ...(opens.length ? { opens } : {}),
    ...(services.length ? { services } : {}),
    ...(entry.official
      ? {
          official: entry.official.map(({ brand, name, work }) => ({
            brand,
            name: work === 'chapa' ? `${name} (sólo chapa y pintura)` : name,
            work,
          })),
        }
      : {}),
    ...(entry.photo ? { photo: true } : {}),
    ...(entry.whatsapp ? { whatsapp: true } : {}),
    ...(prices.length
      ? {
          prices: prices.map(({ service, amount, currency, kind }) => ({
            service,
            amount,
            currency,
            kind,
          })),
        }
      : {}),
  }
}

/** «$ 1.200», «US$ 300». Una consulta en cero es sin costo. */
export function negocioAmount(price: Pick<NegocioPrice, 'amount' | 'currency'>): string {
  if (!price.amount) return 'Sin costo'
  return price.currency === 'USD' ? formatUSD(price.amount, 0) : formatUYU(price.amount, 0)
}
/** Lo que el monto no dice solo, detrás de él («desde» va adelante). */
export const NEGOCIO_PRICE_KINDS: Readonly<Record<NegocioPriceKind, string>> = Object.freeze({
  precio: '',
  desde: '',
  parte: 'por etapa o por sesión',
  promo: 'en promoción',
  mensual: 'por mes',
})

/** Un departamento (en la lista entera) o un barrio o localidad (en la de un departamento). */
export interface NegociosGroup {
  value: string
  label: string
  total: number
}
/** Lo que publican de un servicio varios negocios: nunca un promedio. */
export interface NegociosPriceRow {
  service: string
  label: string
  currency: NegocioPrice['currency']
  /** Cuántos negocios lo publican; una cadena es uno. */
  total: number
  low: number
  high: number
}
/** Lo que la página dice de su lista entera, sin importar los filtros puestos. */
export interface NegociosSummary {
  total: number
  /** Los que dicen algún servicio o precio en su nombre o en su sitio. */
  withServices: number
  withPrices: number
  groups: NegociosGroup[]
  prices: NegociosPriceRow[]
}
export interface NegociosResponse {
  items: NegocioCard[]
  matched: number
  page: number
  perPage: number
  facets: NegociosFacets
  summary: NegociosSummary
  sweptAt: string | null
  unavailable: boolean
  /** Los rubros que ya tienen lista. null: no se pudo saber. */
  published: readonly string[] | null
}
/** Un rubro que el job todavía no leyó nunca. No es una falla: la página lo dice y no se indexa. */
export const negociosUnread = (published: readonly string[] | null, { key }: { key: string }) =>
  published !== null && !published.includes(key)

export function negociosPriceRows(
  entries: readonly NegocioEntry[],
  rubro: NegocioRubro
): NegociosPriceRow[] {
  return rubro.services.flatMap(({ key, label }) =>
    (['UYU', 'USD'] as const).flatMap(currency => {
      const owners = new Set<string>()
      const amounts = entries.flatMap(entry => {
        const own = entry.prices.filter(
          price => price.service === key && price.currency === currency && isComparable(price)
        )
        if (own.length) owners.add(ownerOf(entry))
        return own.map(price => price.amount)
      })
      return owners.size >= PRICE_MIN
        ? [
            {
              service: key,
              label,
              currency,
              total: owners.size,
              low: Math.min(...amounts),
              high: Math.max(...amounts),
            },
          ]
        : []
    })
  )
}

function summaryOf(
  entries: readonly NegocioEntry[],
  rubro: NegocioRubro,
  zone: NegocioZone | null
): NegociosSummary {
  const groups = new Map<string, NegociosGroup>()
  for (const entry of zone && zone.kind !== 'departamento' ? [] : entries) {
    const [item] = placeOption(zone ? localPlace(entry) : entry.department)
    if (!item) continue
    const group = groups.get(item.value) ?? { ...item, total: 0 }
    group.total++
    groups.set(item.value, group)
  }
  return {
    total: entries.length,
    withServices: entries.filter(entry => servicesOf(entry).length).length,
    withPrices: entries.filter(entry => entry.prices.length).length,
    groups: [...groups.values()].sort(
      (a, b) => b.total - a.total || a.label.localeCompare(b.label, 'es')
    ),
    prices: rubro.prices ? negociosPriceRows(entries, rubro) : [],
  }
}

/** Una página de la lista. Sin documento (`null`) la forma es la misma, vacía y `unavailable`. */
export function negociosList(
  snapshot: NegociosSnapshot | null,
  rubro: NegocioRubro,
  zone: NegocioZone | null,
  query: NegociosQuery,
  published: readonly string[] | null = null
): NegociosResponse {
  const { entries, found, facets } = searchNegocios(snapshot, rubro, zone, query)
  const page = pageWithinResults(query.pagina, found.length, NEGOCIOS_PER_PAGE)
  const wanted = multiFilterList(query.servicio)
  return {
    items: found
      .slice((page - 1) * NEGOCIOS_PER_PAGE, page * NEGOCIOS_PER_PAGE)
      .map(entry => negocioCard(entry, snapshot!, wanted)),
    matched: found.length,
    page,
    perPage: NEGOCIOS_PER_PAGE,
    facets: facets(),
    summary: summaryOf(entries, rubro, zone),
    sweptAt: snapshot?.sweptAt ?? null,
    unavailable: !snapshot,
    published,
  }
}

/** Todos los de la búsqueda, de una vez: elegir uno en el mapa no pide nada más. */
export interface NegociosMapResponse {
  items: NegocioCard[]
  total: number
}
export function negociosMap(
  snapshot: NegociosSnapshot | null,
  rubro: NegocioRubro,
  zone: NegocioZone | null,
  query: NegociosQuery
): NegociosMapResponse {
  if (!snapshot) return { items: [], total: 0 }
  const { found } = searchNegocios(snapshot, rubro, zone, query)
  const wanted = multiFilterList(query.servicio)
  return { items: found.map(entry => negocioCard(entry, snapshot, wanted)), total: found.length }
}
/** El departamento que se mira, si es uno solo: hasta dónde encuadra el mapa. */
export const negociosDepartment = (zone: NegocioZone | null, query: NegociosQuery): string | null =>
  zone?.department ?? departmentLabels.get(query.departamento) ?? null

/** La portada: cuántos hay en cada rubro. */
export interface NegociosHub {
  rubros: {
    key: string
    total: number
    sweptAt: string | null
    /** En cuántos departamentos hay alguno. */
    departments: number
  }[]
  /** Entre todos. Una pizzería que también es bar está en dos listas y es una sola. */
  total: number
  unavailable: boolean
}
export function negociosHub(
  rubros: readonly NegocioRubro[],
  snapshots: readonly (NegociosSnapshot | null)[]
): NegociosHub {
  return {
    rubros: rubros.map(({ key }, index) => {
      const snapshot = snapshots[index]
      return {
        key,
        total: snapshot?.entries.length ?? 0,
        sweptAt: snapshot?.sweptAt ?? null,
        departments: new Set(snapshot?.entries.map(entry => entry.department)).size,
      }
    }),
    total: new Set(snapshots.flatMap(one => one?.entries.map(({ placeId }) => placeId) ?? [])).size,
    unavailable: !snapshots.some(Boolean),
  }
}

/**
 * Los departamentos (o los lugares de uno) como enlaces: a la página de esa zona si la tiene, si no a la
 * lista filtrada. Una zona que junta dos barrios no representa a ninguno de los dos.
 */
export function negociosGroupRows(
  groups: readonly NegociosGroup[],
  rubro: NegocioRubro,
  zone: NegocioZone | null
): LinkRow[] {
  const base = zone ? negociosZonePath(rubro, zone) : negociosRubroPath(rubro)
  const total = new Intl.NumberFormat('es-UY')
  return groups.map(group => {
    const own = NEGOCIO_ZONES.find(item =>
      zone
        ? item.kind !== 'departamento' &&
          item.department === zone.department &&
          item.covers.length === 1 &&
          slugOf(item.covers[0]!) === group.value
        : item.kind === 'departamento' && item.slug === group.value
    )
    const to = own
      ? negociosZonePath(rubro, own)
      : `${base}?${zone ? 'lugar' : 'departamento'}=${group.value}#lista`
    return {
      to,
      href: to,
      label: group.label,
      meta: `${total.format(group.total)} ${group.total === 1 ? rubro.singular : negocioPlural(rubro)}`,
    }
  })
}

/** El punto de un negocio en `LocationsMap`. */
export const NEGOCIO_PIN_COLOR = '#1a5fb4'
export const negocioPin = (rubro: NegocioRubro) => (card: NegocioCard) => ({
  id: card.id,
  origin: 'negocios',
  name: `${card.name}, ${card.place}`,
  icon: rubro.icon,
  color: NEGOCIO_PIN_COLOR,
  iconLabel: rubro.title,
  dept: '',
  locality: '',
  address: card.address ?? '',
  phone: '',
  hours: '',
  lat: card.lat,
  lng: card.lng,
  mapUrl: '',
  source: 'negocios',
})

// ---------------------------------------------------------------------------
// La página de un negocio
// ---------------------------------------------------------------------------

export interface NearbyNegocio {
  entry: NegocioCard
  km: number
}
export interface NegocioFicha {
  entry: NegocioEntry
  /** La misma tarjeta de la lista. */
  card: NegocioCard
  /** Al lado de cada precio suyo, entre cuánto y cuánto lo publican todos. */
  ranges: (PriceRange | null)[]
  nearby: NearbyNegocio[]
  sweptAt: string
}
const NEARBY_ON_PAGE = 6
export function negocioFicha(snapshot: NegociosSnapshot, slug: string): NegocioFicha | null {
  const entry = snapshot.entries.find(item => item.slug === slug)
  if (!entry) return null
  const others = snapshot.entries.filter(item => item !== entry && !item.closedForNow)
  return {
    entry,
    card: negocioCard(entry, snapshot),
    ranges: entry.prices.map(price => priceRange(snapshot, price)),
    nearby: nearestTo(others, entry, NEARBY_ON_PAGE).map(near => ({
      entry: negocioCard(near.entry, snapshot),
      km: near.km,
    })),
    sweptAt: snapshot.sweptAt,
  }
}

/** Los servicios para mostrar: una frase que nombra dos sale una vez, con los dos. */
export function negocioServiceQuotes(
  rubro: NegocioRubro,
  services: readonly NegocioService[]
): { quote: string | null; labels: string[] }[] {
  const byQuote = new Map<string, string[]>()
  for (const { key, quote } of services)
    byQuote.set(quote ?? '', [...(byQuote.get(quote ?? '') ?? []), negocioServiceLabel(rubro, key)])
  return [...byQuote].map(([quote, labels]) => ({ quote: quote || null, labels }))
}

/** ¿Su página dice algo que Google Maps no diga ya? Sólo si se leyó algo en su propio sitio. */
export const negocioIndexable = (entry: NegocioEntry): boolean =>
  !entry.closedForNow &&
  (entry.prices.length > 0 || entry.services.some(service => service.from === 'sitio'))

/** El primero que entra en `max`; si ninguno, el último. */
const fitting = (options: readonly string[], length: (text: string) => number, max: number) =>
  options.find(option => length(option) <= max) ?? options.at(-1)!
const titleLength = (title: string): number => pageTitle(title).length

type Named = Pick<NegocioZone, 'name'>
/** La lista entera de un rubro, nombrada como una zona. */
export const NEGOCIOS_COUNTRY: Named = Object.freeze({ name: 'Uruguay' })
export function negociosZoneTitle(rubro: NegocioRubro, zone: Named): string {
  const base = `${rubro.title} en ${zone.name}`
  return fitting([`${base}: opiniones y servicios`, `${base}: opiniones`, base], titleLength, 60)
}
export function negociosZoneDescription(rubro: NegocioRubro, zone: Named, total: number): string {
  const what = rubro.prices
    ? 'dirección, teléfono, opiniones de Google Maps, servicios y precios que publican.'
    : 'dirección, teléfono, opiniones de Google Maps y los servicios que dicen tener.'
  const who = total
    ? `${total} ${total === 1 ? rubro.singular : negocioPlural(rubro)}`
    : rubro.title
  return `${who} en ${zone.name}, en lista y en mapa: ${what}`
}

/** «Clínica Sonrisas en Pocitos»: el nombre como lo escribe Google y dónde queda. */
export function negocioTitle(entry: NegocioEntry): string {
  const place = (localPlace(entry) ?? entry.department).split(',')[0]!
  const named = foldSearchText(entry.name).includes(foldSearchText(place))
  return fitting([named ? entry.name : `${entry.name} en ${place}`, entry.name], titleLength, 60)
}
export function negocioDescription(rubro: NegocioRubro, entry: NegocioEntry): string {
  const what = entry.prices.length
    ? 'Servicios y precios que publica en su sitio, teléfono, horario y cómo llegar.'
    : 'Servicios, teléfono, horario, opiniones y cómo llegar.'
  const kind = `${rubro.singular[0]!.toUpperCase()}${rubro.singular.slice(1)}`
  const place = negocioPlace(entry)
  return fitting(
    [
      `${kind} en ${[entry.address, place].filter(Boolean).join(', ')}. ${what}`,
      `${kind} en ${place}. ${what}`,
    ],
    text => text.length,
    155
  )
}

/** El JSON-LD del negocio. Sin puntaje: es de Google, no nuestro. */
export const negocioBusinessNode = (rubro: NegocioRubro, entry: NegocioEntry) => ({
  '@type': rubro.schemaType,
  name: entry.name,
  address: {
    '@type': 'PostalAddress',
    ...(entry.address ? { streetAddress: entry.address } : {}),
    addressLocality: entry.locality ?? entry.department,
    addressRegion: entry.department,
    addressCountry: 'UY',
  },
  geo: { '@type': 'GeoCoordinates', latitude: entry.lat, longitude: entry.lng },
  hasMap: negocioMapsUrl(entry),
  ...(entry.website ? { url: entry.website } : {}),
  ...(entry.instagram || entry.facebook
    ? { sameAs: [entry.instagram, entry.facebook].filter(Boolean) }
    : {}),
})
