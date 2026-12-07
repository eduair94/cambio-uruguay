import { describe, expect, it } from 'vitest'
import {
  annualReturn,
  DEFAULT_ASSUMPTIONS,
  expensesInUsd,
  publicRentability,
  publicYieldSnapshot,
  RENTABILITY_PROJECTION,
  seasonReturn,
} from '../../utils/propertyRentability'
import { propertyRentabilityMessages } from '../../utils/propertyRentabilityMessages'
import { normalizePropertySalesQuery, propertySalesQueryToParams } from '../../utils/propertySales'
import { propertySalesStages, propertySalesSort } from '../../utils/propertySalesQuery'
import {
  propertySaleSummaryProjection,
  publicPropertySaleSummary,
} from '../../server/utils/propertySalesPublic'

const stored = {
  version: 1,
  priceUsd: 200_000,
  usdUyu: 40,
  annual: {
    rentUsd: 1000,
    q25Usd: 900,
    q75Usd: 1150,
    n: 12,
    scope: 'barrio',
    sizeAdjusted: true,
    summerMarket: true,
    grossPct: 6,
  },
  season: {
    januaryUsd: 8000,
    q25Usd: 7000,
    q75Usd: 9500,
    n: 9,
    scope: 'barrio',
    januaryPct: 4,
    januaries: 25,
    februaryUsd: 5000,
    reveillonUsd: null,
  },
  pricePosition: 'premium',
}

describe('publicRentability', () => {
  it('rebuilds the estimate field by field and drops private extras', () => {
    const result = publicRentability({
      ...stored,
      cohortKey: 'b|private',
      annual: { ...stored.annual, sellers: ['x'] },
    })
    expect(result).toEqual(stored)
    expect(JSON.stringify(result)).not.toContain('private')
  })
  it('returns null for malformed or empty estimates, never a guess', () => {
    expect(publicRentability(null)).toBeNull()
    expect(publicRentability({ ...stored, version: 2 })).toBeNull()
    expect(publicRentability({ ...stored, annual: null, season: null })).toBeNull()
    expect(
      publicRentability({ ...stored, annual: { ...stored.annual, grossPct: 'NaN' } })?.annual
    ).toBeNull()
    expect(
      publicRentability({ ...stored, season: { ...stored.season, scope: 'departamento' } })?.season
    ).toBeNull()
    expect(publicRentability({ ...stored, pricePosition: 'cheap' })?.pricePosition).toBeNull()
  })
  it('travels in the public summary through dotted projection keys only', () => {
    for (const key of Object.keys(RENTABILITY_PROJECTION)) {
      expect(propertySaleSummaryProjection).toHaveProperty([key])
    }
    expect(propertySaleSummaryProjection).not.toHaveProperty(['rentability'])
    const summary = publicPropertySaleSummary({
      key: 'infocasas-1',
      id: 'sale:infocasas:1',
      source: 'infocasas',
      listingId: 'infocasas:1',
      url: 'https://www.infocasas.com.uy/x/1',
      title: 'Apartamento',
      sellerName: 'Inmobiliaria',
      department: 'Montevideo',
      locality: 'Montevideo',
      neighborhood: 'Pocitos',
      propertyType: 'apartamento',
      price: { amount: 200000, currency: 'USD' },
      areas: {},
      lastSeen: '2026-12-06T00:00:00.000Z',
      rentability: { ...stored, internal: true },
    } as never)
    expect(summary.rentability).toEqual(stored)
  })
})

describe('annualReturn', () => {
  const base = {
    priceUsd: 200_000,
    monthlyRentUsd: 1000,
    purchaseCostsPct: 8,
    vacancyMonths: 1,
    adminPct: 0,
    expensesUsd: 100,
    propertyTaxesUsd: 400,
    maintenancePct: 0.5,
    taxMode: 'withholding' as const,
  }
  it('collects 11 months, pays expenses only while empty and withholds 10.5 % of the rent', () => {
    const result = annualReturn(base)
    expect(result.grossIncomeUsd).toBe(11_000)
    expect(result.costsUsd).toBe(100 + 400 + 1000)
    expect(result.taxUsd).toBe(1155)
    expect(result.netIncomeUsd).toBe(11_000 - 1500 - 1155)
    expect(result.invested).toBe(216_000)
    expect(result.netPct).toBeCloseTo((100 * 8345) / 216_000, 6)
    expect(result.paybackYears).toBeCloseTo(216_000 / 8345, 6)
  })
  it('taxes 12 % of the rent minus the deductible items, and nothing when exempt', () => {
    expect(annualReturn({ ...base, taxMode: 'net', adminPct: 6 }).taxUsd).toBe(
      Math.round((11_000 - 660 - 400) * 0.12)
    )
    expect(annualReturn({ ...base, taxMode: 'exempt' }).taxUsd).toBe(0)
  })
  it('never recovers when the costs exceed the rent', () => {
    expect(annualReturn({ ...base, monthlyRentUsd: 50 }).paybackYears).toBeNull()
  })
  it('clamps impossible inputs', () => {
    expect(annualReturn({ ...base, vacancyMonths: 40 }).grossIncomeUsd).toBe(0)
    expect(annualReturn({ ...base, monthlyRentUsd: -10 }).grossIncomeUsd).toBe(0)
  })
})

