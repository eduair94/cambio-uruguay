// La lente «Rentabilidad por alquiler» de /venta-viviendas-uruguay (docs/app/PROPERTY_YIELD.md):
// qué alquiler se mira (todo el año o temporada), qué órdenes y qué piso habilita, y que los
// enlaces de antes de la lente (`sort=yield_desc`, `minYield=6`) sigan diciendo lo mismo.
import { describe, expect, it } from 'vitest'
import {
  normalizePropertySalesQuery,
  PROPERTY_SALE_RENT_FLOORS,
  PROPERTY_SALES_TRACKED_SORTS,
  PROPERTY_SALES_TRACKED_VALUES,
  propertySaleRentSort,
  propertySalesQueryToParams,
  propertySalesWithRent,
} from '../../utils/propertySales'
import { propertySalesSort, propertySalesStages } from '../../utils/propertySalesQuery'
import { rentFigures, type PropertySaleRentability } from '../../utils/propertyRentability'
import { propertySaleRentSummaries, propertySaleRentTexts } from '../../utils/propertySaleRentText'

const matchOf = (input: Record<string, unknown>) =>
  propertySalesStages(normalizePropertySalesQuery(input), 40)[0]!.$match as Record<string, unknown>

describe('la lente en la consulta', () => {
  it('arranca apagada y sólo acepta los dos alquileres', () => {
    expect(normalizePropertySalesQuery({}).rent).toBe('')
    expect(normalizePropertySalesQuery({ rent: 'annual' }).rent).toBe('annual')
    expect(normalizePropertySalesQuery({ rent: 'season' }).rent).toBe('season')
    expect(normalizePropertySalesQuery({ rent: 'airbnb' }).rent).toBe('')
    expect(normalizePropertySalesQuery({ rent: { $ne: '' } }).rent).toBe('')
  })

  it('un enlace viejo con orden o piso de rentabilidad prende la lente que le corresponde', () => {
    expect(normalizePropertySalesQuery({ sort: 'yield_desc' })).toMatchObject({
      rent: 'annual',
      sort: 'yield_desc',
    })
    expect(normalizePropertySalesQuery({ sort: 'season_desc' })).toMatchObject({
      rent: 'season',
      sort: 'season_desc',
    })
    expect(normalizePropertySalesQuery({ minYield: '6' })).toMatchObject({
      rent: 'annual',
      minYield: 6,
    })
  })

  it('un orden del otro alquiler se pasa a su par del alquiler elegido', () => {
    expect(normalizePropertySalesQuery({ rent: 'season', sort: 'yield_desc' }).sort).toBe(
      'season_desc'
    )
    expect(normalizePropertySalesQuery({ rent: 'season', sort: 'rent_desc' }).sort).toBe(
      'january_desc'
    )
    expect(normalizePropertySalesQuery({ rent: 'annual', sort: 'january_desc' }).sort).toBe(
      'rent_desc'
    )
    // Los órdenes que no miran el alquiler no se tocan.
    expect(normalizePropertySalesQuery({ rent: 'season', sort: 'price_asc' }).sort).toBe(
      'price_asc'
    )
  })

  it('la URL lleva la lente y vuelve a la misma consulta', () => {
    const query = normalizePropertySalesQuery({ rent: 'season', sort: 'january_desc', minYield: 4 })
    const params = propertySalesQueryToParams(query)
    expect(params).toMatchObject({ rent: 'season', sort: 'january_desc', minYield: '4' })
    expect(normalizePropertySalesQuery(params)).toEqual(query)
    expect(propertySalesQueryToParams(normalizePropertySalesQuery({}))).not.toHaveProperty('rent')
  })

  it('reconoce qué órdenes miran el alquiler y cómo', () => {
    expect(propertySaleRentSort('yield_desc')).toEqual({ basis: 'annual', kind: 'pct' })
    expect(propertySaleRentSort('rent_desc')).toEqual({ basis: 'annual', kind: 'income' })
    expect(propertySaleRentSort('season_desc')).toEqual({ basis: 'season', kind: 'pct' })
    expect(propertySaleRentSort('january_desc')).toEqual({ basis: 'season', kind: 'income' })
    expect(propertySaleRentSort('price_asc')).toBeNull()
  })
})

