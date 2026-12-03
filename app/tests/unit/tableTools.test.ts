import { describe, expect, it } from 'vitest'
import {
  compareTableCells,
  describeTableColumns,
  isBlankTableCell,
  isMissingTableCell,
  normalizeTableText,
  parseTableValue,
  stackRoles,
  tableRowMatches,
  type TableCell,
} from '~/utils/tableTools'

const cell = (text: string, value = parseTableValue(text)): TableCell => ({ text, value })

describe('parseTableValue: a cell written the Uruguayan way', () => {
  it.each([
    ['$ 1.234,56', 1234.56],
    ['UYU 956,20', 956.2],
    ['3,59 %', 3.59],
    ['2.04%', 2.04],
    ['21.815 avisos', 21815],
    ['US$ 10 ×10', 10],
    ['21 días', 21],
    ['− $ 5.048', -5048],
    ['-0,2 %', -0.2],
    ['desde $ 500', 500],
    ['≈ $ 796', 796],
    ['1,234.56', 1234.56],
    ['40', 40],
  ])('%s → %s', (text, value) => {
    expect(parseTableValue(text)).toBe(value)
  })

  it('reads a date as a moment, so dates sort by time', () => {
    expect(parseTableValue('30/11/2026')).toBe(Date.UTC(2026, 10, 30))
    expect(parseTableValue('1/3/2026')).toBeLessThan(parseTableValue('15/3/2026')!)
  })

  it.each(['', '—', 'instante', 'Sin costo', 'Ley 19.210 art. 87', 'Hasta en 12 cuotas', 'Banco'])(
    'is text, not a figure: «%s»',
    text => {
      expect(parseTableValue(text)).toBeNull()
    }
  )
})

describe('isBlankTableCell', () => {
  it.each(['', ' ', '—', '-', '–', '…', 'n/d', 'N/A', 's/d', 'sin datos'])(
    '«%s» is no value',
    text => {
      expect(isBlankTableCell(text)).toBe(true)
    }
  )

  it.each(['0', '-3 %', 'No', 'a', '$ 0'])('«%s» is a value', text => {
    expect(isBlankTableCell(text)).toBe(false)
  })
})

describe('normalizeTableText', () => {
  it('ignores case, accents and runs of spaces', () => {
    expect(normalizeTableText('  Tarjeta  de\nCRÉDITO ')).toBe('tarjeta de credito')
  })
})

