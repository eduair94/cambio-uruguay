// /residenciales-para-adultos-mayores-uruguay: los residenciales y hogares para personas mayores que
// nombran las listas del MSP y del MIDES, unidas cada semana por el job `currency-residenciales` (espejo
// de classes/residenciales/types.ts). Son unas 760 fichas, así que la API filtra y corta la página.
//
// Puro y sin Vue: lo usan la API, las páginas y vitest. Los textos fijos, en residencialesContent.ts.
import { foldSearchText } from './bankosSearch'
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
}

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
  })}`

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
  orden: string
  pagina: number
}
export type ResidencialesFilterKey = 'departamento' | 'lugar' | 'estado'
export const RESIDENCIALES_FILTERS: readonly { key: ResidencialesFilterKey; label: string }[] = [
  { key: 'departamento', label: 'Departamento' },
  { key: 'lugar', label: 'Barrio o localidad' },
  { key: 'estado', label: 'Estado' },
]
export const RESIDENCIALES_SORTS = [
  { value: 'estado', title: 'Habilitados primero', short: 'Habilitados' },
  { value: 'plazas', title: 'Con más plazas', short: 'Más plazas' },
  { value: 'nombre', title: 'De la A a la Z', short: 'A a Z' },
] as const

const DEPARTMENT_SLUGS = EMPRENDIMIENTO_DEPARTAMENTOS.map(department => department.slug)
const STATUS_IDS = RESIDENCIAL_STATUSES.map(status => status.id)

/** Los filtros que tienen sentido en cada lista: en la de Pocitos no se elige departamento. */
export const residencialesFilterKeys = (zone: ResidencialZone | null): ResidencialesFilterKey[] =>
  RESIDENCIALES_FILTERS.map(filter => filter.key).filter(
    key => !zone || key === 'estado' || (key === 'lugar' && zone.kind === 'departamento')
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
    orden: RESIDENCIALES_SORTS.find(sort => sort.value === raw.orden)?.value ?? 'estado',
    pagina: directoryPage(raw.pagina),
  }
}

/** Lo que va en la URL: sin lo vacío ni lo que ya es el valor por defecto. */
export function residencialesQueryParams(query: ResidencialesQuery): Record<string, string> {
  const params: Record<string, string> = {}
  if (query.q) params.q = query.q
  for (const { key } of RESIDENCIALES_FILTERS) if (query[key]) params[key] = query[key]
  if (query.orden !== 'estado') params.orden = query.orden
  if (query.pagina > 1) params.pagina = String(query.pagina)
  return params
}

/** La misma búsqueda sin esos filtros, desde la primera página. */
export function residencialesQueryWithout(
  query: ResidencialesQuery,
  keys: readonly (keyof ResidencialesQuery)[]
): ResidencialesQuery {
  const next = { ...query, pagina: 1 }
  for (const key of keys) if (key !== 'pagina') next[key] = ''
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
  keys: (keyof ResidencialesQuery)[]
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
    const label = multiFilterLabel(
      query[key],
      value => facets[key].find(option => option.value === value)?.label ?? value
    )
    chips.push({ key, label, keys: [key] })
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
/** El valor de una ficha en cada filtro, con su nombre. */
function valueOf(
  entry: ResidencialEntry,
  key: ResidencialesFilterKey
): { value: string; label: string } | null {
  if (key === 'estado') {
    return {
      value: entry.status,
      label: RESIDENCIAL_STATUSES.find(status => status.id === entry.status)!.label,
    }
  }
  const text = key === 'departamento' ? entry.department : localPlace(entry)
  return text ? { value: slugOf(text), label: placeLabel(text) } : null
}

const byName = (a: ResidencialEntry, b: ResidencialEntry) => a.name.localeCompare(b.name, 'es')
const statusRank = (entry: ResidencialEntry) => STATUS_IDS.indexOf(entry.status)
const SORTERS: Record<string, (a: ResidencialEntry, b: ResidencialEntry) => number> = {
  estado: (a, b) => statusRank(a) - statusRank(b) || byName(a, b),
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
    if (!multiFilterList(query[key]).includes(valueOf(entry, key)?.value ?? '')) return false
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
      entries.map(entry => valueOf(entry, key)).find(item => item?.value === value)?.label
    if (label) options.set(value, { value, label, count: 0 })
  }
  for (const entry of entries) {
    const item = valueOf(entry, key)
    if (!item || !matches(entry, query, key)) continue
    const option = options.get(item.value) ?? { ...item, count: 0 }
    option.count++
    options.set(item.value, option)
  }
  const order: readonly string[] = STATUS_IDS
  return [...options.values()].sort((a, b) =>
    key === 'estado'
      ? order.indexOf(a.value) - order.indexOf(b.value)
      : a.label.localeCompare(b.label, 'es')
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
    const item = valueOf(entry, zone ? 'lugar' : 'departamento')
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
    items: found.slice((page - 1) * RESIDENCIALES_PER_PAGE, page * RESIDENCIALES_PER_PAGE),
    matched: found.length,
    page,
    perPage: RESIDENCIALES_PER_PAGE,
    facets: {
      departamento: facetOf(entries, query, 'departamento'),
      lugar: facetOf(entries, query, 'lugar'),
      estado: facetOf(entries, query, 'estado'),
    },
    summary: summaryOf(entries, zone),
    editions: document?.editions ?? null,
    readAt: document?.readAt ?? null,
    unavailable: !document,
  }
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
