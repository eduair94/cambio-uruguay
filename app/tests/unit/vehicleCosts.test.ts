import { describe, expect, it } from 'vitest'
import { carOwnershipCosts, type CarOwnershipInput } from '../../utils/carAdvisor'
import { CAR_ADVISOR_FIGURES } from '../../utils/carAdvisorFigures'
import type { CarInsightCosts } from '../../utils/carInsight'
import type { PublicCarFuel } from '../../utils/carsPublic'
import { TRANSPORT_MODE_ASSUMPTIONS } from '../../utils/transportAssumptions'
import {
  carCostItems,
  carCoverOptions,
  MOTO_COST_KWH_PER_100_KM,
  motoAnnualDrop,
  motoCostItems,
  vehicleCostAmount,
  vehicleCostConsumption,
  vehicleCostFormat,
  vehicleCostKm,
  vehicleCostSummary,
  type MotoCostInput,
  type VehicleCostItem,
} from '../../utils/vehicleCosts'

const PRICES = { super95: 90, gasoil50s: 62 }
const CONTEXT = {
  usdUyu: 40,
  typicalDrop: 0.06,
  prices: PRICES,
  fuelFallback: new Map<PublicCarFuel, number>([['nafta', 8]]),
}

/** Los costos como los arma `buildCarInsight` para la ficha, con los km por año que se le pidan. */
function insightCosts(kmYear: number, overrides: Partial<CarOwnershipInput> = {}): CarInsightCosts {
  const input: CarOwnershipInput = {
    fuel: 'nafta',
    litersPer100Km: 6.5,
    partsIndex: 0.9,
    annualDrop: 0.05,
    priceUsd: 12_000,
    year: 2019,
    kmYear,
    ...overrides,
  }
  return {
    ...carOwnershipCosts(input, CONTEXT),
    kmYear,
    fuel: input.fuel,
    fuelAssumed: false,
    usdUyu: CONTEXT.usdUyu,
    fuelPrices: { ...PRICES, asOf: '2026-11-29' },
  }
}

const amount = (items: VehicleCostItem[], id: VehicleCostItem['id']): number | null =>
  items.find(item => item.id === id)?.annualUyu ?? null

