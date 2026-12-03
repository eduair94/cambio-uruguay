/**
 * Lo que dibuja `components/CompareTable.vue`: opciones lado a lado, un dato por fila. Cada
 * directorio arma sus filas (utils/carComparisonRows.ts, utils/monopatinModelos.ts…) y acá vive lo que
 * es igual para todos: qué fila no distingue nada, qué fila no dice nada y cuál es el mejor valor.
 */

export interface CompareColumn {
  key: string
  name: string
  /** El que se lee en una columna de 100 px; sin esto, `name`. */
  shortName?: string
  /** Una línea debajo del nombre: «2018 · US$ 12.490». */
  detail?: string
  image?: string | null
  to: string
}

export interface CompareCellDetail {
  value: string
  note?: string
  href?: string
}
/** Ya formateada; null = no se sabe. */
export type CompareCell = string | CompareCellDetail | null

export interface CompareRow {
  key: string
  label: string
  cells: CompareCell[]
  /** Los índices del mejor de la fila; vacío si no hay un mejor. */
  best: number[]
  /** Cómo se llama ser el mejor en esta fila («Menor precio»); sin esto, «Mejor». */
  bestLabel?: string
  /** Lo que vale para todas las columnas de la fila: se dice una vez, debajo del rótulo. */
  note?: string
  /** El título del grupo al que pertenece; las filas de un grupo van seguidas. */
  group?: string
}

export const compareCellText = (cell: CompareCell): string | null =>
  cell && typeof cell === 'object' ? cell.value : cell

/** Las filas en tramos seguidos del mismo grupo, para poner el título una sola vez. */
export function groupCompareRows(rows: readonly CompareRow[]) {
  const groups: Array<{ key: string; label: string | null; rows: CompareRow[] }> = []
  for (const row of rows) {
    const label = row.group ?? null
    const last = groups.at(-1)
    if (last && last.label === label) last.rows.push(row)
    else groups.push({ key: row.key, label, rows: [row] })
  }
  return groups
}

/** Nadie lo informa: la fila no ayuda a elegir, se nombra aparte. */
export const isEmptyCompareRow = (row: CompareRow): boolean =>
  row.cells.every(cell => compareCellText(cell) === null)

/** Todos dicen lo mismo. Un dato que falta en uno NO es igual al de otro: hay que preguntarlo. */
export const isSameCompareRow = (row: CompareRow): boolean =>
  new Set(row.cells.map(compareCellText)).size === 1

/**
 * Quién tiene el valor más bajo (o más alto). Nadie si falta alguno de los valores —el que no se sabe
 * podría ser el mejor— o si todos son iguales.
 */
export function bestCompareIndexes(
  values: ReadonlyArray<number | null>,
  prefer: 'min' | 'max'
): number[] {
  if (values.length < 2 || values.includes(null)) return []
  const known = values as readonly number[]
  const best = prefer === 'min' ? Math.min(...known) : Math.max(...known)
  const indexes = known.flatMap((value, index) => (value === best ? [index] : []))
  return indexes.length === known.length ? [] : indexes
}