describe('cambiar de lente', () => {
  const base = normalizePropertySalesQuery({ department: 'Maldonado', page: 3 })

  it('al prenderla ordena por rentabilidad si nadie eligió otro orden', () => {
    expect(propertySalesWithRent(base, 'annual')).toMatchObject({
      rent: 'annual',
      sort: 'yield_desc',
      page: 1,
      department: 'Maldonado',
    })
    expect(propertySalesWithRent(base, 'season').sort).toBe('season_desc')
    // Un orden elegido a mano (precio, superficie) se respeta.
    expect(propertySalesWithRent({ ...base, sort: 'price_asc' }, 'annual').sort).toBe('price_asc')
  })

  it('de un alquiler al otro conserva el tipo de orden y suelta el piso', () => {
    const annual = normalizePropertySalesQuery({ rent: 'annual', sort: 'rent_desc', minYield: 6 })
    expect(propertySalesWithRent(annual, 'season')).toMatchObject({
      rent: 'season',
      sort: 'january_desc',
      // 6 % al año y 6 % en un enero no son el mismo filtro.
      minYield: null,
    })
  })

  it('al apagarla no deja nada que la vuelva a prender', () => {
    const season = normalizePropertySalesQuery({ rent: 'season', sort: 'season_desc', minYield: 3 })
    const off = propertySalesWithRent(season, '')
    expect(off).toMatchObject({ rent: '', sort: 'opportunity', minYield: null })
    expect(normalizePropertySalesQuery(propertySalesQueryToParams(off)).rent).toBe('')
    expect(propertySalesWithRent({ ...season, sort: 'price_desc' }, '').sort).toBe('price_desc')
  })

  it('elegir la misma lente no cambia nada', () => {
    const season = normalizePropertySalesQuery({ rent: 'season', minYield: 3, page: 2 })
    expect(propertySalesWithRent(season, 'season')).toBe(season)
  })
})

describe('la lente en Mongo', () => {
  it('apagada no filtra por estimación', () => {
    expect(Object.keys(matchOf({})).filter(key => key.startsWith('rentability'))).toEqual([])
  })

  it('prendida lista sólo lo que tiene estimación de ese alquiler', () => {
    expect(matchOf({ rent: 'annual' })['rentability.annual.grossPct']).toEqual({ $type: 'number' })
    expect(matchOf({ rent: 'season' })['rentability.season.januaryPct']).toEqual({
      $type: 'number',
    })
    expect(matchOf({ rent: 'season' })).not.toHaveProperty('rentability.annual.grossPct')
  })

  it('el piso se aplica al alquiler elegido', () => {
    expect(matchOf({ minYield: 6 })['rentability.annual.grossPct']).toEqual({ $gte: 6 })
    expect(matchOf({ rent: 'season', minYield: 4 })).toMatchObject({
      'rentability.season.januaryPct': { $gte: 4 },
    })
    expect(matchOf({ rent: 'season', minYield: 4 })).not.toHaveProperty(
      'rentability.annual.grossPct'
    )
  })

  it('ordena por el porcentaje o por el monto del alquiler elegido', () => {
    const sort = (input: Record<string, unknown>) =>
      propertySalesSort(normalizePropertySalesQuery(input))
    expect(sort({ sort: 'yield_desc' })).toEqual({ 'rentability.annual.grossPct': -1, key: 1 })
    expect(sort({ sort: 'season_desc' })).toEqual({ 'rentability.season.januaryPct': -1, key: 1 })
    // A igual alquiler estimado (misma zona), primero la que menos pide.
    expect(sort({ sort: 'rent_desc' })).toEqual({
      'rentability.annual.rentUsd': -1,
      'rentability.annual.grossPct': -1,
      key: 1,
    })
    expect(sort({ sort: 'january_desc' })).toEqual({
      'rentability.season.januaryUsd': -1,
      'rentability.season.januaryPct': -1,
      key: 1,
    })
    expect(sort({ rent: 'annual', sort: 'price_asc' })).toEqual({ _displayPrice: 1, key: 1 })
  })
})

const estimate: PropertySaleRentability = {
  priceUsd: 265_000,
  usdUyu: 42.45,
  annual: {
    rentUsd: 1150,
    lowUsd: 900,
    highUsd: 1400,
    n: 13,
    scope: 'barrio',
    errorPct: 10,
    declaredRentUsd: null,
    summerMarket: false,
    grossPct: 5.21,
    netPct: 3.4,
  },
  season: {
    januaryUsd: 16_000,
    q25Usd: 12_000,
    q75Usd: 21_000,
    n: 57,
    scope: 'localidad',
    januaryPct: 6.04,
    januaries: 16.6,
    februaryUsd: 9050,
    reveillonUsd: null,
  },
  pricePosition: null,
  deal: null,
}

