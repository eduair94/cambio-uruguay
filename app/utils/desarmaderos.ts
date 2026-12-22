// /desarmaderos-de-autos-uruguay: los desarmaderos y casas de autopartes con ficha en Google Maps.
// Los relee cada quince días el job `currency-desarmaderos` (espejo de classes/desarmaderos/types.ts).
// Puro y sin Vue: los filtros, el orden y los textos que dibuja la página.
import { foldSearchText } from './bankosSearch'
import { EMPRENDIMIENTO_DEPARTAMENTOS } from './emprendimientos'
import { multiFilterLabel, multiFilterList, multiFilterOf } from './multiFilter'

export const DESARMADEROS_PATH = '/desarmaderos-de-autos-uruguay'

export const DESARMADERO_KINDS = [
  { id: 'desarmadero', label: 'Desarmadero' },
  { id: 'autopartes', label: 'Autopartes' },
] as const
export type DesarmaderoKind = (typeof DESARMADERO_KINDS)[number]['id']

export interface DesarmaderoEntry {
  placeId: string
  name: string
  kind: DesarmaderoKind
  department: string
  locality: string | null
  /** Barrio de Montevideo, por la coordenada del local. */
  barrio: string | null
  address: string | null
  rating: { value: number; count: number } | null
  firstSeen: string
  lastSeen: string
}
export interface DesarmaderosPayload {
  /** Día de la última lectura de Google Maps. */
  readAt: string
  entries: DesarmaderoEntry[]
}

export interface DesarmaderosState {
  q: string
  /** Varios valores van separados por coma (utils/multiFilter.ts). */
  departamento: string
  tipo: string
  orden: 'resenas' | 'nombre'
}
export const DESARMADEROS_DEFAULT_STATE: Readonly<DesarmaderosState> = Object.freeze({
  q: '',
  departamento: '',
  tipo: '',
  orden: 'resenas',
})

const DEPARTMENT_SLUGS = EMPRENDIMIENTO_DEPARTAMENTOS.map(department => department.slug)
const KIND_IDS = DESARMADERO_KINDS.map(kind => kind.id)

export function desarmaderosStateFromQuery(query: Record<string, unknown>): DesarmaderosState {
  const q = Array.isArray(query.q) ? query.q[0] : query.q
  return {
    q: typeof q === 'string' ? q.slice(0, 80) : '',
    departamento: multiFilterOf(query.departamento, DEPARTMENT_SLUGS),
    tipo: multiFilterOf(query.tipo, KIND_IDS),
    orden: query.orden === 'nombre' ? 'nombre' : 'resenas',
  }
}
export function desarmaderosQueryFromState(state: DesarmaderosState): Record<string, string> {
  const query: Record<string, string> = {}
  if (state.q.trim()) query.q = state.q.trim()
  if (state.departamento) query.departamento = state.departamento
  if (state.tipo) query.tipo = state.tipo
  if (state.orden !== 'resenas') query.orden = state.orden
  return query
}

const departmentLabel = (slug: string): string =>
  EMPRENDIMIENTO_DEPARTAMENTOS.find(department => department.slug === slug)?.label ?? slug
export const desarmaderosDepartmentsLabel = (value: string): string =>
  multiFilterLabel(value, departmentLabel)
export const desarmaderoKindLabel = (kind: DesarmaderoKind): string =>
  DESARMADERO_KINDS.find(item => item.id === kind)?.label ?? 'Autopartes'

const searchText = (entry: DesarmaderoEntry): string =>
  foldSearchText(
    [entry.name, entry.department, entry.locality, entry.barrio, entry.address]
      .filter(Boolean)
      .join(' ')
  )

/**
 * Todos los filtros se cumplen a la vez; dentro de uno alcanza con una opción. El orden por defecto es
 * por CANTIDAD de reseñas, no por puntaje: un 5 con una sola reseña no dice más que un 4 con cien.
 */
export function desarmaderosResults(
  entries: readonly DesarmaderoEntry[],
  state: DesarmaderosState
): DesarmaderoEntry[] {
  const words = foldSearchText(state.q).split(' ').filter(Boolean)
  const departments = multiFilterList(state.departamento).map(departmentLabel)
  const kinds = multiFilterList(state.tipo)
  const byName = (a: DesarmaderoEntry, b: DesarmaderoEntry) => a.name.localeCompare(b.name, 'es')
  return entries
    .filter(entry => {
      if (departments.length && !departments.includes(entry.department)) return false
      if (kinds.length && !kinds.includes(entry.kind)) return false
      if (!words.length) return true
      const text = searchText(entry)
      return words.every(word => text.includes(word))
    })
    .sort((a, b) =>
      state.orden === 'nombre'
        ? byName(a, b)
        : (b.rating?.count ?? 0) - (a.rating?.count ?? 0) || byName(a, b)
    )
}

/** Cuántos negocios tiene cada opción, sobre el directorio entero. */
export function desarmaderosFacets(entries: readonly DesarmaderoEntry[]) {
  const option = (value: string, label: string, count: number) => ({
    value,
    label,
    title: `${label} (${count})`,
  })
  return {
    departamento: EMPRENDIMIENTO_DEPARTAMENTOS.map(({ slug, label }) =>
      option(slug, label, entries.filter(entry => entry.department === label).length)
    ),
    tipo: DESARMADERO_KINDS.map(({ id, label }) =>
      option(id, label, entries.filter(entry => entry.kind === id).length)
    ),
  }
}

/** «Peñarol, Montevideo», «Barros Blancos, Canelones», «Maldonado». */
export function desarmaderoPlace(entry: DesarmaderoEntry): string {
  // «Peñarol, Lavalleja» es UN barrio del INE: con la coma parecería el departamento de Lavalleja.
  const place = entry.barrio?.replace(/, /g, ' / ') ?? entry.locality
  return place && foldSearchText(place) !== foldSearchText(entry.department)
    ? `${place}, ${entry.department}`
    : entry.department
}

/** La ficha en Google Maps por place id, con la forma de enlace que documenta Google. */
export const desarmaderoMapsUrl = (entry: Pick<DesarmaderoEntry, 'placeId' | 'name'>): string =>
  `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: entry.name, query_place_id: entry.placeId })}`

const DAY = new Intl.DateTimeFormat('es-UY', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
export const desarmaderosDay = (iso: string): string => DAY.format(new Date(`${iso}T12:00:00Z`))

/** Los que además publican su catálogo y leemos en /repuestos-de-autos-uruguay, por su nombre en Google. */
export const desarmaderoCatalogPath = (entry: Pick<DesarmaderoEntry, 'name'>): string | null =>
  foldSearchText(entry.name) === 'autopartes gil'
    ? '/repuestos-de-autos-uruguay?vendedor=gil'
    : null
