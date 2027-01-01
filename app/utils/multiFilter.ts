// Los filtros de lista de los directorios que aceptan varias opciones a la vez («Lenovo o HP»). En la
// consulta y en la URL viajan como un solo texto separado por coma, siempre en el mismo orden, así la
// misma elección es una sola dirección y una sola clave de caché. En pantalla, `DirectoryManySelect`.

const MAX_FREE_VALUES = 12

/** Los valores elegidos, como lista. */
export function multiFilterList(value: string): string[] {
  return value ? value.split(',') : []
}

/** La misma lista con una opción puesta o sacada: un filtro de un toque. */
export function multiFilterToggle(value: string, option: string): string {
  const list = multiFilterList(value)
  return (list.includes(option) ? list.filter(item => item !== option) : [...list, option]).join(
    ','
  )
}

/** Los pedazos de un parámetro de lista: `a,b` o el parámetro repetido (`?x=a&x=b`). */
export function multiFilterParts(value: unknown, maxLength = 600): string[] {
  return (Array.isArray(value) ? value : [value])
    .filter((item): item is string => typeof item === 'string')
    .join(',')
    .slice(0, maxLength)
    .split(',')
    .map(item => item.trim())
    .filter(Boolean)
}

/** Varios valores de una lista cerrada, sin repetir y en el orden de la lista. */
export function multiFilterOf(value: unknown, allowed: readonly string[]): string {
  const parts = multiFilterParts(value)
  return allowed.filter(item => parts.includes(item)).join(',')
}

/** Varios valores libres con una forma dada (slugs, nombres): sin repetir (sin distinguir
 * mayúsculas), ordenados para que la misma selección sea siempre la misma URL. */
export function multiFilterLike(value: unknown, pattern: RegExp, lower = false): string {
  const seen = new Map<string, string>()
  for (const part of multiFilterParts(value)) {
    const item = lower ? part.toLowerCase() : part
    if (pattern.test(item) && !seen.has(item.toLowerCase())) seen.set(item.toLowerCase(), item)
  }
  return [...seen.values()]
    .sort((a, b) => a.localeCompare(b, 'es'))
    .slice(0, MAX_FREE_VALUES)
    .join(',')
}

/** Varias opciones elegidas en un mismo filtro, como se leen: «Lenovo o HP». */
export function multiFilterLabel(value: string, label: (item: string) => string): string {
  return multiFilterList(value).map(label).join(' o ')
}

/** La condición de Mongo: igualdad con un valor (el filtro de siempre), `$in` con varios. */
export function multiFilterMatch(value: string): string | { $in: string[] } {
  const values = multiFilterList(value)
  return values.length === 1 ? values[0]! : { $in: values }
}
