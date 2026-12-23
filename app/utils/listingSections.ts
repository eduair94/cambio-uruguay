// El índice de una ficha larga (components/listing/SectionNav.vue): qué lleva cada entrada y cuál es
// la sección que se está leyendo. Aparte del componente para poder probarlo sin navegador.

export interface ListingSection {
  /** `#ancla` de la sección: el elemento lleva ese id y su `scroll-margin-top`. */
  href: `#${string}`
  /** Corto: en escritorio van todas en una fila. */
  label: string
  /** Para la lista del celular. */
  icon?: string
  /** Lo que se va a encontrar ahí, en una línea y con la cifra si la hay. Sólo en la lista. */
  note?: string | null
}

/** Las entradas que esta ficha tiene: `cond && { … }`, con la misma condición que su sección. */
export const listingSections = (
  entries: readonly (ListingSection | null | undefined | false | 0 | '')[]
): ListingSection[] => entries.filter((entry): entry is ListingSection => !!entry)

/**
 * La sección que se está leyendo: la última cuyo comienzo ya pasó la línea de lectura. `tops` son las
 * posiciones en pantalla, en el orden de la página; null es una sección que todavía no está.
 * -1 mientras se está arriba de la primera (las fotos y el precio).
 */
export function currentSection(tops: readonly (number | null)[], line: number): number {
  let current = -1
  tops.forEach((top, index) => {
    if (top !== null && top <= line) current = index
  })
  return current
}
