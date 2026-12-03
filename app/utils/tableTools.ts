// Lo que `components/DataTableTools.vue` necesita saber de una tabla para ordenarla y
// filtrarla, sin navegador: cómo se lee una celda como número, cómo se comparan dos filas y qué
// columnas sirven de filtro.
//
// La tabla se lee por lo que cada celda DICE, no por el dato crudo: es lo que el lector ve y lo
// que escribe en el buscador. Hasta el 1/12/2026 ese texto se leía del DOM ya dibujado
// (`TableTools`); ahora lo arma el componente desde las filas, con el `text` de cada columna.
// Una celda cuyo texto no alcanza («instante», «sin costo») declara su valor con `sortValue`.

/** El texto como lo compara un lector: minúsculas, sin tildes, espacios simples. */
export function normalizeTableText(raw: string): string {
  return raw.normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase()
}

// Lo que puede venir antes de la cifra sin que deje de ser una cifra: la moneda, un signo, un
// «desde». Si antes del primer dígito queda otra palabra, el número es parte de una frase
// («Hasta en 12 cuotas», «Ley 19.210») y la celda es texto.
const BEFORE_A_FIGURE =
  /us\$|u\$s|r\$|usd|uyu|eur|ars|brl|ui|ur|bpc|desde|hasta|aprox\.?|[$€~≈+\-(×x]/gi

/**
 * El valor numérico de una celda escrita a la uruguaya: «$ 1.234,56», «3,59 %», «UYU 956,20»,
 * «− $ 101», «21 días», «30/11/2026». `null` cuando la celda es texto o está vacía.
 */
export function parseTableValue(raw: string): number | null {
  // El menos tipográfico y las rayas, como el guion que son para la cuenta.
  const text = raw
    .replace(/\p{Pd}|−/gu, '-')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return null

  const date = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?!\d)/.exec(text)
  if (date) return Date.UTC(Number(date[3]), Number(date[2]) - 1, Number(date[1]))

  const match = /\d[\d.,]*/.exec(text)
  if (!match) return null
  const before = text.slice(0, match.index)
  if (/\p{L}/u.test(before.replace(BEFORE_A_FIGURE, ''))) return null

  let digits = match[0].replace(/[.,]+$/, '')
  const dot = digits.lastIndexOf('.')
  const comma = digits.lastIndexOf(',')
  if (dot >= 0 && comma >= 0) {
    // El último separador es el decimal: «1.234,56» acá, «1,234.56» en una fuente en inglés.
    digits = comma > dot ? digits.replaceAll('.', '').replace(',', '.') : digits.replaceAll(',', '')
  } else if (comma >= 0) {
    digits = digits.replace(',', '.')
  } else if (/^\d{1,3}(?:\.\d{3})+$/.test(digits)) {
    // Sólo puntos y en grupos de tres: miles («21.815 avisos»). «2.04» es un decimal.
    digits = digits.replaceAll('.', '')
  }
  const value = Number(digits)
  if (!Number.isFinite(value)) return null
  return before.includes('-') ? -value : value
}

/** Una celda que dice «no hay dato»: una raya, puntos, «n/d». No es un valor de la columna. */
export function isBlankTableCell(text: string): boolean {
  return /^[\s\p{Pd}−·.…]*$/u.test(text) || /^(?:n\/[da]|s\/d|sin datos?)$/i.test(text.trim())
}

/** Además de la raya, las formas en que las tablas del sitio escriben que el dato falta. */
export function isMissingTableCell(text: string): boolean {
  return (
    isBlankTableCell(text) ||
    /^(?:no (?:l[ao]s? )?publican?|no calculable|sin (?:datos?|publicar))\b/i.test(text.trim())
  )
}

export interface TableCell {
  /** El texto visible, con espacios simples. */
  text: string
  /** `data-sort` si la celda lo declara; si no, lo que se lea del texto. */
  value: number | null
}

