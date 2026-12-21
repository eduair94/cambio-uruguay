import { describe, expect, it } from 'vitest'
import { carPartsRow } from '../../utils/carParts'

const valid = {
  ease: 'facil',
  cost: 'caro',
  easeRank: 0.9,
  costIndex: 1.3,
  hitUyu: 25_000,
  readAt: '2026-12-21T02:11:00.000Z',
}

describe('carPartsRow', () => {
  it('devuelve lo que el job pudo haber escrito', () => {
    expect(carPartsRow(valid)).toEqual(valid)
  })
  it('acepta una calificación parcial: facilidad sin costo o al revés', () => {
    expect(carPartsRow({ ...valid, ease: null, easeRank: null })).toMatchObject({
      ease: null,
      easeRank: null,
      cost: 'caro',
    })
    expect(carPartsRow({ ...valid, cost: null, costIndex: null, hitUyu: null })).toMatchObject({
      ease: 'facil',
      cost: null,
      hitUyu: null,
    })
  })
  it('rechaza lo que no es una calificación', () => {
    expect(carPartsRow(null)).toBeNull()
    expect(carPartsRow('facil')).toBeNull()
    expect(carPartsRow({ ...valid, ease: 'x' })).toBeNull()
    expect(carPartsRow({ ...valid, cost: 'gratis' })).toBeNull()
    expect(carPartsRow({ ...valid, easeRank: 2 })).toBeNull()
    expect(carPartsRow({ ...valid, costIndex: -1 })).toBeNull()
    expect(carPartsRow({ ...valid, ease: null, cost: null })).toBeNull()
  })
})

describe('filtros y órdenes por repuestos', async () => {
  const {
    carsFilterChips,
    carsMatch,
    carsSort,
    carsSortField,
    normalizeCarsQuery,
    carsQueryParams,
  } = await import('../../utils/cars')
  const { carPartsCardText } = await import('../../utils/carParts')
  const now = new Date('2026-12-21T00:00:00.000Z')

  it('lee rep y repcosto como listas de valores conocidos y los vuelve a la URL', () => {
    const query = normalizeCarsQuery({ rep: 'facil,x', repcosto: 'economico' })
    expect(query.rep).toEqual(['facil'])
    expect(query.repcosto).toEqual(['economico'])
    expect(carsQueryParams(query)).toMatchObject({ rep: 'facil', repcosto: 'economico' })
  })

  it('un aviso sin calificación no cumple ningún filtro de repuestos', () => {
    const match = carsMatch(normalizeCarsQuery({ rep: 'facil,regular', repcosto: 'caro' }), now, 4)
    expect(match['parts.ease']).toEqual({ $in: ['facil', 'regular'] })
    expect(match['parts.cost']).toEqual({ $in: ['caro'] })
  })

  it('ordena: más fáciles de mayor a menor; más baratos por índice, sin nulos', () => {
    expect(carsSort(normalizeCarsQuery({ sort: 'parts_easy' }))).toEqual({
      'parts.easeRank': -1,
      'parts.costIndex': 1,
      priceUsd: 1,
      key: 1,
    })
    expect(carsSortField(normalizeCarsQuery({ sort: 'parts_easy' }))).toBe('parts.easeRank')
    expect(carsSortField(normalizeCarsQuery({ sort: 'parts_cheap' }))).toBe('parts.costIndex')
    expect(carsSort(normalizeCarsQuery({ sort: 'parts_cheap' }))).toEqual({
      'parts.costIndex': 1,
      priceUsd: 1,
      key: 1,
    })
  })

  it('chips de filtros activos', () => {
    const labels = carsFilterChips(
      normalizeCarsQuery({ rep: 'facil,regular', repcosto: 'economico,promedio' })
    ).map(chip => chip.label)
    expect(labels).toContain('Repuestos fáciles de conseguir o regulares')
    expect(labels).toContain('Repuestos económicos o de precio promedio')
  })

  it('texto de la tarjeta con uno o dos ejes', () => {
    const base = { easeRank: 0.9, costIndex: 1, hitUyu: null, readAt: '' }
    expect(carPartsCardText({ ...base, ease: 'facil', cost: 'economico' })).toBe(
      'Repuestos fáciles · económicos'
    )
    expect(carPartsCardText({ ...base, ease: 'dificil', cost: null })).toBe(
      'Repuestos difíciles de conseguir'
    )
    expect(carPartsCardText({ ...base, ease: null, cost: 'caro' })).toBe('Repuestos caros')
    expect(carPartsCardText({ ...base, ease: 'regular', cost: 'promedio' })).toBe(
      'Repuestos regulares · precio promedio'
    )
    expect(carPartsCardText(null)).toBeNull()
  })
})
