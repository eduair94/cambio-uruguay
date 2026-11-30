import { describe, expect, it } from 'vitest'
import type { PublicCarMarketSnapshot, PublicCarValuation } from '../../utils/carsPublic'
import {
  CAR_VALUATION_MEASURED_ERROR,
  CAR_VALUATION_NEIGHBOUR_SPREAD,
  CAR_VALUATION_YEAR_STEP,
  carMarketPrice,
  carValuationMeasuredError,
  carValuationRowKey,
  carValuationVersions,
  carValuationYearlyLoss,
  carValuationYearOptions,
  carValuationYears,
  estimateCarValue,
} from '../../utils/carsValuation'

const market: PublicCarMarketSnapshot = {
  version: 1,
  slug: 'chevrolet-onix',
  brand: 'Chevrolet',
  model: 'Onix',
  brandSlug: 'chevrolet',
  modelSlug: 'onix',
  generatedAt: '2026-09-19T00:00:00.000Z',
  listings: 600,
  years: [
    {
      year: 2020,
      trim: null,
      engine: null,
      transmission: null,
      n: 56,
      sellers: 40,
      p25: 12_000,
      median: 13_490,
      p75: 14_500,
      kmMedian: 80_000,
    },
    {
      year: 2019,
      trim: null,
      engine: null,
      transmission: null,
      n: 3,
      sellers: 3,
      p25: 11_000,
      median: 11_500,
      p75: 12_000,
      kmMedian: 90_000,
    },
  ],
  rows: [
    {
      year: 2020,
      trim: 'Premier',
      engine: '1.0T',
      transmission: 'automatica',
      n: 8,
      sellers: 7,
      p25: 14_500,
      median: 15_200,
      p75: 15_900,
      kmMedian: 70_000,
    },
    {
      year: 2020,
      trim: 'Joy',
      engine: '1.0',
      transmission: 'manual',
      n: 4,
      sellers: 4,
      p25: 10_900,
      median: 11_200,
      p75: 11_600,
      kmMedian: 90_000,
    },
  ],
  guide: [],
  guideUpdatedAt: null,
}

const coefficients: PublicCarValuation = {
  km: { value: 0.016, cohorts: 358, p25: 0.011, p75: 0.022 },
  automatic: { value: 0.06, cohorts: 40, p25: 0.02, p75: 0.1 },
  automaticWithTrim: { value: 0.104, cohorts: 104, p25: 0.048, p75: 0.189 },
  diesel: { value: 0.485, cohorts: 17, p25: 0.308, p75: 0.629 },
  endings: [],
}

