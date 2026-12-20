/**
 * El buscador de la tabla de `/historico/<casa>/<moneda>`.
 *
 * El filtro de VDataTable compara la búsqueda contra el valor CRUDO de cada columna: la fecha
 * ISO («2026-12-19») y el número con punto («41.05»), mientras la tabla muestra «19/12/2026» y
 * «$ 41,05». Medido en producción el 20/12/2026: «19/12/2026», «19/12», «41,05» y «dic» daban
 * «No hay datos disponibles»; sólo «2026-12-19» encontraba la fila. En Clarity una persona que
 * llegó de Google escribió en el campo, cayó en ese vacío y siguió tocando la página.
 *
 * La fila se busca por lo que se ve y por cómo lo escribe la gente: la fecha en dd/mm/aaaa,
 * con o sin ceros, con guiones, en ISO y con el nombre del mes; cada precio con coma o con punto;
 * y el texto de las columnas de texto.
 */

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const

/** Minúsculas, sin espacios ni signos de moneda: «$ 41,05» y «41,05» son la misma búsqueda. */
export function normalizeHistoryQuery(query: string): string {
  return query
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .replace(/u\$s|us\$|\$u|[\s$]/g, '')
}

function dateTexts(value: string): string[] {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!m) return [value]
  const [, y, mo, d] = m
  const day = String(Number(d))
  const month = String(Number(mo))
  const name = MONTHS[Number(mo) - 1] ?? ''
  return [
    `${y}-${mo}-${d}`,
    `${d}/${mo}/${y}`,
    `${day}/${month}/${y}`,
    `${d}-${mo}-${y}`,
    `${day}-${month}-${y}`,
    `${day}de${name}de${y}`,
    `${name}${y}`,
  ]
}

function numberTexts(value: number): string[] {
  const texts = new Set<string>()
  for (const raw of [String(value), value.toFixed(2), value.toFixed(3)]) {
    texts.add(raw)
    texts.add(raw.replace('.', ','))
  }
  return [...texts]
}

/** Todos los textos con que se puede encontrar la fila, ya normalizados. */
export function historyRowSearchTexts(row: Record<string, unknown>): string[] {
  const texts: string[] = []
  for (const [key, value] of Object.entries(row)) {
    if (key === 'date' && typeof value === 'string') texts.push(...dateTexts(value))
    else if (typeof value === 'number' && Number.isFinite(value)) texts.push(...numberTexts(value))
    else if (typeof value === 'string' && value) texts.push(value)
  }
  return texts.map(normalizeHistoryQuery)
}

/** ¿La fila contiene lo buscado, en alguna de sus formas? Una búsqueda vacía muestra todo. */
export function historyRowMatches(row: Record<string, unknown>, query: string): boolean {
  const q = normalizeHistoryQuery(query)
  if (!q) return true
  return historyRowSearchTexts(row).some(text => text.includes(q))
}
