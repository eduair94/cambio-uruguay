/**
 * Parte una lista ordenada por importancia en lo que se muestra y lo que se pliega.
 *
 * Una lista apenas más larga que la cabeza no se parte: plegar dos renglones cuesta un toque y no
 * ahorra nada, así que la cola existe sólo si tiene al menos `minTail` elementos.
 */
export interface FoldedList<T> {
  head: T[]
  tail: T[]
}

export const FOLD_HEAD = 6
export const FOLD_MIN_TAIL = 3

export function foldTail<T>(
  items: readonly T[],
  head: number = FOLD_HEAD,
  minTail: number = FOLD_MIN_TAIL
): FoldedList<T> {
  if (items.length < head + minTail) return { head: [...items], tail: [] }
  return { head: items.slice(0, head), tail: items.slice(head) }
}