describe('las cifras de la tarjeta', () => {
  it('todo el año: porcentaje bruto, alquiler por mes y años de alquiler que suman el precio', () => {
    const figures = rentFigures(estimate, 'annual')!
    expect(figures).toMatchObject({ basis: 'annual', pct: 5.21, incomeUsd: 1150, n: 13 })
    expect(figures.payback).toBeCloseTo(19.19, 1)
  })

  it('temporada: un enero sobre el precio y cuántos eneros lo pagan', () => {
    expect(rentFigures(estimate, 'season')).toMatchObject({
      basis: 'season',
      pct: 6.04,
      incomeUsd: 16_000,
      payback: 16.6,
      n: 57,
      scope: 'localidad',
    })
  })

  it('sin estimación de ese alquiler no hay cifras: nunca se rellena con el otro', () => {
    expect(rentFigures({ ...estimate, season: null }, 'season')).toBeNull()
    expect(rentFigures({ ...estimate, annual: null }, 'annual')).toBeNull()
    expect(rentFigures(null, 'annual')).toBeNull()
    expect(rentFigures(undefined, 'season')).toBeNull()
  })

  it('las escribe igual en la tarjeta, la vista rápida y el comparador', () => {
    const t = (key: string, values?: Record<string, unknown>) =>
      values ? `${key}(${Object.values(values).join(',')})` : key
    expect(propertySaleRentTexts(rentFigures(estimate, 'annual')!, t, 'es')).toEqual({
      pct: '5,2 %',
      pctLabel: 'roiAnnualPct',
      income: 'US$ 1.150',
      incomeLabel: 'roiAnnualIncome',
      payback: 'roiAnnualPayback(19)',
      sample: 'roiAnnualSample(13,scopebarrio)',
      summary: 'US$ 1.150 roiAnnualPer · 5,2 % roiAnnualPct',
    })
    expect(propertySaleRentTexts(rentFigures(estimate, 'season')!, t, 'es')).toMatchObject({
      pct: '6 %',
      income: 'US$ 16.000',
      payback: 'roiSeasonPayback(17)',
      sample: 'roiSeasonSample(57,scopelocalidad)',
    })
  })

  it('resume los dos alquileres de un aviso, con nombre aunque falte la estimación', () => {
    const t = (key: string, values?: Record<string, unknown>) =>
      values ? `${key}(${Object.values(values).join(',')})` : key
    expect(propertySaleRentSummaries({ ...estimate, season: null }, t, 'es')).toEqual([
      {
        basis: 'annual',
        label: 'roiAnnualFact',
        summary: 'US$ 1.150 roiAnnualPer · 5,2 % roiAnnualPct',
      },
      { basis: 'season', label: 'roiSeasonFact', summary: null },
    ])
    expect(propertySaleRentSummaries(null, t, 'es').map(row => row.summary)).toEqual([null, null])
  })
})

// Qué alquiler, qué piso y qué orden elige la gente: viajan a GA4 sólo como opciones de los menús.
describe('lo que mide la analítica', () => {
  it('cada valor medido es una opción que la consulta acepta tal cual', () => {
    for (const rent of PROPERTY_SALES_TRACKED_VALUES.rent)
      expect(propertySalesQueryToParams(normalizePropertySalesQuery({ rent })).rent).toBe(rent)
    for (const sort of PROPERTY_SALES_TRACKED_SORTS)
      expect(normalizePropertySalesQuery({ sort }).sort).toBe(sort)
    for (const floor of PROPERTY_SALES_TRACKED_VALUES.minYield)
      expect(
        propertySalesQueryToParams(normalizePropertySalesQuery({ minYield: floor })).minYield
      ).toBe(floor)
  })

  it('mide los pisos del menú de los dos alquileres y todos los órdenes', () => {
    expect([...PROPERTY_SALES_TRACKED_VALUES.minYield].map(Number).sort((a, b) => a - b)).toEqual(
      [...new Set(Object.values(PROPERTY_SALE_RENT_FLOORS).flat())].sort((a, b) => a - b)
    )
    expect(PROPERTY_SALES_TRACKED_SORTS).toEqual(
      expect.arrayContaining(['recent', 'yield_desc', 'rent_desc', 'season_desc', 'january_desc'])
    )
  })
})
