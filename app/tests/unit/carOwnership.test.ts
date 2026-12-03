import { describe, expect, it } from 'vitest'
import {
  carInspectionDue,
  carInsuranceAnswerOf,
  carInsuranceBand,
  carInsuranceFuelNote,
  carInsuranceSummary,
  carMonthlyCost,
  carOwnershipRow,
  carPatenteFromMarket,
  carPatenteShortSource,
  formatCarPatente,
} from '../../utils/carOwnership'
import {
  carCostField,
  carsFilterChips,
  carsMatch,
  carsQueryParams,
  carsQueryWithout,
  carsSort,
  carsSortField,
  normalizeCarsQuery,
} from '../../utils/cars'

const ownership = {
  patente: { annualUyu: 43_290, basis: 'model_year' as const, adverts: 6, sellers: 5 },
  monthly: { soa12: 13_656, total12: 16_573 },
}

describe('filtros y orden por costo de tenerlo', () => {
  it('el seguro arranca apagado y con 12.000 km: no viajan en la URL', () => {
    const query = normalizeCarsQuery({})
    expect(query).toMatchObject({
      costKm: 12_000,
      cover: 'soa',
      costMax: null,
      patenteMax: null,
    })
    expect(carsQueryParams(query)).toEqual({})
  })

  it('filtra por el costo de ESOS kilómetros y ESA cobertura', () => {
    const query = normalizeCarsQuery({
      costMax: '14.000',
      patenteMax: '30000',
      costKm: '20000',
      cover: 'total',
      sort: 'cost_asc',
    })
    const match = carsMatch(query, new Date('2026-12-02T00:00:00Z'), 4)
    expect(match['ownership.monthly.total20']).toEqual({ $lte: 14_000 })
    expect(match['ownership.patente.annualUyu']).toEqual({ $lte: 30_000 })
    expect(carsSort(query)).toEqual({ 'ownership.monthly.total20': 1, priceUsd: 1, key: 1 })
    expect(carsSortField(query)).toBe(carCostField(query))
    expect(carsSort(normalizeCarsQuery({ sort: 'patente_asc' }))).toEqual({
      'ownership.patente.annualUyu': 1,
      priceUsd: 1,
      key: 1,
    })
    expect(carsFilterChips(query).map(chip => chip.label)).toEqual([
      'Hasta $ 14.000 por mes',
      'Patente hasta $ 30.000',
      'Con todo riesgo',
      '20.000 km por año',
    ])
    expect(carsQueryWithout(query, ['cover'])).toMatchObject({ cover: 'soa', costMax: 14_000 })
  })

  it('un valor que no es de la lista vuelve al de fábrica', () => {
    expect(normalizeCarsQuery({ costKm: '15000', cover: 'mitad' })).toMatchObject({
      costKm: 12_000,
      cover: 'soa',
    })
  })
})

describe('la fila pública', () => {
  it('se rearma campo por campo', () => {
    expect(
      carOwnershipRow({ ...ownership, monthly: { ...ownership.monthly, otra: 1, soa8: 'x' } })
    ).toEqual(ownership)
    expect(carOwnershipRow({ patente: { annualUyu: 10, basis: 'inventada' } })).toBeNull()
    expect(carOwnershipRow(null)).toBeNull()
    expect(carOwnershipRow({ patente: ownership.patente })?.monthly).toBeNull()
  })

  it('una cobertura sin rango no da un número', () => {
    expect(carMonthlyCost(ownership)).toBe(13_656)
    expect(carMonthlyCost(ownership, { km: 12_000, cover: 'terceros' })).toBeNull()
    expect(carMonthlyCost(null)).toBeNull()
  })

  it('sólo lo estimado lleva ≈', () => {
    expect(formatCarPatente(ownership.patente)).toBe('$ 43.290')
    expect(carPatenteShortSource(ownership.patente)).toBe('según 6 avisos')
    expect(formatCarPatente({ ...ownership.patente, basis: 'price' })).toBe('≈ $ 43.290')
  })
})