export interface TableColumn {
  index: number
  label: string
  /** La mayoría de sus celdas son cifras: se ordena por valor y no ofrece filtro. */
  numeric: boolean
  /** Tiene al menos dos valores distintos: ordenarla cambia algo. */
  sortable: boolean
  /** Sus valores, si son pocos y se repiten: las opciones de un filtro. Vacío si no sirve. */
  options: string[]
}

const MAX_OPTIONS = 6
const MAX_OPTION_LENGTH = 32
const MAX_FILTER_COLUMNS = 3

/**
 * Qué se puede hacer con cada columna. Es numérica cuando al menos la mitad de sus celdas con
 * algo escrito son cifras (una columna de plazos con un «instante» sigue siendo de plazos). El
 * umbral era 60 % y dejó afuera a la columna que más importaba ordenar: la TEA de
 * /prestamo-sin-recibo-de-sueldo-uruguay, donde 8 de 14 prestamistas publican la tasa («hasta 31 %»,
 * «32–78 %») y 6 dicen «No la publica». Leída como texto, «hasta 31 %» caía después de «112–141 %».
 * Con la mitad de cifras el lector ya piensa la columna como números, y lo que no es cifra va al final. Sirve de filtro una columna
 * de texto con 2 a 6 valores que se repiten: con siete marcas distintas en siete filas, elegir
 * una es lo mismo que buscarla.
 */
export function describeTableColumns(labels: string[], rows: TableCell[][]): TableColumn[] {
  const count = Math.max(labels.length, ...rows.map(row => row.length), 0)
  const columns: TableColumn[] = []
  let filters = 0
  for (let index = 0; index < count; index++) {
    // Una raya no cuenta ni a favor ni en contra: una columna de notas donde la mitad de las
    // tiendas no tiene nota sigue siendo una columna de notas.
    const cells = rows
      .map(row => row[index])
      .filter((cell): cell is TableCell => !!cell && !isBlankTableCell(cell.text))
    const figures = cells.filter(cell => cell.value !== null).length
    const numeric = figures >= 2 && figures / cells.length >= 0.5
    const distinct = new Map<string, string>()
    for (const cell of cells) {
      const id = normalizeTableText(cell.text)
      if (!distinct.has(id)) distinct.set(id, cell.text)
    }
    const filterable =
      !numeric &&
      filters < MAX_FILTER_COLUMNS &&
      distinct.size >= 2 &&
      distinct.size <= MAX_OPTIONS &&
      cells.length >= distinct.size * 2 &&
      [...distinct.values()].every(text => text.length <= MAX_OPTION_LENGTH)
    if (filterable) filters++
    columns.push({
      index,
      label: labels[index]?.trim() || '',
      numeric,
      sortable: distinct.size >= 2,
      options: filterable ? [...distinct.values()] : [],
    })
  }
  return columns
}

/**
 * El orden de dos celdas de una columna. Lo que no tiene valor (un guion, una celda vacía, un
 * texto en una columna de cifras) va SIEMPRE al final, suba o baje el orden: el lector ordena
 * para ver primero lo más barato o lo más caro, no lo que falta.
 */
export function compareTableCells(
  a: TableCell | undefined,
  b: TableCell | undefined,
  numeric: boolean,
  direction: 'asc' | 'desc'
): number {
  const sign = direction === 'asc' ? 1 : -1
  if (numeric) {
    const x = a?.value ?? null
    const y = b?.value ?? null
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1
    return (x - y) * sign
  }
  const x = isBlankTableCell(a?.text ?? '') ? '' : a!.text
  const y = isBlankTableCell(b?.text ?? '') ? '' : b!.text
  if (!x || !y) return x === y ? 0 : x ? -1 : 1
  return x.localeCompare(y, 'es', { numeric: true, sensitivity: 'base' }) * sign
}

/** ¿La fila pasa la búsqueda y los filtros elegidos? `picked` va por índice de columna; dentro de
 *  una columna alcanza con una de las opciones, y entre columnas tienen que cumplirse todas. */
