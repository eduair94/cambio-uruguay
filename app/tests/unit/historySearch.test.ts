import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { historyRowMatches } from '../../utils/historySearch'

// 20/12/2026: en /historico/brou/usd, «19/12/2026», «19/12», «41,05» y «dic» daban «No hay datos
// disponibles» porque VDataTable comparaba contra la fecha ISO y el número con punto. Ver
// utils/historySearch.ts.

const row = {
  date: '2026-12-19',
  buy: 39.55,
  sell: 41.05,
  spread: 1.5,
  type: 'eBROU',
  name: 'BROU',
}

describe('buscador de la tabla del histórico', () => {
  it.each([
    '19/12/2026',
    '19/12',
    '19-12-2026',
    '2026-12-19',
    'dic',
    'Diciembre',
    '41,05',
    '41.05',
    '$ 41,05',
    '39,55',
    '1,50',
    'ebrou',
    '',
    '  ',
  ])('encuentra la fila buscando «%s»', query => {
    expect(historyRowMatches(row, query)).toBe(true)
  })

  it('las fechas sin ceros también', () => {
    expect(historyRowMatches({ date: '2026-03-05', sell: 40 }, '5/3/2026')).toBe(true)
  })

  it.each(['20/12/2026', '42,10', 'enero', 'itaú'])('no inventa coincidencias («%s»)', query => {
    expect(historyRowMatches(row, query)).toBe(false)
  })

  it('la tabla del histórico usa este buscador y no el filtro crudo', () => {
    const page = readFileSync(
      join(__dirname, '..', '..', 'pages', 'historico', '[origin]', '[currency]', '[[type]].vue'),
      'utf8'
    )
    const table = page.slice(page.indexOf('<VDataTable'), page.indexOf('</VDataTable>'))
    expect(table).toContain(':search="search"')
    expect(table).toContain(':custom-filter="historyTableFilter"')
    expect(page).toMatch(/historyRowMatches\(/)
  })
})
