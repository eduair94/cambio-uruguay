/**
 * Avisos marcados en este navegador: los que alguien ocultó al repasar una lista y, en autos, los
 * que guardó para ver después o comparar (alquileres tiene su propia lista, `utils/rentalSaved.ts`).
 *
 * Nació con el modo repaso de la vista rápida (docs/app/MODO_REPASO.md, 5/12/2026). Vive en
 * `localStorage`; los guardados, con cuenta, también en ella (docs/app/LISTAS_EN_LA_CUENTA.md).
 * Marcar un aviso no le avisa a nadie. Cada marca lleva lo justo para mostrarla en una lista sin volver a pedir el aviso
 * (título, precio, foto, una línea de datos), nunca nada de quien la hizo.
 */

export interface ListingMark {
  key: string
  /** Cuándo se marcó (ms). */
  at: number
  title: string
  /** El precio ya escrito, como se vio al marcarlo: «US$ 11.990». */
  price: string
  picture: string | null
  /** Una línea de datos: «2019 · 87.700 km». */
  meta: string
  /** El aviso original, en un catálogo sin ficha propia (cortadoras): adonde lleva la fila. */
  href?: string | null
}

export interface ListingMarkLimits {
  /** Cuántas marcas se guardan; pasado el tope se olvidan las más viejas. */
  limit: number
  /** Una marca más vieja que esto se olvida sola (ms); null = nunca. */
  maxAgeMs: number | null
}

export const LISTING_HIDDEN_PREFIX = 'cu_hidden_v1:'
export const LISTING_SAVED_PREFIX = 'cu_saved_v1:'
/** Ocultar es para limpiar ESTA búsqueda: a los dos meses el aviso, si sigue, puede volver. */
export const LISTING_HIDDEN_LIMITS: ListingMarkLimits = {
  limit: 500,
  maxAgeMs: 60 * 24 * 60 * 60 * 1000,
}
export const LISTING_SAVED_LIMITS: ListingMarkLimits = { limit: 60, maxAgeMs: null }

const MAX_TEXT = 240
const MAX_STORED_LENGTH = 400_000

const text = (value: unknown, max = MAX_TEXT) =>
  typeof value === 'string' ? value.trim().slice(0, max) : ''

/** Sólo https: lo guardado se dibuja tal cual en un `<img>` o un enlace. */
function httpsUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2000) return null
  try {
    return new URL(value).protocol === 'https:' ? value : null
  } catch {
    return null
  }
}

function normalize(value: unknown): ListingMark | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Record<string, unknown>
  const key = text(raw.key, 200)
  const at = typeof raw.at === 'number' && Number.isFinite(raw.at) ? raw.at : 0
  if (!key || at <= 0) return null
  return {
    key,
    at,
    title: text(raw.title),
    price: text(raw.price, 60),
    picture: httpsUrl(raw.picture),
    meta: text(raw.meta, 120),
    ...(raw.href ? { href: httpsUrl(raw.href) } : {}),
  }
}

/** Una lista sana: sin repetidas, la más nueva primero, sin vencidas y dentro del tope. */
export function tidyListingMarks(
  list: readonly unknown[],
  now: number,
  limits: ListingMarkLimits
): ListingMark[] {
  const seen = new Set<string>()
  return list
    .map(normalize)
    .filter((mark): mark is ListingMark => {
      if (!mark || seen.has(mark.key)) return false
      if (limits.maxAgeMs !== null && now - mark.at > limits.maxAgeMs) return false
      seen.add(mark.key)
      return true
    })
    .sort((a, b) => b.at - a.at)
    .slice(0, limits.limit)
}

export function parseListingMarks(
  raw: string | null | undefined,
  now: number,
  limits: ListingMarkLimits
): ListingMark[] {
  if (typeof raw !== 'string' || !raw || raw.length > MAX_STORED_LENGTH) return []
  try {
    const value = JSON.parse(raw)
    return Array.isArray(value) ? tidyListingMarks(value, now, limits) : []
  } catch {
    return []
  }
}

export function addListingMark(
  list: readonly ListingMark[],
  mark: ListingMark,
  now: number,
  limits: ListingMarkLimits
): ListingMark[] {
  return tidyListingMarks([mark, ...list.filter(item => item.key !== mark.key)], now, limits)
}

/**
 * El total de «Aviso 3 de N» en el repaso: el del servidor menos los ocultos que ya se cargaron.
 * Los ocultos de más adelante no se conocen hasta cargarlos, así que nunca baja de lo que se ve.
 */
export function reviewTotal(
  serverTotal: number | null | undefined,
  loaded: number,
  visible: number
): number | null {
  if (typeof serverTotal !== 'number') return null
  return Math.max(visible, serverTotal - (loaded - visible))
}

export function removeListingMark(list: readonly ListingMark[], key: string): ListingMark[] {
  return list.filter(item => item.key !== key)
}