export function tableRowMatches(
  cells: TableCell[],
  query: string,
  picked: Record<number, readonly string[] | undefined>
): boolean {
  for (const [index, options] of Object.entries(picked)) {
    if (!options?.length) continue
    const text = normalizeTableText(cells[Number(index)]?.text ?? '')
    if (!options.some(option => normalizeTableText(option) === text)) return false
  }
  const words = normalizeTableText(query).split(' ').filter(Boolean)
  if (!words.length) return true
  const text = normalizeTableText(cells.map(cell => cell.text).join(' '))
  return words.every(word => text.includes(word))
}

/**
 * El papel de una columna en la ficha apilada (assets/css/responsive-tables.css): el nombre que
 * encabeza, la cifra principal a su lado, un dato debajo del nombre, un texto a todo el ancho o un
 * dato más (`fact`, de a dos por renglón).
 */
export type StackRole = 'title' | 'lead' | 'sub' | 'prose' | 'fact'

/** Más que esto no entra en dos renglones de media ficha a 360 px. */
const MAX_FACT_LENGTH = 28
const MAX_LEAD_LENGTH = 24

/**
 * El papel de cada columna. Se decide por COLUMNA y no por celda, para que el mismo dato caiga en
 * el mismo lugar en todas las fichas. La primera encabeza; es cifra principal la única columna de
 * cifras que haya (con dos, compra y venta por ejemplo, separarlas impediría compararlas).
 */
export function stackRoles(
  headers: readonly Partial<Pick<DataTableToolsHeader, 'title' | 'stack' | 'cellProps'>>[],
  rows: TableCell[][],
  columns: readonly TableColumn[]
): StackRole[] {
  const declared = headers.map((header): StackRole | undefined => {
    if (header.stack) return header.stack
    const own = typeof header.cellProps === 'object' ? String(header.cellProps.class ?? '') : ''
    return /cu-cell-title/.test(own) ? 'title' : /cu-cell-prose/.test(own) ? 'prose' : undefined
  })
  const title = declared.includes('title') ? -1 : declared.findIndex(role => role === undefined)
  const longest = (index: number) => Math.max(0, ...rows.map(row => row[index]?.text.length ?? 0))
  const figures = headers.flatMap((_, index) =>
    index !== title && declared[index] !== 'title' && columns[index]?.numeric ? [index] : []
  )
  const lead =
    !declared.includes('lead') &&
    figures.length === 1 &&
    declared[figures[0]!] === undefined &&
    longest(figures[0]!) <= MAX_LEAD_LENGTH
      ? figures[0]
      : -1
  return headers.map((_, index) => {
    if (declared[index]) return declared[index]
    if (index === title) return 'title'
    if (index === lead) return 'lead'
    // Sin título es la columna de acciones: va en un renglón propio.
    return headers[index]!.title === '' || longest(index) > MAX_FACT_LENGTH ? 'prose' : 'fact'
  })
}

/**
 * Una columna de `components/DataTableTools.vue`: lo de un encabezado de `VDataTable`, más cómo
 * se lee su celda para buscar, filtrar y ordenar.
 */
export interface DataTableToolsHeader<Item = any> {
  title: string
  key: string
  align?: 'start' | 'center' | 'end'
  width?: string | number
  minWidth?: string | number
  maxWidth?: string | number
  nowrap?: boolean
  cellProps?: Record<string, unknown> | ((data: { item: Item }) => Record<string, unknown>)
  headerProps?: Record<string, unknown>
  /** `false` para una columna que no tiene sentido ordenar (una de acciones, una de prosa). */
  sortable?: boolean
  /** `false` para que nunca se ofrezca como filtro aunque sus valores se repitan. */
  filterable?: boolean
  /** El papel de la columna en la ficha apilada, cuando `stackRoles` no acierta. */
  stack?: StackRole
  /** El texto que la celda muestra, cuando no es `String(item[key])`. */
  text?: (item: Item) => string | number | null | undefined
  /** El número por el que se ordena, cuando el texto no lo dice. */
  sortValue?: (item: Item) => number | null | undefined
}
