import { describe, expect, it } from 'vitest'
import { carPartsRow } from '../../utils/carParts'

const valid = { ease: 'facil', cost: 'caro', easeRank: 0.9, costIndex: 1.3, hitUyu: 25_000, readAt: '2026-12-21T02:11:00.000Z' }

describe('carPartsRow', () => {
  it('devuelve lo que el job pudo haber escrito', () => {
    expect(carPartsRow(valid)).toEqual(valid)
  })
  it('acepta una calificación parcial: facilidad sin costo o al revés', () => {
    expect(carPartsRow({ ...valid, ease: null, easeRank: null })).toMatchObject({ ease: null, easeRank: null, cost: 'caro' })
    expect(carPartsRow({ ...valid, cost: null, costIndex: null, hitUyu: null })).toMatchObject({ ease: 'facil', cost: null, hitUyu: null })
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
