// /residenciales-para-adultos-mayores-uruguay: los residenciales y hogares para personas mayores que
// nombran las listas del MSP y del MIDES, unidas cada semana por el job `currency-residenciales` (espejo
// de classes/residenciales/types.ts). Son unas 760 fichas, así que la API filtra y corta la página.
//
// Puro y sin Vue: lo usan la API, las páginas y vitest. Los textos fijos, en residencialesContent.ts.
import { foldSearchText } from './bankosSearch'
import { distanceKm } from './branches'
import { EMPRENDIMIENTO_DEPARTAMENTOS } from './emprendimientos'
import { multiFilterLabel, multiFilterLike, multiFilterList, multiFilterOf } from './multiFilter'
import type { LinkRow } from './linkRows'
import { pageTitle } from './pageSeo'
import { directoryPage, pageWithinResults } from './pageWithinResults'

export const RESIDENCIALES_PATH = '/residenciales-para-adultos-mayores-uruguay'
export const RESIDENCIALES_PER_PAGE = 24

/** De la más avanzada a la menos; el orden por defecto de la lista es éste. */
export const RESIDENCIAL_STATUSES = [
  { id: 'habilitado', label: 'Habilitado por el MSP' },
  { id: 'certificado-social', label: 'Con certificado social del MIDES' },
  { id: 'estuvo-habilitado', label: 'Estuvo habilitado' },
  { id: 'registro', label: 'Sólo en el registro del MSP' },
] as const
export type ResidencialStatus = (typeof RESIDENCIAL_STATUSES)[number]['id']

export interface ResidencialEntry {
  id: string
  name: string
  status: ResidencialStatus
  department: string
  locality: string | null
  /** Barrio de Montevideo (INE) o balneario de Ciudad de la Costa. */
  area: string | null
  address: string | null
  phones: string[]
  /** Plazas de la lista vigente de habilitados. */
  places: number | null
  registeredIn: number | null
  socialCertificate: boolean
  /** Última lista de habilitados que lo nombró (AAAA-MM), si no está en la vigente. */
  lastLicensed: string | null
  /** La dirección de su página; null si el job todavía no se la dio. */
  slug: string | null
  lat: number | null
  lng: number | null
  /** Su ficha de Google Maps, con el puntaje del día en que se leyó. */
  google: ResidencialGoogle | null
  website: string | null
  instagram: string | null
  facebook: string | null
  /** Fotos de la casa en su sitio web, enlazadas. La lista y el mapa llevan sólo la primera. */
  photos: string[]
  /** Claves de `RESIDENCIAL_SERVICES` que nombra su sitio web. */
  services: string[]
}
export interface ResidencialGoogle {
  placeId: string
  rating: number | null
  count: number
  /** Google lo marca como cerrado definitivamente. */
  closed: boolean
  day: string
}

/** Lo que un sitio web puede decir que ofrece (`SITE_SERVICES`, classes/residenciales/website.ts). */
export const RESIDENCIAL_SERVICES: Readonly<Record<string, string>> = Object.freeze({
  medico: 'Médico',
  enfermeria: 'Enfermería',
  'cuidado-24-horas': 'Atención las 24 horas',
  nutricion: 'Nutricionista o menú a medida',
  fisioterapia: 'Fisioterapia',
  psicologia: 'Psicología o psiquiatría',
  recreacion: 'Talleres y recreación',
  'centro-de-dia': 'Centro de día',
  'estadia-temporal': 'Estadías temporales',
  demencia: 'Alzheimer y demencias',
  'habitacion-individual': 'Habitación individual',
  'bano-privado': 'Baño privado',
  jardin: 'Jardín o espacio al aire libre',
  'visitas-libres': 'Visitas sin horario',
  'emergencia-movil': 'Emergencia móvil',
  camaras: 'Cámaras',
  'podologia-peluqueria': 'Podología o peluquería',
  accesible: 'Ascensor o rampa',
})
const FEATURES: Readonly<Record<string, string>> = {
  fotos: 'Fotos',
  web: 'Sitio web',
  opiniones: 'Opiniones en Google',
  ...RESIDENCIAL_SERVICES,
}
export const RESIDENCIAL_FEATURE_KEYS = Object.keys(FEATURES)
const featuresOf = (entry: ResidencialEntry): string[] => [
  ...(entry.photos.length ? ['fotos'] : []),
  ...(entry.website ? ['web'] : []),
  ...(entry.google?.rating ? ['opiniones'] : []),
  ...entry.services,
]

