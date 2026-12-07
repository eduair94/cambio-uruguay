import { describe, expect, it } from 'vitest'
import {
  carComparisonRows,
  similarCarFilters,
  sortCarComparison,
} from '../../utils/carComparisonRows'
import { CAR_COMPARISON_MESSAGES } from '../../utils/carComparisonMessages'
import {
  bestCompareIndexes,
  compareCellText,
  groupCompareRows,
  isEmptyCompareRow,
  isSameCompareRow,
  type CompareRow,
} from '../../utils/compareTable'
import type { PublicCarListing } from '../../utils/carsPublic'

const car = (over: Partial<PublicCarListing>): PublicCarListing =>
  ({
    key: 'carone-1',
    sourceName: 'Car One',
    title: 'Auto',
    year: 2018,
    km: 60_000,
    price: 12_000,
    listedPrice: null,
    currency: 'USD',
    priceUsd: 12_000,
    priceConverted: false,
    currencyInferred: false,
    transmission: 'manual',
    fuel: 'nafta',
    fuelEconomy: null,
    body: null,
    doors: null,
    dimensions: null,
    engine: null,
    trim: null,
    department: 'Montevideo',
    neighborhood: null,
    permalink: 'https://carone.com.uy/1',
    lastSeen: '2026-12-03T10:00:00Z',
    flags: [],
    risks: [],
    specs: null,
    ...over,
  }) as PublicCarListing
const entries = (...cars: PublicCarListing[]) => cars.map(item => ({ car: item, stale: false }))
const t = (key: string) => key
const row = (rows: CompareRow[], key: string) => rows.find(item => item.key === key)!

describe('filas de una comparación', () => {
  it('el mejor existe sólo si se saben todos los valores y no son iguales', () => {
    expect(bestCompareIndexes([3, 1, 2], 'min')).toEqual([1])
    expect(bestCompareIndexes([3, 1, 3], 'max')).toEqual([0, 2])
    expect(bestCompareIndexes([3, null], 'min')).toEqual([])
    expect(bestCompareIndexes([2, 2], 'min')).toEqual([])
    expect(bestCompareIndexes([2], 'min')).toEqual([])
  })

  it('distingue la fila vacía, la igual y la que falta en uno', () => {
    const of = (...cells: CompareRow['cells']): CompareRow => ({
      key: 'x',
      label: 'x',
      cells,
      best: [],
    })
    expect(isEmptyCompareRow(of(null, null))).toBe(true)
    expect(isSameCompareRow(of('Sí', { value: 'Sí', note: 'otra nota' }))).toBe(true)
    expect(isSameCompareRow(of('Sí', null))).toBe(false)
  })

  it('agrupa las filas seguidas bajo un solo título', () => {
    const rows = carComparisonRows(entries(car({}), car({})), t, 'distance')
    expect(groupCompareRows(rows).map(group => group.label)).toEqual([
      'groupPrice',
      'groupCar',
      'groupSafety',
      'groupAdvert',
    ])
  })
})

describe('comparación de avisos de autos', () => {
  it('marca el precio más bajo, el más nuevo y el de menos kilómetros', () => {
    const rows = carComparisonRows(
      entries(car({ year: 2020 }), car({ priceUsd: 9_000, price: 9_000, km: 90_000 })),
      t,
      'distance'
    )
    expect(row(rows, 'price').best).toEqual([1])
    expect(row(rows, 'year').best).toEqual([0])
    expect(row(rows, 'km').best).toEqual([0])
  })

  it('la aclaración del costo por mes va una vez, en el rótulo', () => {
    const ownership = { monthly: { soa12: 11_484 }, patente: { annualUyu: 1 } } as never
    const monthly = row(
      carComparisonRows(entries(car({ ownership }), car({ ownership })), t, 'distance'),
      'monthly'
    )
    expect(monthly.note).toBe('monthlyNote')
    expect(monthly.cells).toEqual(['≈ $ 11.484', '≈ $ 11.484'])
  })

  it('no premia un precio con la moneda estimada ni una entrega', () => {
    for (const doubtful of [{ currencyInferred: true }, { flags: ['financing' as const] }])
      expect(
        row(
          carComparisonRows(entries(car({}), car({ priceUsd: 2_500, ...doubtful })), t, 'distance'),
          'price'
        ).best
      ).toEqual([])
  })

  it('el consumo sale en la unidad elegida y no se compara con un eléctrico', () => {
    const economy = { litersPer100Km: 5, basis: 'advert' } as PublicCarListing['fuelEconomy']
    const other = { litersPer100Km: 8, basis: 'model' } as PublicCarListing['fuelEconomy']
    const pair = entries(car({ fuelEconomy: economy }), car({ fuelEconomy: other }))
    const consumption = row(carComparisonRows(pair, t, 'distance'), 'consumption')
    expect(consumption.cells.map(compareCellText)).toEqual(['20,0 km/L', '≈ 12,5 km/L'])
    // Uno lo declara el aviso y el otro es una estimación: no se premia a ninguno.
    expect(consumption.best).toEqual([])
    const declared = entries(
      car({ fuelEconomy: economy }),
      car({ fuelEconomy: { ...economy!, litersPer100Km: 8 } })
    )
    expect(row(carComparisonRows(declared, t, 'distance'), 'consumption').best).toEqual([0])
    const electric = entries(car({ fuelEconomy: economy }), car({ fuel: 'electrico' }))
    expect(row(carComparisonRows(electric, t, 'per100'), 'consumption').best).toEqual([])
  })

  it('ordena las columnas y deja al final lo que no se sabe', () => {
    const list = entries(
      car({ key: 'a', km: null, priceUsd: 5_000, currencyInferred: true }),
      car({ key: 'b', km: 80_000, priceUsd: 9_000, year: 2015 }),
      car({ key: 'c', km: 20_000, priceUsd: 15_000, year: 2022 })
    )
    const order = (sort: Parameters<typeof sortCarComparison>[1]) =>
      sortCarComparison(list, sort)
        .map(entry => entry.car.key)
        .join('')
    expect(order('added')).toBe('abc')
    expect(order('price')).toBe('bca')
    expect(order('km')).toBe('cba')
    expect(order('year')).toBe('cab')
    expect(order('monthly')).toBe('abc')
  })

  it('«Parecidos» busca la misma carrocería a un 20 % de precio', () => {
    expect(
      similarCarFilters({ priceUsd: 12_490, body: { type: 'hatchback', basis: 'model' } as never })
    ).toEqual({ priceMin: '10000', priceMax: '15000', body: 'hatchback' })
    expect(similarCarFilters({ priceUsd: 10_000, body: null })).toEqual({
      priceMin: '8000',
      priceMax: '12000',
    })
  })

  it('cada fila y cada grupo tiene su rótulo en los tres idiomas', () => {
    const rows = carComparisonRows(entries(car({ priceConverted: true }), car({})), t, 'distance')
    for (const messages of Object.values(CAR_COMPARISON_MESSAGES))
      for (const item of rows)
        for (const key of [item.label, item.group!]) expect(messages, key).toHaveProperty(key)
  })
})
