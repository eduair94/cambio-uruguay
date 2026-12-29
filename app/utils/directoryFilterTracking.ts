// Qué filtros usa la gente en los directorios. Hasta acá cambiar un filtro no mandaba ningún
// evento, así que el sitio no podía saber si alguien filtra por garantía o por kilómetros.
//
// Viaja el NOMBRE del filtro y si se puso o se sacó. El VALOR sólo cuando el directorio lo declara
// en una lista cerrada (`TrackedValues`: opciones de un menú de la página, como «todo el año» o
// «6 %»), y sólo si es una de ellas: un valor libre puede ser una dirección, un precio o texto que
// escribió el visitante, y GA4 no es lugar para eso. El orden va en su propio evento
// (`trackSortChange`), con la misma regla.

export type FilterDirectory =
  | 'alquileres'
  | 'ventas'
  | 'terrenos'
  | 'autos'
  | 'motos'
  | 'computadoras'
  | 'cortacesped'
  | 'celulares'
  | 'repuestos'
  | 'solar'
  | 'componentes'
  | 'apps'
  | 'juegos'
  | 'residenciales'
  | 'negocios'
  | 'contenedores'
  | 'depositos'
  | 'tecnologia'
  | 'cerrados'

/**
 * Lo que no es un filtro: paginación, orden y vista. Además el punto de referencia de alquileres
 * (`refLat`/`refLng`/`refLabel`): sirve para ordenar por distancia, no filtra, y el cliente lo
 * recupera de la sesión después de hidratar, sin que nadie toque nada.
 */
export const IGNORED_FILTER_KEYS = [
  'page',
  'perPage',
  'orden',
  'sort',
  'view',
  'vista',
  'refLat',
  'refLng',
  'refLabel',
] as const

export type FilterChange = { filter: string; action: 'set' | 'clear' }

/** Por filtro, los valores que pueden viajar en el evento. Lo que no está acá viaja sin valor. */
export type TrackedValues = Readonly<Record<string, readonly string[]>>

/** GA4 corta un parámetro en 100 caracteres: una lista más larga no viaja, en vez de viajar rota. */
const GA4_PARAM_MAX = 100

/**
 * El valor tal como viaja, si cada parte es una opción declarada. Una lista (varios tipos, varias
 * garantías) llega separada por coma o como arreglo, y viaja separada por coma.
 */
export function trackedValue(
  allowed: readonly string[] | undefined,
  value: unknown
): string | undefined {
  if (!allowed) return undefined
  const parts = Array.isArray(value)
    ? value.map(String)
    : typeof value === 'string' || typeof value === 'number'
      ? String(value).split(',')
      : []
  if (!parts.length || !parts.every(part => allowed.includes(part))) return undefined
  const joined = parts.join(',')
  return joined.length > GA4_PARAM_MAX ? undefined : joined
}

type Track = (event: string, params?: Record<string, unknown>) => void

function isEmpty(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    value === '' ||
    (Array.isArray(value) && value.length === 0)
  )
}

/** JSON con las claves ordenadas, para que dos objetos iguales comparen iguales. */
function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    const entries = Object.keys(record)
      .sort()
      .map(key => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    return `{${entries.join(',')}}`
  }
  return JSON.stringify(value) ?? 'undefined'
}

/** Los filtros que cambiaron entre dos estados, por nombre y ordenados. Un valor vacío es ausencia. */
export function filterChanges(
  prev: Record<string, unknown>,
  next: Record<string, unknown>,
  ignore: readonly string[] = IGNORED_FILTER_KEYS
): FilterChange[] {
  const keys = new Set([...Object.keys(prev ?? {}), ...Object.keys(next ?? {})])
  const changes: FilterChange[] = []
  for (const filter of keys) {
    if (ignore.includes(filter)) continue
    const before = prev?.[filter]
    const after = next?.[filter]
    const had = !isEmpty(before)
    const has = !isEmpty(after)
    if (!had && !has) continue
    if (had && !has) changes.push({ filter, action: 'clear' })
    else if (!had || stableStringify(before) !== stableStringify(after))
      changes.push({ filter, action: 'set' })
  }
  return changes.sort((a, b) => (a.filter < b.filter ? -1 : a.filter > b.filter ? 1 : 0))
}

/**
 * Un campo de texto (el año en motos, el precio) llama al filtro en cada tecla: escribir "2026" eran
 * cuatro eventos. El mismo filtro puesto otra vez dentro de esta ventana cuenta una sola vez.
 */
export const FILTER_REPEAT_WINDOW_MS = 2000
const lastSet = new Map<string, number>()

/**
 * Un evento `directory_filter` por filtro cambiado, con el nombre. Con `values`, un filtro puesto en
 * uno de sus valores declarados lleva además `filter_value` (no `value`: GA4 lo reserva para montos).
 */
export function trackFilterChanges(
  track: Track,
  directory: FilterDirectory,
  prev: Record<string, unknown>,
  next: Record<string, unknown>,
  { values, now = Date.now }: { values?: TrackedValues; now?: () => number } = {}
): void {
  for (const { filter, action } of filterChanges(prev, next)) {
    const key = `${directory}|${filter}`
    const at = now()
    if (action === 'set') {
      const last = lastSet.get(key)
      lastSet.set(key, at)
      if (last !== undefined && at - last < FILTER_REPEAT_WINDOW_MS) continue
    } else {
      lastSet.delete(key)
    }
    const known = action === 'set' ? trackedValue(values?.[filter], next?.[filter]) : undefined
    track('directory_filter', {
      directory,
      filter,
      action,
      ...(known === undefined ? {} : { filter_value: known }),
    })
  }
}

/**
 * Un evento `directory_sort` cuando cambia el orden, con el orden nuevo si es uno de `allowed` (los
 * del menú «Ordenar»). Un orden que no es de la lista no viaja: no se puede contar sin su nombre.
 */
export function trackSortChange(
  track: Track,
  directory: FilterDirectory,
  prev: string,
  next: string,
  allowed: readonly string[]
): void {
  if (prev === next || !allowed.includes(next)) return
  track('directory_sort', { directory, sort: next })
}