describe('tasador y seguro', () => {
  it('la patente del modelo y año no mezcla eléctricos', () => {
    const market = {
      patentes: [
        {
          year: 2022,
          electric: false,
          medianUyu: 43_290,
          minUyu: 40_000,
          maxUyu: 45_549,
          adverts: 6,
          sellers: 5,
        },
      ],
    }
    expect(carPatenteFromMarket(market, 2022, false)?.annualUyu).toBe(43_290)
    expect(carPatenteFromMarket(market, 2022, true)).toBeNull()
    expect(carPatenteFromMarket(null, 2022, false)).toBeNull()
  })

  it('elige la franja por el precio del auto', () => {
    const band = { p25: 1, median: 2, p75: 3, adverts: 20 }
    const costs = {
      patenteFactor: 1.14,
      patenteAdverts: 0,
      patenteSellers: 0,
      insuranceTotal: [
        { ...band, maxUsd: 9_000 },
        { ...band, maxUsd: null, median: 9 },
      ],
      insuranceTerceros: null,
      insuranceAdverts: 0,
    }
    expect(carInsuranceBand(costs, 8_999)?.median).toBe(2)
    expect(carInsuranceBand(costs, 9_000)?.median).toBe(9)
    expect(carInsuranceBand(null, 9_000)).toBeNull()
  })

  it('ajusta la franja al combustible sólo si hay muestra de ese combustible', () => {
    const own = { factor: 0.89, adverts: 21, sellers: 9 }
    const costs = {
      patenteFactor: 1.14,
      patenteAdverts: 0,
      patenteSellers: 0,
      insuranceTotal: [{ maxUsd: null, p25: 35_000, median: 43_050, p75: 60_000, adverts: 15 }],
      insuranceTerceros: null,
      insuranceFuel: { electrico: own, hibrido: { factor: 1, adverts: 18, sellers: 8 } },
      insuranceAdverts: 0,
    }
    expect(carInsuranceBand(costs, 28_900, 'nafta')).toEqual(costs.insuranceTotal[0])
    const electric = carInsuranceBand(costs, 28_900, 'electrico')
    expect(electric).toMatchObject({ p25: 31_200, median: 38_300, p75: 53_400, fuel: own })
    expect(carInsuranceFuelNote(electric, 'electrico')).toBe(
      '21 avisos uruguayos de eléctricos, de 9 vendedores, declaran 11 % menos que uno a nafta de este precio.'
    )
    const hybrid = carInsuranceBand(costs, 28_900, 'hibrido')
    expect(hybrid?.median).toBe(43_100)
    expect(carInsuranceFuelNote(hybrid, 'hibrido')).toContain('declaran lo mismo que uno a nafta')
    expect(carInsuranceFuelNote(costs.insuranceTotal[0], 'nafta')).toBeNull()
  })

  it('la respuesta de un lector se valida entera', () => {
    const input = {
      marketSlug: 'nissan-kicks',
      year: 2022,
      cover: 'total',
      insurer: 'BSE',
      department: 'Montevideo',
      annualUyu: '$ 35.000',
      clientId: 'abcdef123456',
    }
    expect(carInsuranceAnswerOf(input, ['Montevideo'], 2026)).toEqual({
      ...input,
      annualUyu: 35_000,
    })
    for (const [field, value, error] of [
      ['marketSlug', '../x', 'model'],
      ['year', 2040, 'year'],
      ['cover', 'x', 'cover'],
      ['insurer', 'Mi primo', 'insurer'],
      ['annualUyu', '350', 'amount'],
      ['clientId', '', 'client'],
    ] as const)
      expect(carInsuranceAnswerOf({ ...input, [field]: value }, [], 2026)).toEqual({ error })
  })

  it('el rango aparece recién con cinco respuestas', () => {
    const answers = [30, 32, 35, 40, 60].map(value => ({
      cover: 'total',
      annualUyu: value * 1_000,
    }))
    expect(carInsuranceSummary(answers.slice(1))).toEqual([])
    expect(carInsuranceSummary(answers)).toEqual([
      { cover: 'total', n: 5, p25: 32_000, median: 35_000, p75: 40_000 },
    ])
  })
})

describe('inspección técnica de Montevideo', () => {
  it.each([
    [2022, 2027, 'cada 3 años'],
    [2018, 2026, 'cada 3 años'],
    [2017, 2028, 'cada 3 años'],
    [2010, null, 'cada 2 años'],
    [1998, null, 'todos los años'],
  ] as const)('modelo %i', (model, year, every) => {
    expect(carInspectionDue(model, 2026)).toEqual({ year, every })
  })
})
