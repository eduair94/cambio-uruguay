// Qué hace una lista de guardados con lo que /api/facebook/estado dice de sus avisos de Facebook
// (docs/app/FB_FOTOS.md): cuáles ya se avisaron en este navegador, y el orden de la lista. Todo es
// lógica pura; el composable `useFacebookAvailability` la une con la consulta y el almacenamiento.
import {
  facebookItemIdOfMark,
  type FacebookItemState,
  type FacebookUnavailable,
} from '~/utils/facebookItem'
import type { ListingMark } from '~/utils/listingMarks'

/** Lo ya avisado, en `localStorage`: una cadena `id~estado` por aviso. */
export const FB_SEEN_STORAGE = 'cu_fb_sold_seen_v1'
/** Pasado el tope se olvidan los más viejos: un aviso vendido hace meses no vuelve a la lista. */
export const FB_SEEN_MAX = 200

type MarkRef = Pick<ListingMark, 'key' | 'href'>

export type FacebookStates = Readonly<Record<string, FacebookUnavailable>>

/** Se avisa una vez por estado: pasar de reservado a vendido es otra noticia. */
export const seenPair = (id: string, state: FacebookItemState): string => `${id}~${state}`

/** Lo guardado, tolerante: un valor roto o a mano es una lista vacía, nunca un error. */
export function parseSeen(raw: string | null | undefined): string[] {
  if (typeof raw !== 'string' || !raw) return []
  try {
    const value: unknown = JSON.parse(raw)
    return Array.isArray(value)
      ? value.filter((pair): pair is string => typeof pair === 'string').slice(-FB_SEEN_MAX)
      : []
  } catch {
    return []
  }
}

/** Los pares `id~estado` que esta persona todavía no vio, para los avisos que sigue guardando. */
export function unseenPairs(
  ids: readonly string[],
  states: FacebookStates,
  seen: readonly string[]
): string[] {
  const known = new Set(seen)
  return ids.flatMap(id => {
    const unavailable = states[id]
    if (!unavailable) return []
    const pair = seenPair(id, unavailable.state)
    return known.has(pair) ? [] : [pair]
  })
}

/** Lo visto más lo nuevo, sin repetir, dentro del tope (se pierden los más viejos). */
export function rememberSeen(seen: readonly string[], pairs: readonly string[]): string[] {
  const added = new Set(pairs)
  return [...seen.filter(pair => !added.has(pair)), ...added].slice(-FB_SEEN_MAX)
}

/** Lo que Facebook dice de una marca, o undefined si sigue a la venta o no es de Facebook. */
export function facebookStateOfMark(
  mark: MarkRef,
  states: FacebookStates
): FacebookUnavailable | undefined {
  const id = facebookItemIdOfMark(mark)
  return id ? states[id] : undefined
}

/**
 * La lista con lo que ya no está disponible al final, cada grupo en su orden. Nada se quita: borrar
 * un guardado lo decide la persona, y un aviso pausado puede volver.
 */
export function unavailableLast<T extends MarkRef>(
  marks: readonly T[],
  states: FacebookStates
): T[] {
  const gone = (mark: T) => facebookStateOfMark(mark, states) !== undefined
  return [...marks.filter(mark => !gone(mark)), ...marks.filter(gone)]
}

/**
 * Los guardados marcados para comparar. De entrada, los primeros que entran y siguen a la venta:
 * nunca uno vendido, reservado o pausado, ni cuando no hay suficientes disponibles para llenar el
 * cupo. Lo ya marcado se conserva, salvo lo que resultó no disponible después (la consulta de
 * estados llega cuando el panel ya está abierto) y la persona no eligió a mano.
 */
export function compareSelection(
  marks: readonly MarkRef[],
  states: FacebookStates,
  current: readonly string[],
  options: { open: boolean; limit: number; handPicked: ReadonlySet<string> }
): string[] {
  const keys = new Set(marks.map(mark => mark.key))
  const available = marks
    .filter(mark => facebookStateOfMark(mark, states) === undefined)
    .map(mark => mark.key)
  const kept = current.filter(
    key => keys.has(key) && (available.includes(key) || options.handPicked.has(key))
  )
  return options.open && !kept.length
    ? available.slice(0, options.limit)
    : kept.slice(0, options.limit)
}
