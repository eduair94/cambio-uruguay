import { describe, expect, it } from 'vitest'
import { filterHistorical, historicalFacetValues } from '../../utils/historicalFacets'

const ROWS = [
  { origin: 'prex', code: 'USD', type: '' },
  { origin: 'prex', code: 'ARS', type: null },
  { origin: 'bcu', code: 'USD', type: 'INTERBANCARIO' },
  { origin: 'brou', code: 'EUR', type: 'EBROU' },
]
const none = { origin: [], code: [], type: [] }

describe('los filtros de /historico', () => {
  it('cada uno ofrece sólo lo que existe con los otros elegidos', () => {
    const prex = { ...none, origin: ['prex'] }
    expect(historicalFacetValues(ROWS, prex, 'type')).toEqual([])
    expect(historicalFacetValues(ROWS, prex, 'code')).toEqual(['ARS', 'USD'])
    expect(historicalFacetValues(ROWS, prex, 'origin')).toEqual(['bcu', 'brou', 'prex'])
  })

  it('ninguna opción ofrecida deja la tabla vacía', () => {
    for (const origin of historicalFacetValues(ROWS, none, 'origin'))
      for (const code of historicalFacetValues(ROWS, { ...none, origin: [origin] }, 'code')) {
        const chosen = { ...none, origin: [origin], code: [code] }
        expect(filterHistorical(ROWS, chosen).length).toBeGreaterThan(0)
        for (const type of historicalFacetValues(ROWS, chosen, 'type'))
          expect(filterHistorical(ROWS, { ...chosen, type: [type] }).length).toBeGreaterThan(0)
      }
  })

  it('lo elegido sigue en la lista aunque ya no combine', () => {
    const stuck = { origin: ['prex'], code: [], type: ['INTERBANCARIO'] }
    expect(historicalFacetValues(ROWS, stuck, 'type')).toEqual(['INTERBANCARIO'])
    expect(filterHistorical(ROWS, stuck)).toEqual([])
  })
})
