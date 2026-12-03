/**
 * Las últimas búsquedas de un directorio, para volver a una sin rearmar los filtros.
 *
 * Nació de una persona mayor navegando autos usados en el celular (2026-12-02): cada vez que
 * salía del directorio tenía que volver a poner combustible, precio y año. Se guardan solas al
 * buscar, en este navegador (`localStorage`), sin cuenta y sin servidor; las búsquedas que alguien
 * guarda a propósito siguen siendo otra cosa (alquileres, `utils/rentalSaved.ts`).
 *
 * Lo que se guarda son los parámetros de la URL ya normalizados por el directorio, nunca la
 * ubicación de la persona (alquileres saca el punto de referencia antes de llamar).
 */

export interface RecentSearch {
  /** Los filtros como van en la URL, sin `page`. */
  params: Record<string, string>
  /** Los chips de esa búsqueda, unidos: «Eléctrico o Híbrido · Hasta US$ 30.000». */
  label: string
  /** Cuántos resultados había la última vez; null si no se supo. */
  total: number | null
  /** Cuándo se hizo por última vez (ms). */
  at: number
}

export const RECENT_SEARCH_LIMIT = 5
export const RECENT_SEARCH_MAX_AGE_MS = 60 * 24 * 60 * 60 * 1000
export const RECENT_SEARCH_STORAGE_PREFIX = 'cu_recent_searches_v1:'
/** Dos búsquedas separadas por menos que esto pueden ser pasos de la misma. */
export const RECENT_SEARCH_STEP_MS = 30 * 60 * 1000
const MAX_LABEL = 240
const MAX_PARAMS = 30
/** Cómo se ven los resultados, no qué se busca: ordenar distinto no es otra búsqueda. */
const VIEW_PARAMS = new Set(['page', 'perPage', 'sort', 'view'])
/** Alquileres escribe un solo valor en singular y varios en plural: son el mismo filtro. */
const PLURAL_PARAM: Record<string, string> = { type: 'types', neighborhood: 'neighborhoods' }
/** Los topes numéricos (priceMax, anioDesde, precioMaxUsd…): moverlos es ajustar la búsqueda. */
const BOUND_PARAM = /(?:Min|Max|Desde|Hasta)(?:Usd)?$/

/** Los filtros de una búsqueda, sin la página ni el orden. */
function searchFilters(params: Record<string, string>): Map<string, string> {
  return new Map(
    Object.entries(params)
      .filter(([key]) => !VIEW_PARAMS.has(key))
      .map(([key, value]): [string, string] => [PLURAL_PARAM[key] ?? key, value])
  )
}

/** Los mismos filtros dan la misma clave, sin importar el orden de los parámetros ni el listado. */
export function recentSearchKey(params: Record<string, string>): string {
  return JSON.stringify([...searchFilters(params)].sort(([a], [b]) => (a < b ? -1 : 1)))
}

/**
 * ¿`next` es `previous` con algo más? Más filtros, más opciones en uno, una palabra que se siguió
 * escribiendo o un tope numérico movido.
 */
function isRefinement(previous: RecentSearch, next: RecentSearch): boolean {
  const after = searchFilters(next.params)
  return [...searchFilters(previous.params)].every(([key, before]) => {
    const value = after.get(key)
    if (value === undefined) return false
    if (value === before || BOUND_PARAM.test(key)) return true
    if (key === 'q') return value.toLowerCase().startsWith(before.toLowerCase())
    const options = new Set(value.split(','))
    return before.split(',').every(option => options.has(option))
  })
}

/** ¿`item` es sólo un paso hacia `newer`, la que se guardó después? `older` es la anterior a `item`. */
function isIntermediateStep(item: RecentSearch, newer?: RecentSearch, older?: RecentSearch) {
  const close = (a: RecentSearch, b: RecentSearch) => a.at - b.at <= RECENT_SEARCH_STEP_MS
  if (!newer || !close(newer, item)) return false
  if (isRefinement(item, newer)) return true
  // Sacar filtros: `newer` es más amplia. Se va la que no tenía resultados y el escalón del medio.
  if (!isRefinement(newer, item)) return false
  return (
    item.total === 0 ||
    Boolean(older && older.total !== 0 && close(item, older) && isRefinement(item, older))
  )
}