/** Un documento escrito antes de que el job averiguara todo esto no trae esos campos. */
export const residencialEntry = (
  raw: Partial<ResidencialEntry> & Pick<ResidencialEntry, 'id' | 'name'>
): ResidencialEntry =>
  ({
    slug: null,
    lat: null,
    lng: null,
    google: null,
    website: null,
    instagram: null,
    facebook: null,
    photos: [],
    services: [],
    ...raw,
  }) as ResidencialEntry

export interface ResidencialesEditions {
  /** AAAA-MM de la lista vigente de habilitados. */
  licensed: string
  licensedUrl: string
  /** AAAA-MM-DD que declara la página del MIDES. */
  social: string
  /** AAAA-MM de la planilla del registro. */
  registry: string
}
export interface ResidencialesDocument {
  readAt: string
  editions: ResidencialesEditions
  entries: ResidencialEntry[]
}

const slugOf = (text: string): string => foldSearchText(text).replace(/ /g, '-')

/** El barrio en Montevideo y la localidad en el resto; null si ninguna lista lo dice. */
const localPlace = (entry: ResidencialEntry): string | null =>
  entry.department === 'Montevideo' ? entry.area : entry.locality
// «Peñarol, Lavalleja» es UN barrio del INE: con la coma parecería el departamento de Lavalleja.
const placeLabel = (place: string): string => place.replace(/, /g, ' / ')

/** «Solymar, Ciudad de la Costa, Canelones», «Pocitos, Montevideo», «Salto». */
export function residencialPlace(entry: ResidencialEntry): string {
  const parts = [entry.area && placeLabel(entry.area), entry.locality, entry.department]
  return [...new Set(parts.filter(Boolean))].join(', ')
}

export const residencialMapsUrl = (entry: ResidencialEntry): string =>
  `https://www.google.com/maps/search/?${new URLSearchParams({
    api: '1',
    query: [entry.name, entry.address, entry.locality ?? entry.department, 'Uruguay']
      .filter(Boolean)
      .join(', '),
    ...(entry.google ? { query_place_id: entry.google.placeId } : {}),
  })}`

export const residencialPath = (entry: Pick<ResidencialEntry, 'slug'>): string | null =>
  entry.slug && `${RESIDENCIALES_PATH}/residencial/${entry.slug}`

/** Su ficha de Google Maps, si tiene un puntaje que mostrar. */
export const residencialRated = (
  entry: Pick<ResidencialEntry, 'google'>
): (ResidencialGoogle & { rating: number }) | null =>
  entry.google?.rating ? { ...entry.google, rating: entry.google.rating } : null

/** «residencialprado.com.uy», para el crédito de una foto. */
export const residencialHost = (url: string): string => new URL(url).hostname.replace(/^www\./, '')

/** «2604 7480», «099 123 456». */
export const residencialPhone = (phone: string): string =>
  phone.startsWith('0')
    ? phone.replace(/^(\d{3})(\d{3})(\d+)$/, '$1 $2 $3')
    : phone.replace(/^(\d{4})(\d+)$/, '$1 $2')