describe('seasonReturn', () => {
  const base = {
    priceUsd: 200_000,
    januaryUsd: 8000,
    februaryUsd: 0,
    purchaseCostsPct: 8,
    commissionPct: 10,
    expensesUsd: 333,
    propertyTaxesUsd: 1200,
    maintenancePct: 0.5,
    taxMode: 'net' as const,
  }
  it('pays common expenses all year and deducts contribución only pro rata', () => {
    const result = seasonReturn(base)
    expect(result.grossIncomeUsd).toBe(8000)
    expect(result.costsUsd).toBe(800 + 333 * 12 + 1200 + 1000)
    expect(result.taxUsd).toBe(Math.round((8000 - 800 - 100) * 0.12))
    expect(result.grossPct).toBe(4)
  })
  it('adds February when the reader rents it too', () => {
    const result = seasonReturn({ ...base, februaryUsd: 5000 })
    expect(result.grossIncomeUsd).toBe(13_000)
    expect(result.taxUsd).toBe(Math.round((13_000 - 1300 - 200) * 0.12))
  })
})

describe('expensesInUsd and defaults', () => {
  it('converts the advert figure and keeps unknown as null', () => {
    expect(expensesInUsd({ amount: 8000, currency: 'UYU' }, 40)).toBe(200)
    expect(expensesInUsd({ amount: 150, currency: 'USD' }, 40)).toBe(150)
    expect(expensesInUsd(null, 40)).toBeNull()
    expect(DEFAULT_ASSUMPTIONS.purchaseCostsPct).toBe(8)
  })
  it('has the same messages in every language', () => {
    const keys = Object.keys(propertyRentabilityMessages.es).sort()
    expect(Object.keys(propertyRentabilityMessages.en).sort()).toEqual(keys)
    expect(Object.keys(propertyRentabilityMessages.pt).sort()).toEqual(keys)
  })
})

describe('yield filter and sorts', () => {
  it('round trips the minimum yield and the yield sorts', () => {
    const query = normalizePropertySalesQuery({ minYield: '6', sort: 'yield_desc' })
    expect(query).toMatchObject({ minYield: 6, sort: 'yield_desc' })
    expect(normalizePropertySalesQuery(propertySalesQueryToParams(query))).toEqual(query)
    expect(normalizePropertySalesQuery({ minYield: '90' }).minYield).toBe(20)
    expect(normalizePropertySalesQuery({ minYield: '0' }).minYield).toBeNull()
    expect(normalizePropertySalesQuery({ minYield: { $gt: 0 } }).minYield).toBeNull()
  })
  it('filters and sorts on the stored estimate only', () => {
    const stages = JSON.stringify(
      propertySalesStages(normalizePropertySalesQuery({ minYield: 6 }), 40)
    )
    expect(stages).toContain('"rentability.annual.grossPct":{"$gte":6}')
    expect(propertySalesSort(normalizePropertySalesQuery({ sort: 'yield_desc' }))).toMatchObject({
      'rentability.annual.grossPct': -1,
    })
    expect(
      JSON.stringify(propertySalesStages(normalizePropertySalesQuery({ sort: 'season_desc' }), 40))
    ).toContain('"rentability.season.januaryPct":{"$type":"number"}')
  })
})

describe('publicYieldSnapshot', () => {
  const zone = {
    department: 'Maldonado',
    locality: 'Punta del Este',
    neighborhood: 'La Barra',
    propertyType: 'apartamento',
    bedrooms: 2,
    saleN: 30,
    saleMedianUsd: 250_000,
  }
  it('rebuilds zones and validation and drops malformed rows', () => {
    const result = publicYieldSnapshot({
      key: 'uy',
      version: 1,
      generatedAt: '2026-12-06T10:00:00.000Z',
      seasonalReadAt: null,
      inputs: { sales: 9, annualRentals: 9, seasonalRentals: 9 },
      annualZones: [
        { ...zone, rentN: 12, rentMedianUsd: 1200, grossPct: 5.8, private: 'x' },
        { ...zone, rentN: 12, rentMedianUsd: -1, grossPct: 5.8 },
      ],
      seasonZones: [
        { ...zone, seasonN: 9, januaryMedianUsd: 10_000, januaryPct: 4, januaries: 25 },
      ],
      validation: [
        { id: 'pde-january', label: 'PDE', reportedPct: 4, ourPct: null, saleN: 0, rentN: 0 },
      ],
      coverage: { withAnnual: 100, withSeason: 40 },
    })!
    expect(result.annualZones).toHaveLength(1)
    expect(result.annualZones[0]).not.toHaveProperty('private')
    expect(result.seasonZones[0]!.januaries).toBe(25)
    expect(result.validation[0]).toMatchObject({ reportedPct: 4, ourPct: null })
    expect(result).not.toHaveProperty('inputs')
  })
  it('returns null for a missing or foreign document', () => {
    expect(publicYieldSnapshot(null)).toBeNull()
    expect(publicYieldSnapshot({ version: 2, generatedAt: '2026-12-06' })).toBeNull()
  })
})