describe('describeTableColumns', () => {
  // The table of /comisiones-mercado-pago-uruguay, shortened.
  const rows = [
    ['Código QR', 'Tarjeta de crédito', 'instante', '3,59 %', 'UYU 956,20'],
    ['Código QR', 'Tarjeta de crédito', '21 días', '2,99 %', 'UYU 963,52'],
    ['Código QR', 'Débito', 'instante', '1,15 %', 'UYU 985,97'],
    ['Point', 'Tarjeta de crédito', '10 días', '3,29 %', 'UYU 959,86'],
    ['Point', 'Débito', '2 días', '1,09 %', 'UYU 986,70'],
    ['Link de pago', 'Tarjeta de crédito', '21 días', '4,19 %', 'UYU 948,88'],
  ].map(row => row.map(text => cell(text)))
  const columns = describeTableColumns(
    ['Medio', 'Cómo paga el cliente', 'Plazo', 'Comisión (+ IVA)', 'Te quedan de $ 1.000'],
    rows
  )

  it('tells figures from text, and keeps a column of terms numeric despite an «instante»', () => {
    expect(columns.map(column => column.numeric)).toEqual([false, false, true, true, true])
  })

  it('offers as filters the text columns whose few values repeat', () => {
    expect(columns[0]!.options).toEqual(['Código QR', 'Point', 'Link de pago'])
    expect(columns[1]!.options).toEqual(['Tarjeta de crédito', 'Débito'])
    expect(columns[3]!.options).toEqual([])
  })

  it('does not offer a filter when every row has its own value', () => {
    const names = ['Itaú', 'BROU', 'Santander', 'BBVA', 'Scotiabank', 'HSBC'].map(name => [
      cell(name),
      cell('$ 100'),
    ])
    const [name, price] = describeTableColumns(['Banco', 'Costo'], names)
    expect(name!.options).toEqual([])
    expect(name!.sortable).toBe(true)
    // Six rows, one price: sorting by it changes nothing.
    expect(price!.sortable).toBe(false)
  })

  it('does not let the rows without a figure turn a column of figures into text', () => {
    // 8 stores, 3 with a rating: 37 % of the cells are figures, 100 % of the ones that say something.
    const ratings = ['4,5/5 (120)', '—', '—', '3,9/5 (41)', '—', '—', '—', '4,8/5 (1.203)'].map(
      rating => [cell('Tienda'), cell(rating)]
    )
    const column = describeTableColumns(['Tienda', 'Trustpilot'], ratings)[1]!
    expect(column.numeric).toBe(true)
    expect(column.sortable).toBe(true)
    expect(column.options).toEqual([])
  })

  it('reads as figures a column where half the lenders publish a rate', () => {
    // «TEA publicada» of /prestamo-sin-recibo-de-sueldo-uruguay, as rendered on 2026-11-30.
    const teas = [
      'hasta 31 %',
      '32–78 %',
      '50–130 %',
      '50–130,07 %',
      '31,47–142,74 %',
      '55–142 %',
      '112–141,74 %',
      'hasta 129,92 %',
      'No la publica',
      'No la publica',
      'Imprime el tope del BCU',
      'No la publica',
      'No la publica',
      'No la publica',
    ]
    const rows = teas.map(tea => [cell('Prestamista'), cell(tea)])
    const column = describeTableColumns(['Institución', 'TEA publicada'], rows)[1]!
    expect(column.numeric).toBe(true)
    const sorted = rows
      .map(row => row[1]!)
      .sort((a, b) => compareTableCells(a, b, column.numeric, 'asc'))
      .map(item => item.text)
    expect(sorted.slice(0, 4)).toEqual(['hasta 31 %', '31,47–142,74 %', '32–78 %', '50–130 %'])
    expect(sorted.slice(8).every(text => /publica|tope/.test(text))).toBe(true)
  })

  it('keeps as text a column where figures are the exception', () => {
    const cuotas = ['Sin cuotas', 'Sin cuotas', '12 cuotas', 'Sin cuotas', 'A convenir'].map(
      text => [cell(text)]
    )
    expect(describeTableColumns(['Cuotas'], cuotas)[0]!.numeric).toBe(false)
  })

  it('offers at most three filter columns', () => {
    const wide = Array.from({ length: 8 }, (_, i) =>
      ['a', 'b', 'c', 'd', 'e'].map(letter => cell(`${letter}${i % 2}`))
    )
    const filters = describeTableColumns(['1', '2', '3', '4', '5'], wide).filter(
      column => column.options.length
    )
    expect(filters).toHaveLength(3)
  })
})

describe('compareTableCells', () => {
  const sorted = (texts: string[], numeric: boolean, direction: 'asc' | 'desc') =>
    texts
      .map(text => cell(text))
      .sort((a, b) => compareTableCells(a, b, numeric, direction))
      .map(item => item.text)

  it('sorts figures by value, not by how they are written', () => {
    expect(sorted(['$ 1.000', '$ 90', '$ 250,50'], true, 'asc')).toEqual([
      '$ 90',
      '$ 250,50',
      '$ 1.000',
    ])
  })

  it('keeps what has no value at the end in both directions', () => {
    expect(sorted(['21 días', 'instante', '2 días', '—'], true, 'asc').slice(0, 2)).toEqual([
      '2 días',
      '21 días',
    ])
    expect(sorted(['21 días', 'instante', '2 días', '—'], true, 'desc').slice(0, 2)).toEqual([
      '21 días',
      '2 días',
    ])
  })

  it('keeps a dash at the end of a text column too', () => {
    expect(sorted(['Zeta', '—', 'Alfa'], false, 'asc')).toEqual(['Alfa', 'Zeta', '—'])
    expect(sorted(['Zeta', '—', 'Alfa'], false, 'desc')).toEqual(['Zeta', 'Alfa', '—'])
  })

  it('uses a declared value before the text', () => {
    const instant = cell('instante', 0)
    expect(compareTableCells(instant, cell('2 días'), true, 'asc')).toBeLessThan(0)
  })

  it('sorts text the Spanish way: accents and case do not split the alphabet', () => {
    expect(sorted(['Único', 'banco', 'Álamo', 'Zeta'], false, 'asc')).toEqual([
      'Álamo',
      'banco',
      'Único',
      'Zeta',
    ])
  })
})

