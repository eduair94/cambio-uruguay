import { describe, expect, it } from 'vitest'
import { CAR_ADVISOR_FIGURES } from '../../utils/carAdvisorFigures'
import { carConsumptionFigure } from '../../utils/carConsumption'
import {
  dimensionsBasisLabel,
  dimensionsBasisNote,
  dimensionsStage,
  engravingFor,
  garageNote,
} from '../../utils/carDimensions'
import { carAdvisorReasonsIn } from '../../utils/carAdvisor'
import {
  economyCapLabel,
  economyValue,
  formatEconomy,
  normalizeCarEconomyUnit,
  otherEconomyUnit,
} from '../../utils/carEconomyUnits'
import type { CarInsightCosts } from '../../utils/carInsight'
import { imageExtension } from '../../utils/download'

const costs = (overrides: Partial<CarInsightCosts> = {}): CarInsightCosts =>
  ({
    fuel: 'nafta',
    fuelAssumed: false,
    consumption: 7,
    consumptionEstimated: false,
    fuelPrices: { super95: 87.01, gasoil50s: 70.5, asOf: '2026-12-01T12:00:00.000Z' },
    ...overrides,
  }) as CarInsightCosts

describe('carConsumptionFigure', () => {
  const economy = {
    litersPer100Km: 5.4,
    city: null,
    highway: null,
    combined: null,
    basis: 'model_engine',
    sellers: 6,
  } as const

  it('shows km per litre by default, with what 100 km cost at the day’s price', () => {
    const figure = carConsumptionFigure({
      fuel: 'hibrido',
      economy,
      costs: costs(),
      unit: 'distance',
    })!
    expect(figure).toMatchObject({
      electric: false,
      value: '18,5',
      unitShort: 'km/L',
      estimated: true,
    })
    expect(figure.cost100Uyu).toBe(470)
    expect(figure.note).toBe(
      'Estimado: lo que declaran 6 vendedores del mismo modelo y motor. Con nafta súper a $ 87,01 (ANCAP, 1/12), 100 km cuestan ≈ $ 470.'
    )
  })

  it('switches to litres per 100 km without changing the cost', () => {
    const figure = carConsumptionFigure({ fuel: 'nafta', economy, costs: costs(), unit: 'per100' })!
    expect(figure).toMatchObject({ value: '5,4', unitShort: 'L/100 km', cost100Uyu: 470 })
  })

  it('prices a diesel at the gasoil price', () => {
    const figure = carConsumptionFigure({
      fuel: 'diesel',
      economy,
      costs: costs({ fuel: 'diesel' }),
      unit: 'distance',
    })!
    expect(figure.cost100Uyu).toBe(Math.round(5.4 * 70.5))
    expect(figure.note).toContain('gasoil a $ 70,5')
  })

  it('falls back to the typical consumption when the advert says nothing', () => {
    const figure = carConsumptionFigure({
      fuel: 'nafta',
      economy: null,
      costs: costs({ consumption: 8 }),
      unit: 'per100',
    })!
    expect(figure).toMatchObject({ value: '8,0', estimated: true })
    expect(figure.note).toMatch(/^Estimado: el consumo típico/)
  })

  it('says nothing without a figure, and no cost without a price', () => {
    expect(
      carConsumptionFigure({ fuel: 'nafta', economy: null, costs: null, unit: 'distance' })
    ).toBeNull()
    const noPrice = carConsumptionFigure({ fuel: 'nafta', economy, costs: null, unit: 'distance' })!
    expect(noPrice.cost100Uyu).toBeNull()
    expect(noPrice.note).not.toContain('100 km cuestan')
  })

  it('measures an electric car in kWh, charged at home', () => {
    const figure = carConsumptionFigure({
      fuel: 'electrico',
      economy: null,
      costs: null,
      unit: 'distance',
    })!
    const kwh = CAR_ADVISOR_FIGURES.evKwhPer100Km.value
    expect(figure).toMatchObject({ electric: true, unitShort: 'km/kWh', estimated: true })
    expect(figure.value).toBe(
      (100 / kwh).toLocaleString('es-UY', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    )
    expect(figure.cost100Uyu).toBe(Math.round(kwh * CAR_ADVISOR_FIGURES.kwhUyu.value))
    expect(
      carConsumptionFigure({ fuel: 'electrico', economy: null, unit: 'per100' })!.unitShort
    ).toBe('kWh/100 km')
  })
})

describe('car economy units', () => {
  it('converts both ways with the same division', () => {
    expect(economyValue(5, 'distance')).toBe(20)
    expect(economyValue(5, 'per100')).toBe(5)
  })
  it('never trusts what localStorage returns', () => {
    expect(normalizeCarEconomyUnit('per100')).toBe('per100')
    expect(normalizeCarEconomyUnit('l100')).toBe('distance')
    expect(normalizeCarEconomyUnit(null)).toBe('distance')
  })

  it('the switch always goes to the other unit', () => {
    expect(otherEconomyUnit('distance')).toBe('per100')
    expect(otherEconomyUnit('per100')).toBe('distance')
  })

  it('writes one figure in either unit, for a fuel car and an electric one', () => {
    expect(formatEconomy(7, 'distance')).toBe('14,3 km/L')
    expect(formatEconomy(7, 'per100')).toBe('7,0 L/100 km')
    expect(formatEconomy(7, 'distance', { long: true })).toBe('14,3 km por litro')
    expect(formatEconomy(16, 'distance', { electric: true })).toBe('6,3 km/kWh')
    expect(formatEconomy(16, 'per100', { electric: true, long: true })).toBe('16,0 kWh cada 100 km')
  })

  it('a cap in litres is a floor in km per litre', () => {
    expect(economyCapLabel(7, 'per100')).toBe('Hasta 7 L/100 km')
    expect(economyCapLabel(7, 'distance')).toBe('Al menos 14,3 km/L')
  })

  it('the advisor rewrites only its fuel reason', () => {
    const costs = { consumption: 7 } as Parameters<typeof carAdvisorReasonsIn>[0]['costs']
    const reasons = ['Hace unos 14,3 km/L.', 'Pierde poco valor.']
    expect(carAdvisorReasonsIn({ reasons, costs }, 'distance')).toEqual(reasons)
    expect(carAdvisorReasonsIn({ reasons, costs }, 'per100')[0]).toMatch(/7,0 L\/100 km/)
    expect(carAdvisorReasonsIn({ reasons, costs }, 'per100')[1]).toBe('Pierde poco valor.')
  })
})

describe('car dimensions', () => {
  const corollaCross = {
    lengthMm: 4460,
    widthMm: 1825,
    heightMm: 1620,
    basis: 'advert',
    sellers: null,
  } as const

  it('says what a standard garage leaves around the car', () => {
    expect(garageNote(corollaCross)).toBe(
      'Un garaje común de 5 × 2,5 m le deja 54 cm de largo y 68 cm de ancho libres.'
    )
    expect(garageNote({ lengthMm: 5330, widthMm: 1855 })).toBe(
      'No entra en un garaje común de 5 m de largo: le faltan 33 cm.'
    )
    expect(garageNote({ lengthMm: 4200, widthMm: null })).toBe(
      'Un garaje común de 5 m de largo le deja 80 cm libres.'
    )
  })

  it('grows the stage for a long van instead of letting it overflow', () => {
    expect(dimensionsStage(corollaCross).width).toBe(6.5)
    const van = dimensionsStage({ lengthMm: 6000, heightMm: 2500 })
    expect(van.width).toBeGreaterThan(van.carLeft + 6)
    expect(garageNote({ lengthMm: 6000, widthMm: 2020 })).toBe(
      'No entra en un garaje común de 5 m de largo: le faltan 1,00 m.'
    )
    expect(van.height).toBeGreaterThan(2.5)
  })

  it('labels where the measures come from', () => {
    expect(dimensionsBasisLabel(corollaCross)).toBe('Según la ficha del aviso')
    expect(dimensionsBasisNote(corollaCross)).toBeNull()
    const model = { basis: 'model_year', sellers: 4 } as const
    expect(dimensionsBasisLabel(model)).toBe('≈ del modelo')
    expect(dimensionsBasisNote(model)).toContain('4 vendedores del mismo modelo y año')
  })

  it('draws a sedan when the body is unknown', () => {
    expect(engravingFor(null)).toBe('/img/grabados/autos/sedan.webp')
    expect(engravingFor('pickup')).toBe('/img/grabados/autos/pickup.webp')
  })
})

describe('imageExtension', () => {
  it('prefers the type the server sent, then the URL', () => {
    expect(imageExtension('image/webp', 'https://x/a.jpg')).toBe('webp')
    expect(imageExtension('', 'https://http2.mlstatic.com/D_NQ_NP_1-F.jpeg?x=1')).toBe('jpg')
    expect(imageExtension('application/octet-stream', 'https://x/a')).toBe('jpg')
  })
})