describe('estimateCarValue', () => {
  it('uses the model-year cohort and leaves its prices alone at its own median km', () => {
    const estimate = estimateCarValue(market, coefficients, {
      year: 2020,
      km: 80_000,
      rowKey: null,
    })!
    expect(estimate.basis).toBe('year')
    expect(estimate).toMatchObject({ low: 12_000, mid: 13_490, high: 14_500, kmFactor: 1 })
  })
  it('lowers the price for a car with more kilometres than its twins, and raises it for fewer', () => {
    const worn = estimateCarValue(market, coefficients, { year: 2020, km: 130_000, rowKey: null })!
    const fresh = estimateCarValue(market, coefficients, { year: 2020, km: 40_000, rowKey: null })!
    // 50.000 km más a 1,6 % cada 10.000: 0,984^5 ≈ 0,922.
    expect(worn.kmFactor).toBeCloseTo(0.922, 2)
    expect(worn.mid).toBeLessThan(13_490)
    expect(fresh.mid).toBeGreaterThan(13_490)
  })
  it('never stretches the km correction beyond a quarter of the price', () => {
    const extreme = estimateCarValue(market, coefficients, {
      year: 2020,
      km: 900_000,
      rowKey: null,
    })!
    expect(extreme.kmFactor).toBe(0.75)
    expect(extreme.kmCapped).toBe(true)
  })
  it('prefers the exact version when it has its own cohort', () => {
    const premier = carValuationRowKey({
      trim: 'Premier',
      engine: '1.0T',
      transmission: 'automatica',
    })
    const estimate = estimateCarValue(market, coefficients, {
      year: 2020,
      km: 70_000,
      rowKey: premier,
    })!
    expect(estimate.basis).toBe('version')
    expect(estimate.mid).toBe(15_200)
  })
  it('falls back to the year when the chosen version is too thin to trust', () => {
    const joy = carValuationRowKey({ trim: 'Joy', engine: '1.0', transmission: 'manual' })
    expect(
      estimateCarValue(market, coefficients, { year: 2020, km: null, rowKey: joy })!.basis
    ).toBe('year')
  })
  it('adds the neighbouring years to the few adverts of the year asked for', () => {
    // 2019 tiene 3 avisos: no alcanza solo. Se suman los 56 del 2020, llevados un año atrás y a
    // 90.000 km; los tres del propio 2019 entran con más peso por aviso (no hay que llevarlos).
    const estimate = estimateCarValue(market, coefficients, {
      year: 2019,
      km: 90_000,
      rowKey: null,
    })!
    const carry = 1 / (1 + CAR_VALUATION_YEAR_STEP)
    const km = 1 - 0.016
    const own = 3 / 1
    const next = 56 / 2
    const mean = (a: number, b: number) => (a * own + b * next) / (own + next)
    expect(estimate.basis).toBe('years')
    expect(estimate).toMatchObject({ window: 1, yearFrom: 2019, yearTo: 2020 })
    expect(estimate.mid).toBe(Math.round(mean(11_500, 13_490 * carry * km)))
    // La fila armada dice de cuántos avisos sale y a qué precio quedaron ANTES de los km.
    expect(estimate.row).toMatchObject({ year: 2019, n: 59, sellers: 43 })
    expect(estimate.row.median).toBe(Math.round(mean(11_500, 13_490 * carry)))
    expect(estimate.row.kmMedian).toBe(Math.round(mean(90_000, 80_000)))
    expect(estimate.kmFactor).toBeCloseTo(estimate.mid / estimate.row.median, 3)
    // El rango se ensancha: promediar cuartiles de otros años lo deja más angosto de lo que es.
    const centre = mean(11_500, 13_490 * carry * km)
    const edge = (ownEdge: number, nextEdge: number) =>
      Math.round(
        centre + (mean(ownEdge, nextEdge * carry * km) - centre) * CAR_VALUATION_NEIGHBOUR_SPREAD
      )
    expect(Math.abs(estimate.low - edge(11_000, 12_000))).toBeLessThanOrEqual(1)
    expect(Math.abs(estimate.high - edge(12_000, 14_500))).toBeLessThanOrEqual(1)
    expect(estimate.low).toBeLessThan(estimate.mid)
    expect(estimate.high).toBeGreaterThan(estimate.mid)
  })
  it('opens the window one year at a time until five adverts add up', () => {
    // Para 2018, a un año sólo está el 2019 con sus 3 avisos: no alcanza. A dos años entra el 2020.
    const estimate = estimateCarValue(market, coefficients, { year: 2018, km: null, rowKey: null })!
    expect(estimate).toMatchObject({ basis: 'years', window: 2, yearFrom: 2019, yearTo: 2020 })
    expect(estimate.row.n).toBe(59)
    // Tres avisos solos no son un precio: sin vecinos, no hay número.
    const lonely: PublicCarMarketSnapshot = { ...market, years: [market.years[1]!] }
    expect(
      estimateCarValue(lonely, coefficients, { year: 2019, km: null, rowKey: null })
    ).toBeNull()
  })
  it('weights neighbours by adverts and by closeness', () => {
    const two: PublicCarMarketSnapshot = {
      ...market,
      years: [
        { ...market.years[0]!, year: 2021, n: 10, median: 15_000, p25: 14_000, p75: 16_000 },
        { ...market.years[0]!, year: 2017, n: 30, median: 10_000, p25: 9_000, p75: 11_000 },
      ],
    }
    // Para 2020: el 2021 queda a un año (peso 10 / 2) y el 2017 a tres (peso 30 / 4). ±1 alcanza
    // con el 2021 solo: la ventana más chica que tiene muestra es la que manda.
    const near = estimateCarValue(two, null, { year: 2020, km: null, rowKey: null })!
    expect(near).toMatchObject({ window: 1, yearFrom: 2021, yearTo: 2021 })
    expect(near.row.n).toBe(10)
    // Para 2019 hay que abrir a ±2 (2021) y el 2017 entra también: los dos pesan.
    const both = estimateCarValue(two, null, { year: 2019, km: null, rowKey: null })!
    expect(both).toMatchObject({ window: 2, yearFrom: 2017, yearTo: 2021 })
    expect(both.row.n).toBe(40)
    const older = 10_000 * (1 + CAR_VALUATION_YEAR_STEP) ** 2
    const newer = 15_000 / (1 + CAR_VALUATION_YEAR_STEP) ** 2
    const weights = [30 / 3, 10 / 3]
    expect(both.mid).toBe(
      Math.round((older * weights[0]! + newer * weights[1]!) / (weights[0]! + weights[1]!))
    )
  })
  it('abstains when no year with adverts is within three years', () => {
    expect(
      estimateCarValue(market, coefficients, { year: 2016, km: 90_000, rowKey: null })
    ).toBeNull()
    expect(
      estimateCarValue(market, coefficients, { year: 2008, km: 90_000, rowKey: null })
    ).toBeNull()
  })
  it('says how far off each step has measured to be', () => {
    const own = estimateCarValue(market, coefficients, { year: 2020, km: null, rowKey: null })!
    const near = estimateCarValue(market, coefficients, { year: 2019, km: null, rowKey: null })!
    const far = estimateCarValue(market, coefficients, { year: 2023, km: null, rowKey: null })!
    expect(carValuationMeasuredError(own)).toBe(CAR_VALUATION_MEASURED_ERROR.year)
    expect(carValuationMeasuredError(near)).toBe(CAR_VALUATION_MEASURED_ERROR[1])
    expect(carValuationMeasuredError(far)).toBe(CAR_VALUATION_MEASURED_ERROR[3])
    // Cuanto más lejos el año, más margen: si no, el escalón no estaría ordenado.
    expect(CAR_VALUATION_MEASURED_ERROR.year).toBeLessThan(CAR_VALUATION_MEASURED_ERROR[1])
    expect(CAR_VALUATION_MEASURED_ERROR[1]).toBeLessThan(CAR_VALUATION_MEASURED_ERROR[2])
    expect(CAR_VALUATION_MEASURED_ERROR[2]).toBeLessThan(CAR_VALUATION_MEASURED_ERROR[3])
  })
  it('works without coefficients, just without the km correction', () => {
    const estimate = estimateCarValue(market, null, { year: 2020, km: 200_000, rowKey: null })!
    expect(estimate.kmFactor).toBe(1)
  })
})