describe('los costos de un auto con los kilómetros de la persona', () => {
  it('con los mismos km repite lo que ya calculó el análisis', () => {
    const costs = insightCosts(12_000)
    const items = carCostItems(costs, { kmYear: 12_000 })
    const summary = vehicleCostSummary(items, 12_000)
    expect(summary.cashAnnualUyu).toBeCloseTo(costs.monthlyCashUyu * 12, 6)
    expect(summary.totalAnnualUyu).toBeCloseTo(costs.annualUyu, 6)
    expect(summary.missing).toEqual([])
  })

  it('con otros km da lo mismo que volver a correr la función de costos del sitio', () => {
    // El bloque escala en el navegador; esto prueba que escalar no se separa del cálculo real.
    for (const overrides of [{}, { fuel: 'diesel' as const }, { partsIndex: null }]) {
      const items = carCostItems(insightCosts(12_000, overrides), { kmYear: 30_000 })
      const real = insightCosts(30_000, overrides)
      expect(amount(items, 'energia')).toBeCloseTo(real.fuelUyu, 6)
      expect(amount(items, 'mantenimiento')).toBeCloseTo(real.maintenanceUyu, 6)
      expect(amount(items, 'patente')).toBe(real.patenteUyu)
      expect(amount(items, 'seguro')).toBe(real.soaUyu)
      expect(amount(items, 'depreciacion')).toBeCloseTo(real.depreciationUyu, 6)
    }
  })

  it('el consumo que escribe la persona manda sobre el estimado', () => {
    const costs = insightCosts(12_000)
    const items = carCostItems(costs, { kmYear: 12_000, consumption: 13 })
    expect(amount(items, 'energia')).toBeCloseTo(costs.fuelUyu * 2, 6)
    expect(items[0]!.note).toMatch(/13 L cada 100 km \(el que escribiste\)/)
  })

  it('ofrece sólo los seguros con rango medido y siempre la cotización propia', () => {
    const band = { maxUsd: null, p25: 34_000, median: 42_000, p75: 60_000, adverts: 15, sellers: 9 }
    const costs = { ...insightCosts(12_000), insurance: { terceros: null, total: band } }
    expect(carCoverOptions(costs).map(option => [option.value, option.price])).toEqual([
      ['soa', 'obligatorio'],
      ['total', '+ $ 3.500 por mes'],
      ['own', 'lo que te cotizaron'],
    ])
    const total = carCostItems(costs, { kmYear: 12_000, cover: 'total' })
    expect(total[0]).toMatchObject({ id: 'voluntario', annualUyu: 42_000 })
    expect(total[0]!.note).toContain('15 avisos uruguayos de autos de este precio de 9 vendedores')
    const own = carCostItems(costs, { kmYear: 12_000, cover: 'own', ownInsuranceUyu: 38_000 })
    expect(own[0]).toMatchObject({ id: 'voluntario', label: 'Tu seguro', annualUyu: 38_000 })
    expect(amount(carCostItems(costs, { kmYear: 12_000, cover: 'own' }), 'voluntario')).toBeNull()
  })

  it('suma lo que la persona paga de seguro voluntario o cochera, y sólo si lo escribió', () => {
    const costs = insightCosts(12_000)
    expect(carCostItems(costs, { kmYear: 12_000 }).some(item => item.id === 'extra')).toBe(false)
    expect(amount(carCostItems(costs, { kmYear: 12_000, extraMonthlyUyu: 2_500 }), 'extra')).toBe(
      30_000
    )
  })

  it('sin curva de depreciación no muestra una pérdida de valor de cero', () => {
    const costs = { ...insightCosts(12_000), depreciationKnown: false, depreciationUyu: 0 }
    expect(carCostItems(costs, { kmYear: 12_000 }).some(item => item.id === 'depreciacion')).toBe(
      false
    )
  })

  it('un eléctrico se mide en kWh', () => {
    const items = carCostItems(insightCosts(12_000, { fuel: 'electrico' }), { kmYear: 12_000 })
    expect(items[0]).toMatchObject({ label: 'Electricidad' })
    expect(items[0]!.note).toMatch(/kWh cada 100 km/)
  })
})

