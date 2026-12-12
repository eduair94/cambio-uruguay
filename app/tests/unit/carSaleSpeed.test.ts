import { describe, expect, it } from 'vitest'
import {
  CAR_SALE_SPEEDS,
  CAR_SALE_SPEED_LABELS,
  carMarketSaleSentence,
  carSaleSpeedRow,
  carSaleSpeedSentence,
} from '../../utils/carSaleSpeed'
import {
  carsFilterChips,
  carsMatch,
  carsQueryParams,
  carsSort,
  carsSortField,
  normalizeCarsQuery,
  CAR_TRACKED_VALUES,
} from '../../utils/cars'

describe('carSaleSpeedRow', () => {
  it('keeps a well-formed estimate', () => {
    expect(carSaleSpeedRow({ tier: 'fast', share: 0.41, basis: 'model', adverts: 312 })).toEqual({
      tier: 'fast',
      share: 0.41,
      basis: 'model',
      adverts: 312,
    })
  })
  it('drops anything the job could not have written', () => {
    expect(carSaleSpeedRow(null)).toBeNull()
    expect(carSaleSpeedRow({ tier: 'rapida', share: 0.4, basis: 'model', adverts: 1 })).toBeNull()
    expect(carSaleSpeedRow({ tier: 'fast', share: 1.4, basis: 'model', adverts: 1 })).toBeNull()
    expect(carSaleSpeedRow({ tier: 'fast', share: 0.4, basis: 'market', adverts: 1 })).toBeNull()
  })
})

describe('carSaleSpeedSentence', () => {
  it('says how many of ten similar cars leave within four weeks, never a number of days', () => {
    const sentence = carSaleSpeedSentence({
      tier: 'fast',
      share: 0.41,
      basis: 'model',
      adverts: 312,
    })
    expect(sentence).toContain('4 de cada 10')
    expect(sentence).toContain('4 semanas')
    expect(sentence).not.toMatch(/\d+ días/)
  })
  it('names the brand when the model had too few adverts', () => {
    expect(
      carSaleSpeedSentence({ tier: 'normal', share: 0.27, basis: 'brand', adverts: 90 })
    ).toContain('su marca')
  })
  it('does not round a small share down to zero', () => {
    expect(
      carSaleSpeedSentence({ tier: 'slow', share: 0.04, basis: 'model', adverts: 60 })
    ).toContain('menos de 1 de cada 10')
  })
})

describe('the directory filter and sort', () => {
  it('reads the speeds from the URL, in a fixed order, and ignores unknown ones', () => {
    const query = normalizeCarsQuery({ sale: 'slow,fast,turbo' })
    expect(query.sale).toEqual(['fast', 'slow'])
    expect(carsQueryParams(query).sale).toBe('fast,slow')
  })
  it('filters on the tier, so a car without an estimate never matches', () => {
    const match = carsMatch(normalizeCarsQuery({ sale: 'fast' }), new Date(), 2)
    expect(match['saleSpeed.tier']).toEqual({ $in: ['fast'] })
  })
  it('sorts the fastest first and leaves out the cars without an estimate', () => {
    const query = normalizeCarsQuery({ sort: 'sale_fast' })
    expect(carsSortField(query)).toBe('saleSpeed.share')
    expect(carsSort(query)).toEqual({ 'saleSpeed.share': -1, priceUsd: 1, key: 1 })
  })
  it('shows the filter as a chip and lets analytics name its values', () => {
    const chips = carsFilterChips(normalizeCarsQuery({ sale: 'fast,normal' }))
    expect(chips.find(chip => chip.key === 'sale')?.label).toBe('Venta rápida o normal')
    expect(CAR_TRACKED_VALUES.sale).toEqual(CAR_SALE_SPEEDS)
    expect(Object.keys(CAR_SALE_SPEED_LABELS)).toEqual([...CAR_SALE_SPEEDS])
  })
})

describe('carMarketSaleSentence', () => {
  it('never repeats the old median life, which was Mercado Libre expiring the advert', () => {
    const stored = { measurable: true, historyDays: 86, retired: 29_013, medianDays: 30, note: '' }
    expect(carMarketSaleSentence(stored)).toBeNull()
  })
  it('says how many adverts leave before four weeks, and why it is not counted in days', () => {
    const sentence = carMarketSaleSentence({
      measurable: true,
      historyDays: 86,
      retired: 29_013,
      medianDays: null,
      note: '',
      earlyShare: 0.28,
      earlyDays: 27,
      observed: 26_250,
    })
    expect(sentence).toContain('3 de cada 10')
    expect(sentence).toContain('4 semanas')
    expect(sentence).toContain('vencimiento')
  })
})