describe('los años flacos del snapshot', () => {
  const thin = (year: number, n: number, median: number, kmMedian = 100_000) => ({
    year,
    trim: null,
    engine: null,
    transmission: null,
    n,
    sellers: n,
    p25: median - 300,
    median,
    p75: median + 300,
    kmMedian,
  })
  // Seis avisos repartidos en tres años: ninguna fila de cinco, y aun así hay con qué tasar.
  const spread: PublicCarMarketSnapshot = {
    ...market,
    years: [],
    thinYears: [thin(2020, 2, 11_000), thin(2019, 2, 10_000), thin(2018, 2, 9_000)],
  }

  it('answers for a model whose adverts are spread across years', () => {
    const estimate = estimateCarValue(spread, null, { year: 2019, km: null, rowKey: null })!
    expect(estimate).toMatchObject({ basis: 'years', window: 1, yearFrom: 2018, yearTo: 2020 })
    expect(estimate.row.n).toBe(6)
    // Los dos del 2019 pesan 2; los del 2018 y el 2020, 1 cada par, llevados al 2019.
    const up = 9_000 * (1 + CAR_VALUATION_YEAR_STEP)
    const down = 11_000 / (1 + CAR_VALUATION_YEAR_STEP)
    expect(estimate.mid).toBe(Math.round((10_000 * 2 + up + down) / 4))
  })

  it('still abstains when not even three years away five adverts add up', () => {
    expect(estimateCarValue(spread, null, { year: 2024, km: null, rowKey: null })).toBeNull()
    const four: PublicCarMarketSnapshot = { ...spread, thinYears: spread.thinYears!.slice(0, 2) }
    expect(estimateCarValue(four, null, { year: 2019, km: null, rowKey: null })).toBeNull()
  })

  it('never counts a year twice, and reads a snapshot without thin years as before', () => {
    const twice: PublicCarMarketSnapshot = {
      ...market,
      years: [thin(2020, 6, 11_000)],
      thinYears: [thin(2020, 4, 5_000), thin(2019, 1, 10_000)],
    }
    const estimate = estimateCarValue(twice, null, { year: 2019, km: null, rowKey: null })!
    // El 2020 entra una vez, con la fila de muestra propia: 6 + 1, no 6 + 4 + 1.
    expect(estimate.row.n).toBe(7)
    const { thinYears: _dropped, ...old } = spread
    expect(estimateCarValue(old, null, { year: 2019, km: null, rowKey: null })).toBeNull()
    expect(carValuationYearOptions(old, 2027)).toEqual([])
  })

  it('offers every year the pooled adverts can answer, and only those', () => {
    const options = carValuationYearOptions(spread, 2027)
    expect(options.every(option => !option.direct)).toBe(true)
    // 2021 junta 2 + 2 + 2 a tres años; 2022 sólo ve el 2020 y el 2019 (4): no se ofrece.
    expect(options.map(option => option.year)).toEqual([2021, 2020, 2019, 2018, 2017])
    for (const option of options) {
      expect(
        estimateCarValue(spread, null, { year: option.year, km: null, rowKey: null }),
        String(option.year)
      ).not.toBeNull()
    }
    for (const year of [2022, 2016]) {
      expect(estimateCarValue(spread, null, { year, km: null, rowKey: null })).toBeNull()
    }
  })
})