/** «junio de 2026», de AAAA-MM o AAAA-MM-DD. */
export const residencialMonth = (month: string): string =>
  new Intl.DateTimeFormat('es-UY', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${month.slice(0, 7)}-15T12:00:00Z`)
  )

/** Una zona con página propia. Se eligieron por búsquedas medidas (docs/app/RESIDENCIALES.md). */
export interface ResidencialZone {
  slug: string
  name: string
  kind: 'departamento' | 'lugar'
  /** Los departamentos, localidades o barrios que abarca, como los escribe el dato. */
  covers: readonly string[]
}
export const RESIDENCIAL_ZONES: readonly ResidencialZone[] = Object.freeze([
  { slug: 'montevideo', name: 'Montevideo', kind: 'departamento', covers: ['Montevideo'] },
  { slug: 'canelones', name: 'Canelones', kind: 'departamento', covers: ['Canelones'] },
  { slug: 'maldonado', name: 'Maldonado', kind: 'departamento', covers: ['Maldonado'] },
  { slug: 'colonia', name: 'Colonia', kind: 'departamento', covers: ['Colonia'] },
  { slug: 'paysandu', name: 'Paysandú', kind: 'departamento', covers: ['Paysandú'] },
  { slug: 'salto', name: 'Salto', kind: 'departamento', covers: ['Salto'] },
  {
    slug: 'ciudad-de-la-costa',
    name: 'Ciudad de la Costa',
    kind: 'lugar',
    covers: ['Ciudad de la Costa'],
  },
  { slug: 'las-piedras', name: 'Las Piedras', kind: 'lugar', covers: ['Las Piedras'] },
  { slug: 'pocitos', name: 'Pocitos', kind: 'lugar', covers: ['Pocitos'] },
  { slug: 'carrasco', name: 'Carrasco', kind: 'lugar', covers: ['Carrasco', 'Carrasco Norte'] },
  { slug: 'prado', name: 'el Prado', kind: 'lugar', covers: ['Prado, Nueva Savona'] },
  { slug: 'malvin', name: 'Malvín', kind: 'lugar', covers: ['Malvín', 'Malvín Norte'] },
])
export const residencialZone = (slug: unknown): ResidencialZone | null =>
  RESIDENCIAL_ZONES.find(zone => zone.slug === slug) ?? null
export const residencialZonePath = (zone: Pick<ResidencialZone, 'slug'>): string =>
  `${RESIDENCIALES_PATH}/${zone.slug}`

/** El `<title>` de una zona: «de ancianos» es como se busca, y se cae si con la marca pasa de 60. */
export function residencialZoneTitle(zone: ResidencialZone): string {
  const title = `Residenciales de ancianos en ${zone.name}`
  return pageTitle(title).length <= 60 ? title : `Residenciales en ${zone.name}`
}

const inZone = (entry: ResidencialEntry, zone: ResidencialZone | null): boolean =>
  !zone ||
  zone.covers.includes(zone.kind === 'departamento' ? entry.department : (localPlace(entry) ?? ''))

/** Con menos fichas que éstas la página de una zona no se indexa. */
export const RESIDENCIAL_ZONE_MIN = 4

// ---------------------------------------------------------------------------
// Búsqueda
// ---------------------------------------------------------------------------

/** Los filtros, tal como viajan en la URL. Los de lista llevan varios valores separados por coma. */
export interface ResidencialesQuery {
  q: string
  departamento: string
  lugar: string
  estado: string
  /** Todo lo elegido a la vez, no una cosa o la otra: se busca el que tenga jardín Y enfermería. */
  tiene: string
  orden: string
  vista: 'lista' | 'mapa'
  pagina: number
}
export type ResidencialesFilterKey = 'departamento' | 'lugar' | 'estado' | 'tiene'
export const RESIDENCIALES_FILTERS: readonly { key: ResidencialesFilterKey; label: string }[] = [
  { key: 'departamento', label: 'Departamento' },
  { key: 'lugar', label: 'Barrio o localidad' },
  { key: 'estado', label: 'Estado' },
  { key: 'tiene', label: 'Que tenga' },
]
export const RESIDENCIALES_SORTS = [
  { value: 'estado', title: 'Habilitados primero', short: 'Habilitados' },
  { value: 'google', title: 'Mejor puntuados en Google', short: 'Puntaje' },
  { value: 'plazas', title: 'Con más plazas', short: 'Más plazas' },
  { value: 'nombre', title: 'De la A a la Z', short: 'A a Z' },
] as const

const DEPARTMENT_SLUGS = EMPRENDIMIENTO_DEPARTAMENTOS.map(department => department.slug)
const STATUS_IDS = RESIDENCIAL_STATUSES.map(status => status.id)

/** Los filtros que tienen sentido en cada lista: en la de Pocitos no se elige departamento. */
export const residencialesFilterKeys = (zone: ResidencialZone | null): ResidencialesFilterKey[] =>
  RESIDENCIALES_FILTERS.map(filter => filter.key).filter(
    key =>
      !zone ||
      key === 'estado' ||
      key === 'tiene' ||
      (key === 'lugar' && zone.kind === 'departamento')
  )

export function residencialesNormalizeQuery(
  zone: ResidencialZone | null,
  raw: Readonly<Record<string, unknown>>
): ResidencialesQuery {
  const keys = residencialesFilterKeys(zone)
  return {
    q: typeof raw.q === 'string' ? raw.q.replace(/\s+/g, ' ').trim().slice(0, 60) : '',
    departamento: keys.includes('departamento')
      ? multiFilterOf(raw.departamento, DEPARTMENT_SLUGS)
      : '',
    lugar: keys.includes('lugar') ? multiFilterLike(raw.lugar, /^[a-z0-9-]{2,60}$/, true) : '',
    estado: multiFilterOf(raw.estado, STATUS_IDS),
    tiene: multiFilterOf(raw.tiene, RESIDENCIAL_FEATURE_KEYS),
    orden: RESIDENCIALES_SORTS.find(sort => sort.value === raw.orden)?.value ?? 'estado',
    vista: raw.vista === 'mapa' ? 'mapa' : 'lista',
    pagina: directoryPage(raw.pagina),
  }
}

/** Lo que va en la URL: sin lo vacío ni lo que ya es el valor por defecto. */
export function residencialesQueryParams(query: ResidencialesQuery): Record<string, string> {
  const params: Record<string, string> = {}
  if (query.q) params.q = query.q
  for (const { key } of RESIDENCIALES_FILTERS) if (query[key]) params[key] = query[key]
  if (query.orden !== 'estado') params.orden = query.orden
  if (query.vista !== 'lista') params.vista = query.vista
  if (query.pagina > 1) params.pagina = String(query.pagina)
  return params
}

export type ResidencialesChipKey = 'q' | ResidencialesFilterKey
/** La misma búsqueda sin esos filtros, desde la primera página. */
export function residencialesQueryWithout(
  query: ResidencialesQuery,
  keys: readonly ResidencialesChipKey[]
): ResidencialesQuery {
  const next = { ...query, pagina: 1 }
  for (const key of keys) next[key] = ''
  return next
}

export interface ResidencialesOption {
  value: string
  label: string
  count: number
}
export type ResidencialesFacets = Record<ResidencialesFilterKey, ResidencialesOption[]>

export interface ResidencialesChip {
  key: string
  label: string
  keys: ResidencialesChipKey[]
}
export function residencialesChips(
  query: ResidencialesQuery,
  facets: ResidencialesFacets
): ResidencialesChip[] {
  const chips: ResidencialesChip[] = query.q
    ? [{ key: 'q', label: `«${query.q}»`, keys: ['q'] }]
    : []
  for (const { key } of RESIDENCIALES_FILTERS) {
    if (!query[key]) continue
    const name = (value: string) =>
      facets[key].find(option => option.value === value)?.label ?? value
    chips.push({
      key,
      label:
        key === 'tiene'
          ? multiFilterList(query.tiene).map(name).join(' + ')
          : multiFilterLabel(query[key], name),
      keys: [key],
    })
  }
  return chips
}

/** Un departamento (en la lista entera) o un barrio o localidad (en la de un departamento). */
export interface ResidencialesGroup {
  value: string
  label: string
  licensed: number
  places: number
  total: number
}
/** Lo que la página dice de su lista entera, sin importar los filtros puestos. */
export interface ResidencialesSummary {
  total: number
  byStatus: Record<ResidencialStatus, number>
  /** Plazas de los habilitados. */
  places: number
  groups: ResidencialesGroup[]
}
export interface ResidencialesResponse {
  items: ResidencialEntry[]
  matched: number
  page: number
  perPage: number
  facets: ResidencialesFacets
  summary: ResidencialesSummary
  editions: ResidencialesEditions | null
  readAt: string | null
  unavailable: boolean
}

const departmentLabels = new Map(EMPRENDIMIENTO_DEPARTAMENTOS.map(item => [item.slug, item.label]))
/** Los valores de una ficha en cada filtro, con su nombre. */
function valuesOf(
  entry: ResidencialEntry,
  key: ResidencialesFilterKey
): { value: string; label: string }[] {
  if (key === 'estado') return [{ value: entry.status, label: residencialStatusLabel(entry) }]
  if (key === 'tiene') return featuresOf(entry).map(value => ({ value, label: FEATURES[value]! }))
  const text = key === 'departamento' ? entry.department : localPlace(entry)
  return text ? [{ value: slugOf(text), label: placeLabel(text) }] : []
}
export const residencialStatusLabel = (entry: Pick<ResidencialEntry, 'status'>): string =>
  RESIDENCIAL_STATUSES.find(status => status.id === entry.status)!.label

const byName = (a: ResidencialEntry, b: ResidencialEntry) => a.name.localeCompare(b.name, 'es')
const statusRank = (entry: ResidencialEntry) => STATUS_IDS.indexOf(entry.status)
/** El promedio, corrido hacia el del directorio (4,3) cuando son pocas opiniones: un 5 con una sola no
 * le gana a un 4,8 con sesenta. */
const googleScore = ({ google }: ResidencialEntry): number =>
  google?.rating ? (google.rating * google.count + 4.3 * 10) / (google.count + 10) : 0
const SORTERS: Record<string, (a: ResidencialEntry, b: ResidencialEntry) => number> = {
  estado: (a, b) => statusRank(a) - statusRank(b) || byName(a, b),
  google: (a, b) =>
    googleScore(b) - googleScore(a) || statusRank(a) - statusRank(b) || byName(a, b),
  plazas: (a, b) =>
    (b.places ?? 0) - (a.places ?? 0) || statusRank(a) - statusRank(b) || byName(a, b),
  nombre: byName,
}

function matches(
  entry: ResidencialEntry,
  query: ResidencialesQuery,
  except?: ResidencialesFilterKey
): boolean {
  for (const { key } of RESIDENCIALES_FILTERS) {
    if (key === except || !query[key]) continue
    const values = valuesOf(entry, key).map(item => item.value)
    const wanted = multiFilterList(query[key])
    const has = (value: string) => values.includes(value)
    if (key === 'tiene' ? !wanted.every(has) : !wanted.some(has)) return false
  }
  const words = foldSearchText(query.q).split(' ').filter(Boolean)
  if (!words.length) return true
  const text = foldSearchText(
    [entry.name, entry.address, entry.area, entry.locality, entry.department, ...entry.phones]
      .filter(Boolean)
      .join(' ')
  )
  return words.every(word => text.includes(word))
}

function facetOf(
  entries: readonly ResidencialEntry[],
  query: ResidencialesQuery,
  key: ResidencialesFilterKey
): ResidencialesOption[] {
  const options = new Map<string, ResidencialesOption>()
  // Lo elegido se sigue ofreciendo aunque otro filtro lo deje en cero: si no, no se podría sacar.
  for (const value of multiFilterList(query[key])) {
    const label =
      departmentLabels.get(value) ??
      FEATURES[value] ??
      entries.flatMap(entry => valuesOf(entry, key)).find(item => item.value === value)?.label
    if (label) options.set(value, { value, label, count: 0 })
  }
  for (const entry of entries) {
    // Los de «Que tenga» se suman: el conteo es cuántos quedan si además se elige ése.
    if (!matches(entry, query, key === 'tiene' ? undefined : key)) continue
    for (const item of valuesOf(entry, key)) {
      const option = options.get(item.value) ?? { ...item, count: 0 }
      option.count++
      options.set(item.value, option)
    }
  }
  const order: readonly string[] | null =
    key === 'estado' ? STATUS_IDS : key === 'tiene' ? RESIDENCIAL_FEATURE_KEYS : null
  return [...options.values()].sort((a, b) =>
    order ? order.indexOf(a.value) - order.indexOf(b.value) : a.label.localeCompare(b.label, 'es')
  )
}

function summaryOf(
  entries: readonly ResidencialEntry[],
  zone: ResidencialZone | null
): ResidencialesSummary {
  const byStatus = Object.fromEntries(
    STATUS_IDS.map(id => [id, entries.filter(entry => entry.status === id).length])
  ) as Record<ResidencialStatus, number>
  const groups = new Map<string, ResidencialesGroup>()
  for (const entry of zone?.kind === 'lugar' ? [] : entries) {
    const [item] = valuesOf(entry, zone ? 'lugar' : 'departamento')
    if (!item) continue
    const group = groups.get(item.value) ?? { ...item, licensed: 0, places: 0, total: 0 }
    group.total++
    if (entry.status === 'habilitado') {
      group.licensed++
      group.places += entry.places ?? 0
    }
    groups.set(item.value, group)
  }
  return {
    total: entries.length,
    byStatus,
    places: entries.reduce((sum, entry) => sum + (entry.places ?? 0), 0),
    groups: [...groups.values()].sort(
      (a, b) => b.licensed - a.licensed || b.total - a.total || a.label.localeCompare(b.label, 'es')
    ),
  }
}

/** Una tarjeta muestra una sola foto: el resto no viaja. */
const asCard = (entry: ResidencialEntry): ResidencialEntry => ({
  ...entry,
  photos: entry.photos.slice(0, 1),
})

/** Una página de la lista. Sin documento (`null`) la forma es la misma, vacía y `unavailable`. */
export function residencialesList(
  document: ResidencialesDocument | null,
  zone: ResidencialZone | null,
  query: ResidencialesQuery
): ResidencialesResponse {
  const entries = (document?.entries ?? []).filter(entry => inZone(entry, zone))
  const found = entries.filter(entry => matches(entry, query)).sort(SORTERS[query.orden])
  const page = pageWithinResults(query.pagina, found.length, RESIDENCIALES_PER_PAGE)
  return {
    items: found
      .slice((page - 1) * RESIDENCIALES_PER_PAGE, page * RESIDENCIALES_PER_PAGE)
      .map(asCard),
    matched: found.length,
    page,
    perPage: RESIDENCIALES_PER_PAGE,
    facets: {
      departamento: facetOf(entries, query, 'departamento'),
      lugar: facetOf(entries, query, 'lugar'),
      estado: facetOf(entries, query, 'estado'),
      tiene: facetOf(entries, query, 'tiene'),
    },
    summary: summaryOf(entries, zone),
    editions: document?.editions ?? null,
    readAt: document?.readAt ?? null,
    unavailable: !document,
  }
}

// ---------------------------------------------------------------------------
// El mapa
// ---------------------------------------------------------------------------

export type LocatedResidencial = ResidencialEntry & { lat: number; lng: number }
export const residencialLocated = (entry: ResidencialEntry): entry is LocatedResidencial =>
  entry.lat !== null

/** Todos los de la búsqueda que tienen punto, enteros: son cientos, así elegir uno no pide nada más. */
export interface ResidencialesMapResponse {
  items: LocatedResidencial[]
  /** Los de la búsqueda, con punto o sin él. */
  total: number
}
export function residencialesMap(
  document: ResidencialesDocument,
  zone: ResidencialZone | null,
  query: ResidencialesQuery
): ResidencialesMapResponse {
  const found = document.entries
    .filter(entry => inZone(entry, zone) && matches(entry, query))
    .sort(SORTERS[query.orden])
  return {
    items: found.filter(residencialLocated).map(entry => asCard(entry) as LocatedResidencial),
    total: found.length,
  }
}
/** El departamento que se mira, si es uno solo: hasta dónde encuadra el mapa. */
export function residencialesDepartment(
  zone: ResidencialZone | null,
  query: ResidencialesQuery
): string | null {
  if (zone?.kind === 'departamento') return zone.covers[0]!
  return departmentLabels.get(query.departamento) ?? null
}

export interface NearbyResidencial {
  entry: LocatedResidencial
  km: number
}
/** Los más cercanos a un punto, sin los que Google da por cerrados. */
export function residencialesNear(
  entries: readonly ResidencialEntry[],
  from: { lat: number; lng: number },
  limit: number,
  exceptId = ''
): NearbyResidencial[] {
  return entries
    .filter(residencialLocated)
    .filter(entry => entry.id !== exceptId && !entry.google?.closed)
    .map(entry => ({ entry, km: distanceKm(from.lat, from.lng, entry.lat, entry.lng) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, limit)
}

// ---------------------------------------------------------------------------
// La página de un residencial
// ---------------------------------------------------------------------------

/** Un servicio que nombra su sitio web, con la frase que lo dice. */
export interface ResidencialServiceQuote {
  key: string
  quote: string
}
/** Para mostrarlos: una frase que nombra dos servicios sale una vez, con los dos. */
export function residencialServiceQuotes(
  services: readonly ResidencialServiceQuote[]
): { quote: string; labels: string[] }[] {
  const byQuote = new Map<string, string[]>()
  for (const { key, quote } of services) {
    const label = RESIDENCIAL_SERVICES[key]
    if (label) byQuote.set(quote, [...(byQuote.get(quote) ?? []), label])
  }
  return [...byQuote].map(([quote, labels]) => ({ quote, labels }))
}
export interface ResidencialFicha {
  entry: ResidencialEntry
  /** Lo leído de su sitio web; null si no tiene o no se pudo leer. */
  site: { readAt: string; services: ResidencialServiceQuote[] } | null
  /** Otras casas del directorio con el mismo sitio web: lo que dice el sitio es de la red. */
  sameSite: Pick<ResidencialEntry, 'id' | 'name' | 'slug' | 'address'>[]
  nearby: NearbyResidencial[]
  editions: ResidencialesEditions
  readAt: string
}

/** Lo que Google Maps contesta en vivo al tocar el botón de la página: nunca se guarda. */
export interface ResidencialReview {
  author: string
  authorUrl: string | null
  rating: number
  /** «Hace 8 meses», como lo escribe Google. */
  when: string
  text: string
}
export interface ResidencialGoogleLive {
  rating: number | null
  count: number
  url: string | null
  reviews: ResidencialReview[]
  /** Las que subió el propio negocio, como `data:`. */
  photos: string[]
}

const NEARBY_ON_PAGE = 6
export function residencialFicha(
  document: ResidencialesDocument,
  slug: string,
  site: ResidencialFicha['site']
): ResidencialFicha | null {
  const entry = document.entries.find(item => item.slug === slug)
  if (!entry) return null
  const host = entry.website && residencialHost(entry.website)
  return {
    entry,
    site,
    sameSite: host
      ? document.entries
          .filter(
            other =>
              other.id !== entry.id && other.website && residencialHost(other.website) === host
          )
          .map(({ id, name, slug: otherSlug, address }) => ({ id, name, slug: otherSlug, address }))
      : [],
    nearby: residencialLocated(entry)
      ? residencialesNear(document.entries, entry, NEARBY_ON_PAGE, entry.id).map(near => ({
          ...near,
          entry: asCard(near.entry) as LocatedResidencial,
        }))
      : [],
    editions: document.editions,
    readAt: document.readAt,
  }
}

/**
 * ¿La página de este residencial dice algo que un buscador no tenga ya en la planilla del ministerio?
 * Las 421 que sólo figuran en un registro de 2024 no, salvo que tengan sitio, fotos o servicios.
 */
export const residencialIndexable = (entry: ResidencialEntry): boolean =>
  !!entry.slug &&
  !!entry.address &&
  !entry.google?.closed &&
  !/^residencial sin nombre/i.test(entry.name) &&
  (entry.status !== 'registro' || !!entry.website || entry.services.length > 0)

/** «Residencial Dos Soles en Unión»: el nombre como lo escribe la lista y dónde queda. */
export function residencialTitle(entry: ResidencialEntry): string {
  const place = entry.area?.split(',')[0] ?? entry.locality ?? entry.department
  const name = /residen|hogar|geri[aá]tric|casa de salud/i.test(entry.name)
    ? entry.name
    : `Residencial ${entry.name}`
  const title = foldSearchText(name).includes(foldSearchText(place)) ? name : `${name} en ${place}`
  return pageTitle(title).length <= 60 || pageTitle(name).length > 60 ? title : name
}

export function residencialDescription(
  entry: ResidencialEntry,
  editions: ResidencialesEditions
): string {
  const status = {
    habilitado: `habilitado por el MSP en la lista de ${residencialMonth(editions.licensed)}`,
    'estuvo-habilitado': 'estuvo en la lista de habilitados del MSP y ya no figura',
    'certificado-social': 'con certificado social del MIDES',
    registro: 'en el registro del MSP',
  }[entry.status]
  const extras = [
    entry.phones.length ? 'teléfono' : '',
    entry.photos.length ? 'fotos' : '',
    entry.services.length ? 'servicios' : '',
    entry.google?.rating ? 'opiniones' : '',
    entry.lat === null ? '' : 'mapa',
  ].filter(Boolean)
  const list =
    extras.length > 1 ? `${extras.slice(0, -1).join(', ')} y ${extras.at(-1)}` : extras[0]
  const where = [entry.address, entry.area?.split(',')[0] ?? entry.locality ?? entry.department]
    .filter(Boolean)
    .join(', ')
  return [`${where}: ${status}.`, list ? `${list[0]!.toUpperCase()}${list.slice(1)}.` : '']
    .filter(Boolean)
    .join(' ')
}

/**
 * Los departamentos (o los lugares de uno) como enlaces: a la página de esa zona si la tiene, si no a
 * la lista filtrada. Una zona que junta dos barrios no representa a ninguno de los dos.
 */
export function residencialGroupRows(
  groups: readonly ResidencialesGroup[],
  zone: ResidencialZone | null,
  /** `zonePages`: las páginas de zona existen sólo en español. */
  { localePath, zonePages }: { localePath: (path: string) => string; zonePages: boolean }
): LinkRow[] {
  const kind = zone ? 'lugar' : 'departamento'
  return groups.map(group => {
    const own = RESIDENCIAL_ZONES.find(
      item =>
        zonePages &&
        item.kind === kind &&
        item.covers.length === 1 &&
        slugOf(item.covers[0]!) === group.value
    )
    const base = zone ? residencialZonePath(zone) : RESIDENCIALES_PATH
    const to = own ? residencialZonePath(own) : base
    return {
      to,
      href: own ? localePath(to) : `${localePath(base)}?${kind}=${group.value}#lista`,
      label: group.label,
      meta: `${group.licensed} habilitados de ${group.total}`,
    }
  })
}