describe('los costos de una moto', () => {
  const input = (overrides: Partial<MotoCostInput> = {}): MotoCostInput => ({
    priceUsd: 2_000,
    year: 2020,
    displacement: 150,
    electric: false,
    litersPer100Km: null,
    coefficients: { annualDrop: 0.02, perTenThousandKm: 0.03 },
    usdUyu: 40,
    super95: 90,
    ...overrides,
  })
  const moto = TRANSPORT_MODE_ASSUMPTIONS.moto

  it('usa las cifras fechadas del comparador de transporte', () => {
    const items = motoCostItems(input(), { kmYear: 10_000 })
    expect(amount(items, 'energia')).toBe((moto.consumptionPer100Km.value * 10_000 * 90) / 100)
    expect(amount(items, 'seguro')).toBe(moto.insuranceUyu!.value)
    expect(amount(items, 'mantenimiento')).toBe(
      moto.fixedMaintenanceUyu.value + moto.maintenancePerKmUyu.value * 10_000
    )
  })

  it('la patente de una moto chica no vale cero: falta, y el total lo dice', () => {
    const items = motoCostItems(input(), { kmYear: 10_000 })
    const patente = items.find(item => item.id === 'patente')!
    expect(patente.annualUyu).toBeNull()
    expect(patente.note).toMatch(/no hay fórmula nacional/)
    const summary = vehicleCostSummary(items, 10_000)
    expect(summary.missing).toEqual(['patente'])
    expect(summary.cashAnnualUyu).toBe(
      amount(items, 'energia')! + amount(items, 'seguro')! + amount(items, 'mantenimiento')!
    )
  })

  it('una de 500 cc o más de los dos últimos años sí tiene patente', () => {
    const items = motoCostItems(input({ displacement: 650, year: 2025, priceUsd: 9_000 }), {
      kmYear: 10_000,
    })
    expect(amount(items, 'patente')).toBeCloseTo(9_000 * 41.826 * 0.045, 2)
    expect(vehicleCostSummary(items, 10_000).missing).toEqual([])
  })

  it('pierde valor por el año que pasa Y por los km que suma', () => {
    expect(motoAnnualDrop({ annualDrop: 0.02, perTenThousandKm: 0.03 }, 10_000)).toBeCloseTo(
      1 - 0.98 * 0.97,
      10
    )
    expect(motoAnnualDrop({ annualDrop: 0.02, perTenThousandKm: 0.03 }, 20_000)).toBeGreaterThan(
      motoAnnualDrop({ annualDrop: 0.02, perTenThousandKm: 0.03 }, 10_000)!
    )
    expect(motoAnnualDrop(null, 10_000)).toBeNull()
    const items = motoCostItems(input(), { kmYear: 10_000 })
    expect(amount(items, 'depreciacion')).toBeCloseTo((1 - 0.98 * 0.97) * 2_000 * 40, 6)
    expect(
      motoCostItems(input({ coefficients: null }), { kmYear: 10_000 }).some(
        item => item.id === 'depreciacion'
      )
    ).toBe(false)
  })

  it('el consumo de la persona y la moto eléctrica', () => {
    const own = motoCostItems(input(), { kmYear: 10_000, consumption: 4 })
    expect(amount(own, 'energia')).toBe((4 * 10_000 * 90) / 100)
    expect(own[0]!.note).toMatch(/el que escribiste/)
    const electric = motoCostItems(input({ electric: true }), { kmYear: 10_000 })
    expect(amount(electric, 'energia')).toBeCloseTo(
      (MOTO_COST_KWH_PER_100_KM * 10_000 * CAR_ADVISOR_FIGURES.kwhUyu.value) / 100,
      6
    )
    expect(electric[0]!.note).toMatch(/supuesto del sitio/)
  })
})

describe('ver la cuenta por mes, bimestre, año o kilómetro', () => {
  it('lleva un importe anual al período elegido', () => {
    expect(vehicleCostAmount(120_000, 'mes', 12_000)).toBe(10_000)
    expect(vehicleCostAmount(120_000, 'bimestre', 12_000)).toBe(20_000)
    expect(vehicleCostAmount(120_000, 'anio', 12_000)).toBe(120_000)
    expect(vehicleCostAmount(120_000, 'km', 12_000)).toBe(10)
    expect(vehicleCostAmount(120_000, 'km', 0)).toBe(0)
  })

  it('escribe pesos enteros, y un decimal cuando es por kilómetro', () => {
    expect(vehicleCostFormat(10_951.4, 'mes')).toBe('$ 10.951')
    expect(vehicleCostFormat(13.57, 'km')).toBe('$ 13,6')
  })

  it('acota los km y el consumo que escribe la persona', () => {
    expect(vehicleCostKm(24_000, 12_000)).toBe(24_000)
    expect(vehicleCostKm(0, 12_000)).toBe(12_000)
    expect(vehicleCostKm('nada', 12_000)).toBe(12_000)
    expect(vehicleCostKm(9_000_000, 12_000)).toBe(100_000)
    expect(vehicleCostConsumption('6,5')).toBe(6.5)
    expect(vehicleCostConsumption('6.5')).toBe(6.5)
    expect(vehicleCostConsumption('65')).toBeNull()
    expect(vehicleCostConsumption('')).toBeNull()
  })
})