describe('carMarketPrice', () => {
  it('snaps to the endings the market itself uses', () => {
    expect(carMarketPrice(13_460)).toBe(13_500)
    expect(carMarketPrice(13_870)).toBe(13_900)
    expect(carMarketPrice(13_975)).toBe(13_990)
    expect(carMarketPrice(0)).toBe(0)
  })
})

describe('the selectors', () => {
  it('only offer years and versions that can carry a number', () => {
    expect(carValuationYears(market)).toEqual([2020])
    expect(carValuationVersions(market, 2020).map(row => row.trim)).toEqual(['Premier'])
  })
  it('offers every year the ladder can answer, and says which ones lean on their neighbours', () => {
    // Sólo 2020 tiene muestra propia: se puede pedir de 2017 a 2023, y nunca más allá de `maxYear`.
    expect(carValuationYearOptions(market, 2027)).toEqual([
      { year: 2023, direct: false },
      { year: 2022, direct: false },
      { year: 2021, direct: false },
      { year: 2020, direct: true },
      { year: 2019, direct: false },
      { year: 2018, direct: false },
      { year: 2017, direct: false },
    ])
    expect(carValuationYearOptions(market, 2021).map(option => option.year)).toEqual([
      2021, 2020, 2019, 2018, 2017,
    ])
    // Todo año que se ofrece tiene respuesta: si no, el selector prometería lo que el tasador no da.
    for (const option of carValuationYearOptions(market, 2027)) {
      const estimate = estimateCarValue(market, coefficients, {
        year: option.year,
        km: null,
        rowKey: null,
      })
      expect(estimate, String(option.year)).not.toBeNull()
      expect(estimate!.basis === 'years').toBe(!option.direct)
    }
    expect(carValuationYearOptions({ ...market, years: [] }, 2027)).toEqual([])
  })
  it('turns the yearly drop into dollars', () => {
    expect(carValuationYearlyLoss(13_490, 0.05)).toBe(675)
    expect(carValuationYearlyLoss(13_490, null)).toBeNull()
  })
})
