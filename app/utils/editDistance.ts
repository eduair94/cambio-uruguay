/**
 * Distancia de edición con transposiciones (distancia de Damerau en su forma OSA): «gmial» →
 * «gmail» y «farmcaia» → «farmacia» cuestan una, no dos, que es como se equivoca un dedo en el
 * teclado del teléfono. Acotada: con `max` devuelve `max + 1` apenas no hay forma de llegar, así
 * que comparar contra un vocabulario de miles de palabras cuesta poco.
 *
 * El buscador del encabezado usa su propio `levenshtein` (utils/siteNav.ts), sin transposiciones:
 * pasarlo a éste cambiaría qué encuentra, y eso es otra decisión.
 */
export function editDistance(a: string, b: string, max = Infinity): number {
  if (a === b) return 0
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prevPrev: number[] = []
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const curr = [i]
    let rowMin = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let v = Math.min(curr[j - 1]! + 1, prev[j]! + 1, prev[j - 1]! + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        v = Math.min(v, prevPrev[j - 2]! + 1)
      curr[j] = v
      if (v < rowMin) rowMin = v
    }
    if (rowMin > max) return max + 1
    prevPrev = prev
    prev = curr
  }
  return Math.min(prev[b.length]!, max + 1)
}
