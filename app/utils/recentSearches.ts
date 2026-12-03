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

export const RECENT_SEARCH_LIMIT = 6
export const RECENT_SEARCH_MAX_AGE_MS = 60 * 24 * 60 * 60 * 1000
export const RECENT_SEARCH_STORAGE_PREFIX = 'cu_recent_searches_v1:'
const MAX_LABEL = 160
const MAX_PARAMS = 30

/** La misma búsqueda da la misma clave, sin importar el orden de los parámetros. */
export function recentSearchKey(params: Record<string, string>): string {
  return JSON.stringify(
    Object.keys(params)
      .filter(key => key !== 'page')
      .sort()
      .map(key => [key, params[key]])
  )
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
  const seen = new Set<string>()
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const entry = item as Record<string, unknown>
    const params = cleanParams(entry.params)
    const at = Number(entry.at)
    const label = typeof entry.label === 'string' ? entry.label.trim().slice(0, MAX_LABEL) : ''
    if (!params || !label || !Number.isFinite(at) || now - at > RECENT_SEARCH_MAX_AGE_MS) continue
    const key = recentSearchKey(params)
    if (seen.has(key)) continue
    seen.add(key)
    const total = Number(entry.total)
    out.push({ params, label, total: Number.isInteger(total) && total >= 0 ? total : null, at })
    if (out.length >= RECENT_SEARCH_LIMIT) break
  }
  return out
}

/** La búsqueda de ahora pasa adelante; si ya estaba, se actualiza y no se repite. */
export function rememberRecentSearch(
  list: readonly RecentSearch[],
  entry: RecentSearch,
  now: number
): RecentSearch[] {
  const params = cleanParams(entry.params)
  const label = entry.label.trim().slice(0, MAX_LABEL)
  if (!params || !label) return [...list]
  const key = recentSearchKey(params)
  return [
    { ...entry, params, label },
    ...list.filter(
      item => recentSearchKey(item.params) !== key && now - item.at <= RECENT_SEARCH_MAX_AGE_MS
    ),
  ].slice(0, RECENT_SEARCH_LIMIT)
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