describe('tableRowMatches', () => {
  const row = ['Código QR', 'Tarjeta de crédito', '21 días'].map(text => cell(text))

  it('searches every word anywhere in the row, without accents', () => {
    expect(tableRowMatches(row, 'credito qr', {})).toBe(true)
    expect(tableRowMatches(row, 'debito', {})).toBe(false)
    expect(tableRowMatches(row, '   ', {})).toBe(true)
  })

  it('applies the picked option of each filter column', () => {
    expect(tableRowMatches(row, '', { 0: ['Código QR'] })).toBe(true)
    expect(tableRowMatches(row, '', { 0: ['Point'] })).toBe(false)
    expect(tableRowMatches(row, '', { 0: ['Código QR'], 1: undefined })).toBe(true)
    expect(tableRowMatches(row, 'credito', { 0: ['Point'] })).toBe(false)
  })

  it('takes any of the options of one column, and needs every column', () => {
    expect(tableRowMatches(row, '', { 0: ['Point', 'codigo qr'] })).toBe(true)
    expect(tableRowMatches(row, '', { 0: [] })).toBe(true)
    expect(tableRowMatches(row, '', { 0: ['Código QR'], 1: ['Débito'] })).toBe(false)
  })
})

describe('stackRoles: where each column goes in the stacked record', () => {
  const roles = (headers: Parameters<typeof stackRoles>[0], texts: string[][]) => {
    const rows = texts.map(row => row.map(text => cell(text)))
    return stackRoles(
      headers,
      rows,
      describeTableColumns(
        headers.map(() => 'x'),
        rows
      )
    )
  }

  it('the first column leads and the only column of figures sits beside it', () => {
    expect(
      roles(
        [{}, {}, {}],
        [
          ['BROU', '31 %', 'Banco'],
          ['OCA', '78 %', 'Financiera'],
        ]
      )
    ).toEqual(['title', 'lead', 'fact'])
  })

  it('two columns of figures stay together, to be compared', () => {
    expect(
      roles(
        [{}, {}, {}],
        [
          ['Aeromar', '$ 39,75', '$ 42,15'],
          ['BROU', '$ 39,70', '$ 42,10'],
        ]
      )
    ).toEqual(['title', 'fact', 'fact'])
  })

  it('a column with one long text takes the whole width in every record', () => {
    expect(
      roles(
        [{}, {}],
        [
          ['Puntos', 'Con documento uruguayo, seis meses que se renuevan'],
          ['PLUS', 'Tres meses'],
        ]
      )
    ).toEqual(['title', 'prose'])
  })

  it('what the page declares wins', () => {
    expect(
      roles(
        [{ stack: 'fact' }, { cellProps: { class: 'cu-cell-title' } }, { stack: 'sub' }],
        [
          ['1', 'BROU', 'Banco'],
          ['2', 'OCA', 'Financiera'],
        ]
      )
    ).toEqual(['fact', 'title', 'sub'])
  })
})

describe('isMissingTableCell: the ways a table says the figure is not there', () => {
  it.each(['—', 'No la publica', 'No lo publica', 'No publica', 'No calculable', 'sin datos'])(
    '%s',
    text => {
      expect(isMissingTableCell(text)).toBe(true)
    }
  )
  it.each(['No tiene costo', 'sin costo', 'Prohibidas (art. D.2001)', '0 %'])(
    '%s is an answer',
    text => {
      expect(isMissingTableCell(text)).toBe(false)
    }
  )
})