/** El punto de un residencial en `LocationsMap`: el color y el ícono dicen si está habilitado. */
export const RESIDENCIAL_PINS = {
  licensed: { color: '#1a5fb4', icon: 'mdi-check-bold', label: 'Habilitado por el MSP' },
  listed: { color: '#5c6773', icon: 'mdi-file-document-outline', label: 'En otra lista oficial' },
} as const
export function residencialPin(entry: LocatedResidencial) {
  const { color, icon } = RESIDENCIAL_PINS[entry.status === 'habilitado' ? 'licensed' : 'listed']
  return {
    id: entry.id,
    origin: 'residenciales',
    name: `${entry.name}, ${residencialPlace(entry)}`,
    icon,
    color,
    iconLabel: residencialStatusLabel(entry),
    dept: entry.department,
    locality: entry.locality ?? '',
    address: entry.address ?? '',
    phone: '',
    hours: '',
    lat: entry.lat,
    lng: entry.lng,
    mapUrl: '',
    source: 'residenciales',
  }
}

/** Lo que nombra cada lista oficial de este residencial, de la más avanzada a la menos. */
export function residencialListings(
  entry: ResidencialEntry,
  editions: ResidencialesEditions
): { list: string; says: string }[] {
  const current = residencialMonth(editions.licensed)
  return [
    {
      list: `Habilitados del MSP, ${current}`,
      says:
        entry.status === 'habilitado'
          ? entry.places
            ? `Está, con ${entry.places} plazas`
            : 'Está'
          : entry.lastLicensed
            ? `No figura con este nombre y dirección. La última que lo nombró es la de ${residencialMonth(entry.lastLicensed)}`
            : 'No figura con este nombre y dirección',
    },
    ...(entry.socialCertificate
      ? [
          {
            list: `Certificados sociales del MIDES, ${residencialMonth(editions.social)}`,
            says: 'Está',
          },
        ]
      : []),
    ...(entry.registeredIn
      ? [
          {
            list: `Registro del MSP, ${residencialMonth(editions.registry)}`,
            says: `Tiene certificado de registro de ${entry.registeredIn}`,
          },
        ]
      : []),
  ]
}

/** El JSON-LD de la casa. Sin puntaje: es de Google, no nuestro. */
export const residencialBusinessNode = (entry: ResidencialEntry) => ({
  '@type': 'LocalBusiness',
  name: entry.name,
  address: {
    '@type': 'PostalAddress',
    ...(entry.address ? { streetAddress: entry.address } : {}),
    addressLocality: entry.area?.split(',')[0] ?? entry.locality ?? entry.department,
    addressRegion: entry.department,
    addressCountry: 'UY',
  },
  ...(entry.phones[0] ? { telephone: entry.phones[0] } : {}),
  ...(residencialLocated(entry)
    ? { geo: { '@type': 'GeoCoordinates', latitude: entry.lat, longitude: entry.lng } }
    : {}),
  ...(entry.website ? { url: entry.website } : {}),
  ...(entry.photos.length ? { image: entry.photos } : {}),
  ...(entry.instagram || entry.facebook
    ? { sameAs: [entry.instagram, entry.facebook].filter(Boolean) }
    : {}),
})
