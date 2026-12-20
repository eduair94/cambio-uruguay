import { describe, expect, it } from 'vitest'
import {
  axisLabel,
  coveredMonths,
  otherSeriesQuotes,
  parsePeriod,
  partialStart,
  periodChoices,
  seriesStats,
  seriesTypes,
} from '../../utils/rateSeries'

const row = (day: string, type: string, buy: number, sell: number) => ({
  date: `${day}T03:00:00.000Z`,
  type,
  buy,
  sell,
})
const NOW = new Date('2026-12-03T15:00:00Z')

describe('seriesTypes', () => {
  it('pone el precio de mostrador primero, venga como venga', () => {
    expect(
      seriesTypes([row('2026-12-03', 'EBROU', 40, 41), row('2026-12-03', '', 39, 42)])
    ).toEqual(['', 'EBROU'])
    expect(seriesTypes([row('2026-12-03', 'EBROU', 40, 41)])).toEqual(['EBROU'])
    expect(seriesTypes([])).toEqual([])
  })
})

describe('otherSeriesQuotes', () => {
  const rows = [
    row('2026-12-02', '', 39, 42),
    row('2026-12-02', 'EBROU', 39.5, 41.5),
    row('2026-12-03', 'EBROU', 40, 41),
    row('2026-12-03', '', 39.2, 42.2),
  ]

  it('da el otro precio de la casa con su última fila', () => {
    expect(otherSeriesQuotes(rows, '')).toEqual([
      { type: 'EBROU', buy: 40, sell: 41, date: '2026-12-03T03:00:00.000Z' },
    ])
    expect(otherSeriesQuotes(rows, 'EBROU')).toEqual([
      { type: '', buy: 39.2, sell: 42.2, date: '2026-12-03T03:00:00.000Z' },
    ])
  })

  it('calla un precio que no es del mismo día que el que se mira', () => {
    const stale = [row('2026-12-01', 'EBROU', 40, 41), row('2026-12-03', '', 39, 42)]
    expect(otherSeriesQuotes(stale, '')).toEqual([])
    expect(otherSeriesQuotes(stale, 'EBROU')).toEqual([])
  })

  it('calla una fila sin las dos puntas, una casa de un solo precio y un tipo que no existe', () => {
    expect(
      otherSeriesQuotes([row('2026-12-03', '', 39, 42), row('2026-12-03', 'EBROU', 0, 41)], '')
    ).toEqual([])
    expect(otherSeriesQuotes([row('2026-12-03', '', 39, 42)], '')).toEqual([])
    expect(otherSeriesQuotes(rows, 'TRANSFERENCIA')).toEqual([])
    expect(otherSeriesQuotes([], '')).toEqual([])
  })
})

describe('seriesStats', () => {
  it('compara la primera fila con la última de la serie que recibe', () => {
    const stats = seriesStats([
      row('2026-06-03', '', 39.15, 41.55),
      row('2026-09-01', '', 38.9, 41.25),
      row('2026-12-03', '', 39.75, 42.15),
    ])!
    expect(stats.sell!.change).toBeCloseTo(1.444, 3)
    expect(stats.sell).toMatchObject({ min: 41.25, max: 42.15, current: 42.15 })
    expect(stats).toMatchObject({ count: 3, start: '2026-06-03T03:00:00.000Z' })
  })

  it('un cero no es un precio, y sin precios no hay cifras', () => {
    const stats = seriesStats([row('2026-06-03', '', 0, 41), row('2026-12-03', '', 0, 42)])!
    expect(stats.buy).toBeNull()
    expect(stats.sell!.current).toBe(42)
    expect(seriesStats([])).toBeNull()
  })
})

describe('períodos', () => {
  it('acepta los de los enlaces viejos y rechaza el resto', () => {
    expect(['1', '3', '6', '12', '24', '60'].map(parsePeriod)).toEqual([1, 3, 6, 12, 24, 60])
    expect([undefined, null, '', 'abc', '7', ['6', '3']].map(parsePeriod)).toEqual(
      Array(6).fill(null)
    )
  })

  it('ofrece cuatro, y suma el viejo sólo mientras está elegido', () => {
    expect(periodChoices(6)).toEqual([1, 6, 12, 60])
    expect(periodChoices(24)).toEqual([1, 6, 12, 24, 60])
  })

  it('dice la fecha de arranque cuando la serie no cubre lo pedido', () => {
    expect(partialStart([row('2026-06-03', '', 39, 41)], 6, NOW)).toBeNull()
    // cambio_nonica, medido el 3/12/2026: la serie arranca un mes después del pedido.
    expect(partialStart([row('2026-07-08', '', 39, 41)], 6, NOW)).toBe('2026-07-08T03:00:00.000Z')
    expect(partialStart([row('2022-12-28', '', 39, 41)], 60, NOW)).toBe('2022-12-28T03:00:00.000Z')
  })

  it('«Todo» dice los meses que hay, no 60', () => {
    expect(coveredMonths([row('2022-12-28', '', 39, 41)], 60, NOW)).toBe(47)
    expect(coveredMonths([row('2026-07-08', '', 39, 41)], 6, NOW)).toBe(6)
    expect(coveredMonths([], 60, NOW)).toBe(60)
  })

  it('la etiqueta del eje acompaña al período', () => {
    const iso = '2026-07-08T03:00:00.000Z'
    expect(axisLabel(iso, 1, 'es-UY')).toBe('8/7')
    expect(axisLabel(iso, 6, 'es-UY')).toBe('jul')
    expect(axisLabel(iso, 60, 'es-UY')).toContain('26')
  })
})
