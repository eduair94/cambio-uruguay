/**
 * La lista de resultados que se dejó atrás al abrir una ficha, para recorrerla desde la ficha con
 * «Anterior» y «Siguiente» como en la vista rápida (pedido del dueño 12/12/2026: «que sea
 * sumamente amigable y accesible para personas mayores»).
 *
 * La escribe el modo repaso del directorio (composables/useListingReview.ts) cada vez que cambia lo
 * que se ve, sin los avisos ocultos y en el orden de la pantalla; la lee la ficha
 * (composables/useListingNeighbors.ts). Vive en `sessionStorage`: es de esta pestaña y de esta
 * visita, como el «atrás» del navegador.
 */
import type { ListingMark } from '~/utils/listingMarks'

export type ListingSequenceItem = Omit<ListingMark, 'at'>

export interface ListingSequence {
  /** La búsqueda, sin `#`: adonde lleva «Volver a los resultados». */
  path: string
  /** Cuántos avisos hay antes del primero de `items` (las páginas anteriores). */
  offset: number
  /** El total del servidor, para «Auto 3 de 120»; null si no se sabe. */
  total: number | null
  items: ListingSequenceItem[]
  /** Cuándo se escribió, en ms. */
  at: number
}

export interface ListingNeighbors {
  /** La posición en la búsqueda entera, desde 1. */
  position: number
  total: number | null
  prev: ListingSequenceItem | null
  next: ListingSequenceItem | null
  back: string
  /** Es el último cargado y la búsqueda tiene más: «Ver más resultados» en vez de «Siguiente». */
  more: boolean
}

export const LISTING_SEQUENCE_PREFIX = 'cu_sequence_v1:'
/** Dos horas: más tarde la búsqueda ya no es «la que estaba mirando». */
export const LISTING_SEQUENCE_MAX_AGE_MS = 2 * 60 * 60 * 1000
/** Una lista que se cargó bajando muchas páginas: alcanza con las primeras 300. */
export const LISTING_SEQUENCE_MAX_ITEMS = 300

export function buildListingSequence(input: {
  path: string
  offset: number
  total: number | null | undefined
  items: readonly ListingSequenceItem[]
  now: number
}): ListingSequence {
  return {
    path: input.path.split('#')[0] ?? input.path,
    offset: Math.max(0, Math.round(input.offset) || 0),
    total: typeof input.total === 'number' && Number.isFinite(input.total) ? input.total : null,
    items: input.items.slice(0, LISTING_SEQUENCE_MAX_ITEMS),
    at: input.now,
  }
}

function readItem(value: unknown): ListingSequenceItem | null {
  if (!value || typeof value !== 'object') return null
  const entry = value as Record<string, unknown>
  if (typeof entry.key !== 'string' || !entry.key) return null
  if (typeof entry.title !== 'string' || !entry.title) return null
  return {
    key: entry.key,
    title: entry.title,
    price: typeof entry.price === 'string' ? entry.price : '',
    picture: typeof entry.picture === 'string' ? entry.picture : null,
    meta: typeof entry.meta === 'string' ? entry.meta : '',
    ...(typeof entry.href === 'string' ? { href: entry.href } : {}),
  }
}

export function parseListingSequence(raw: string | null): ListingSequence | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as Partial<Record<keyof ListingSequence, unknown>>
    if (
      typeof value.path !== 'string' ||
      !Array.isArray(value.items) ||
      typeof value.at !== 'number' ||
      !Number.isFinite(value.at)
    )
      return null
    return {
      path: value.path,
      offset: typeof value.offset === 'number' && Number.isFinite(value.offset) ? value.offset : 0,
      total: typeof value.total === 'number' && Number.isFinite(value.total) ? value.total : null,
      items: value.items.map(readItem).filter((entry): entry is ListingSequenceItem => !!entry),
      at: value.at,
    }
  } catch {
    return null
  }
}

/** Dónde está este aviso en la lista que se dejó, o null si no viene de ella. */
export function listingNeighbors(
  sequence: ListingSequence | null,
  key: string,
  now: number
): ListingNeighbors | null {
  if (!sequence) return null
  const age = now - sequence.at
  if (age < 0 || age > LISTING_SEQUENCE_MAX_AGE_MS) return null
  const index = sequence.items.findIndex(entry => entry.key === key)
  if (index < 0) return null
  const position = sequence.offset + index + 1
  const next = sequence.items[index + 1] ?? null
  return {
    position,
    total: sequence.total,
    prev: sequence.items[index - 1] ?? null,
    next,
    back: sequence.path,
    more: !next && sequence.total !== null && sequence.total > position,
  }
}

/**
 * Qué hace una flecha del teclado en la ficha: la izquierda va al anterior y la derecha al
 * siguiente, como en la vista rápida. `taken` = la tecla es de otro (un campo, la galería, unas
 * pestañas, un diálogo abierto): esos la usan para lo suyo.
 */
export function isSequenceArrowTarget(
  event: Pick<
    KeyboardEvent,
    'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'defaultPrevented'
  >,
  taken: boolean
): 'prev' | 'next' | null {
  if (taken || event.defaultPrevented) return null
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return null
  if (event.key === 'ArrowLeft') return 'prev'
  if (event.key === 'ArrowRight') return 'next'
  return null
}