/**
 * La lista como se muestra: de la más nueva a la más vieja, sin repetidas y sin los pasos
 * intermedios de armar una búsqueda. Elegir tipo, después precio y después barrio son tres
 * respuestas del directorio y UNA búsqueda; hasta el 2026-12-03 cada paso quedaba como una fila
 * propia, y con la etiqueta cortada se veían iguales.
 */
function compactRecentSearches(list: readonly RecentSearch[], now: number): RecentSearch[] {
  const keys = new Set<string>()
  const labels = new Set<string>()
  const unique = list.filter(item => {
    const key = recentSearchKey(item.params)
    // Dos filas con el mismo texto son la misma para quien las lee.
    if (now - item.at > RECENT_SEARCH_MAX_AGE_MS || keys.has(key) || labels.has(item.label))
      return false
    keys.add(key)
    labels.add(item.label)
    return true
  })
  const out: RecentSearch[] = []
  unique.forEach((item, index) => {
    if (!isIntermediateStep(item, out.at(-1), unique[index + 1])) out.push(item)
  })
  return out.slice(0, RECENT_SEARCH_LIMIT)
}

function cleanParams(value: unknown): Record<string, string> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const out: Record<string, string> = {}
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (key === 'page' || typeof raw !== 'string' || !raw || raw.length > 200) continue
    out[key] = raw
  }
  const keys = Object.keys(out)
  return keys.length && keys.length <= MAX_PARAMS ? out : null
}

/** Lo leído de `localStorage` puede ser de otra versión o estar roto: sólo pasa lo válido. */
export function parseRecentSearches(raw: string | null, now: number): RecentSearch[] {
  if (!raw) return []
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return []
  }
  if (!Array.isArray(value)) return []
  const out: RecentSearch[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const entry = item as Record<string, unknown>
    const params = cleanParams(entry.params)
    const at = Number(entry.at)
    const label = typeof entry.label === 'string' ? entry.label.trim().slice(0, MAX_LABEL) : ''
    if (!params || !label || !Number.isFinite(at)) continue
    const total = Number(entry.total)
    out.push({ params, label, total: Number.isInteger(total) && total >= 0 ? total : null, at })
  }
  return compactRecentSearches(out, now)
}

/** La búsqueda de ahora pasa adelante; si ya estaba, o si continúa la anterior, la reemplaza. */
export function rememberRecentSearch(
  list: readonly RecentSearch[],
  entry: RecentSearch,
  now: number
): RecentSearch[] {
  const params = cleanParams(entry.params)
  const label = entry.label.trim().slice(0, MAX_LABEL)
  if (!params || !label) return [...list]
  return compactRecentSearches([{ ...entry, params, label }, ...list], now)
}

export function forgetRecentSearch(
  list: readonly RecentSearch[],
  params: Record<string, string>
): RecentSearch[] {
  const key = recentSearchKey(params)
  return list.filter(item => recentSearchKey(item.params) !== key)
}

const WEEKDAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']

/** «Hace 20 min», «Hoy», «Ayer», «Lun», «12/11»: lo justo para reconocer cuál era. */
export function recentSearchWhen(at: number, now: number): string {
  const minutes = Math.max(0, Math.floor((now - at) / 60_000))
  if (minutes < 1) return 'Recién'
  if (minutes < 60) return `Hace ${minutes} min`
  const then = new Date(at)
  const today = new Date(now)
  const days = Math.round(
    (Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) -
      Date.UTC(then.getFullYear(), then.getMonth(), then.getDate())) /
      86_400_000
  )
  if (days <= 0) return 'Hoy'
  if (days === 1) return 'Ayer'
  if (days < 7) {
    const day = WEEKDAYS[then.getDay()]!
    return day.charAt(0).toUpperCase() + day.slice(1)
  }
  return `${then.getDate()}/${then.getMonth() + 1}`
}
