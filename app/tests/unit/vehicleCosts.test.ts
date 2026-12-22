import { describe, expect, it } from 'vitest'
import { carOwnershipCosts, type CarOwnershipInput } from '../../utils/carAdvisor'
import { CAR_ADVISOR_FIGURES } from '../../utils/carAdvisorFigures'
import type { CarInsightCosts } from '../../utils/carInsight'
import type { PublicCarFuel } from '../../utils/carsPublic'
import { TRANSPORT_MODE_ASSUMPTIONS } from '../../utils/transportAssumptions'
import {
  carCostChoiceFor,
  carCostItems,
  carCoverOptions,
  carInsuranceChoices,
  carTotalForZone,
  MOTO_COST_KWH_PER_100_KM,
  motoAnnualDrop,
  motoCostItems,
  vehicleCostAmount,
  vehicleCostConsumption,
  vehicleCostFormat,
  vehicleCostKm,
  vehicleCostSummary,
  vehicleInsuranceNote,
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
    expect(items[0]!.note).toMatch(/7,7 km por litro \(el que escribiste\)/)
    const per100 = carCostItems(costs, { kmYear: 12_000, consumption: 13, economyUnit: 'per100' })
    expect(per100[0]!.note).toMatch(/13,0 litros cada 100 km \(el que escribiste\)/)
    expect(amount(per100, 'energia')).toBe(amount(items, 'energia'))
  })

  it('el consumo escrito se lee en la unidad elegida', () => {
    expect(vehicleCostConsumption('7,5')).toBe(7.5)
    expect(vehicleCostConsumption('20', 'distance')).toBe(5)
    expect(vehicleCostConsumption('12,5', 'distance')).toBe(8)
    // 200 km por litro no es un auto: fuera del rango no se usa.
    expect(vehicleCostConsumption('200', 'distance')).toBeNull()
    expect(vehicleCostConsumption('', 'distance')).toBeNull()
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

  it('un rango ajustado al combustible dice de qué avisos sale y con cuáles se ajustó', () => {
    const own = { factor: 0.89, adverts: 21, sellers: 9 }
    const band = {
      maxUsd: null,
      p25: 31_234,
      median: 38_300,
      p75: 53_390,
      adverts: 15,
      sellers: 9,
      fuel: own,
    }
    const noteOf = (factor: number): string =>
      carCostItems(
        {
          ...insightCosts(12_000, { fuel: 'electrico' }),
          insurance: { terceros: null, total: { ...band, fuel: { ...own, factor } } },
        },
        { kmYear: 12_000, cover: 'total' }
      )[0]!.note
    expect(noteOf(0.89)).toBe(
      'Orientativo: entre $\u00A031.200 y $\u00A053.400 por año, según 15 avisos uruguayos de autos de este precio que no son híbridos ni eléctricos, de 9 vendedores, ajustado con lo que declaran 21 avisos uruguayos de eléctricos. Puede incluir el SOA'
    )
    expect(noteOf(1)).not.toContain('ajustado')
  })

  it('terceros avisa cuando más de la mitad de los avisos es de una misma automotora', () => {
    const noteOf = (topSeller?: number): string => {
      const band = { maxUsd: null, p25: 16_000, median: 17_000, p75: 18_000, adverts: 66 }
      return carCostItems(
        {
          ...insightCosts(12_000),
          insurance: { terceros: { ...band, sellers: 16, topSeller }, total: null },
        },
        { kmYear: 12_000, cover: 'terceros' }
      )[0]!.note
    }
    expect(noteOf(34)).toContain(
      '66 avisos uruguayos de 16 vendedores, 34 de ellos de una misma automotora; en autos de más valor suele ser más. Es la cifra de todo el país: no cambia por zona. Puede'
    )
    for (const topSeller of [33, undefined])
      expect(noteOf(topSeller)).toContain(
        '66 avisos uruguayos de 16 vendedores. Es la cifra de todo el país: no cambia por zona. Puede'
      )
  })

  it('suma la cochera de la persona, sólo si la escribió, y sin nombrar el seguro', () => {
    const costs = insightCosts(12_000)
    expect(carCostItems(costs, { kmYear: 12_000 }).some(item => item.id === 'extra')).toBe(false)
    expect(
      carCostItems(costs, { kmYear: 12_000, extraMonthlyUyu: 2_500 }).find(
        item => item.id === 'extra'
      )
    ).toMatchObject({ label: 'Cochera y otros', annualUyu: 30_000 })
  })

  it('el pie dice de dónde sale el seguro sumado, o por qué no hay ninguno', () => {
    const band = { maxUsd: null, p25: 34_000, median: 42_000, p75: 60_000, adverts: 15, sellers: 9 }
    const coversOf = (total: typeof band | null) =>
      carCoverOptions({ ...insightCosts(12_000), insurance: { terceros: null, total } })
    const measured = coversOf(band)
    const bare = coversOf(null)
    expect(bare.map(option => option.value)).toEqual(['soa', 'own'])
    expect(vehicleInsuranceNote(measured, 'soa', 0)).toContain('rango de lo que declaran')
    expect(vehicleInsuranceNote(measured, 'own', 38_000)).toContain('el que escribiste vos')
    for (const note of [
      vehicleInsuranceNote(measured, 'own', 0),
      vehicleInsuranceNote(bare, 'soa', 0),
      vehicleInsuranceNote([], 'soa', 0),
    ])
      expect(note).toContain('Sin seguro voluntario')
  })

  it('la ficha sigue con lo elegido, pero una cotización vale sólo para su auto', () => {
    const own = {
      km: 8_000 as const,
      cover: 'own' as const,
      own: { carKey: 'ml-a', annualUyu: 38_000 },
    }
    expect(carCostChoiceFor(null, 'ml-a')).toBeUndefined()
    expect(carCostChoiceFor(own, 'ml-a')).toEqual(own)
    expect(carCostChoiceFor(own, 'ml-b')).toEqual({ km: 8_000, cover: 'soa' })
    const total = { km: 20_000 as const, cover: 'total' as const }
    expect(carCostChoiceFor(total, 'ml-b')).toEqual(total)
    // La zona es de la persona: pasa a otro aviso aunque la cotización no pase.
    expect(carCostChoiceFor({ ...own, zone: 'interior' }, 'ml-b')).toEqual({
      km: 8_000,
      cover: 'soa',
      zone: 'interior',
    })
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
    expect(items[0]!.note).toMatch(/km por kWh/)
    const per100 = carCostItems(insightCosts(12_000, { fuel: 'electrico' }), {
      kmYear: 12_000,
      economyUnit: 'per100',
    })
    expect(per100[0]!.note).toMatch(/kWh cada 100 km/)
  })
})

describe('el todo riesgo según dónde se tiene el auto', () => {
  type Zone = 'montevideo' | 'canelones' | 'interior'
  const zones = {
    montevideo: { factor: 1, adverts: 186, sellers: 78 },
    canelones: { factor: 1, adverts: 79, sellers: 24 },
    interior: { factor: 0.79, adverts: 34, sellers: 17 },
  }
  const national = { maxUsd: null, p25: 34_000, median: 42_000, p75: 60_000, adverts: 60 }
  const terceros = { maxUsd: null, p25: 16_000, median: 17_000, p75: 18_000, adverts: 52 }
  const withZone = (
    zone: Zone | null,
    total = national,
    measured: Partial<typeof zones> = zones
  ): CarInsightCosts => {
    const own = zone ? measured[zone] : undefined
    return {
      ...insightCosts(12_000),
      insurance: {
        terceros,
        total: zone && own ? { ...total, zone: { zone, ...own } } : total,
        zone,
        zones: measured,
      },
    }
  }

  it('con la zona del aviso es la franja tal cual; con otra, la reescala por los dos factores', () => {
    const montevideo = withZone('montevideo')
    expect(carTotalForZone(montevideo, undefined)).toBe(montevideo.insurance.total)
    expect(carTotalForZone(montevideo, 'montevideo')).toBe(montevideo.insurance.total)
    expect(carTotalForZone(montevideo, 'interior')).toMatchObject({
      p25: 26_900,
      median: 33_200,
      p75: 47_400,
      zone: { zone: 'interior', factor: 0.79, adverts: 34 },
    })
    // Un aviso del interior ya viene con su factor: volver a Montevideo lo divide.
    const interior = withZone('interior', { ...national, p25: 26_900, median: 33_200, p75: 47_400 })
    expect(carTotalForZone(interior, 'montevideo')).toMatchObject({
      median: 42_000,
      zone: { zone: 'montevideo', factor: 1 },
    })
    // Sin departamento la franja es la del país.
    expect(carTotalForZone(withZone(null), 'interior')).toMatchObject({ median: 33_200 })
  })

  it('cambia sólo el renglón del todo riesgo, y la nota dice de cuántos avisos de la zona sale', () => {
    const costs = withZone('montevideo')
    const total = carCostItems(costs, { kmYear: 12_000, cover: 'total', zone: 'interior' })
    expect(total[0]).toMatchObject({ id: 'voluntario', annualUyu: 33_200 })
    expect(total[0]!.note).toContain(
      'En el resto del país, 34 avisos uruguayos de la zona, de 17 vendedores, declaran 21 % menos que el promedio del país.'
    )
    const home = carCostItems(costs, { kmYear: 12_000, cover: 'total' })[0]!
    expect(home.annualUyu).toBe(42_000)
    expect(home.note).toContain(
      'En Montevideo, 186 avisos uruguayos de la zona, de 78 vendedores, declaran más o menos lo mismo que el promedio del país.'
    )
    const third = carCostItems(costs, { kmYear: 12_000, cover: 'terceros', zone: 'interior' })[0]!
    expect(third.annualUyu).toBe(17_000)
    expect(third.note).toContain('Es la cifra de todo el país')
    const rest = (items: VehicleCostItem[]) => items.filter(item => item.id !== 'voluntario')
    expect(rest(total)).toEqual(rest(carCostItems(costs, { kmYear: 12_000, cover: 'total' })))
  })

  it('una zona sin avisos suficientes usa la cifra del país y lo dice', () => {
    const costs = withZone('montevideo', national, {
      montevideo: zones.montevideo,
      interior: zones.interior,
    })
    const item = carCostItems(costs, { kmYear: 12_000, cover: 'total', zone: 'canelones' })[0]!
    expect(item.annualUyu).toBe(42_000)
    expect(item.note).toContain('Para Canelones no hay avisos suficientes: es la cifra del país.')
  })

  it('ofrece las tres zonas sólo si alguna cambia el todo riesgo, con lo que suma en cada una', () => {
    const choices = carInsuranceChoices(withZone('canelones'))
    expect(choices.zone).toBe('canelones')
    expect(choices.zones).toEqual([
      { value: 'montevideo', label: 'Montevideo', price: '$ 3.500 por mes' },
      { value: 'canelones', label: 'Canelones', price: '$ 3.500 por mes' },
      { value: 'interior', label: 'Resto del país', price: '$ 2.767 por mes' },
    ])
    const priceOf = (zone: Zone, cover: 'total' | 'terceros') =>
      choices.covers(zone).find(option => option.value === cover)?.price
    expect(priceOf('montevideo', 'total')).toBe('+ $ 3.500 por mes')
    expect(priceOf('interior', 'total')).toBe('+ $ 2.767 por mes')
    expect(priceOf('interior', 'terceros')).toBe('+ $ 1.417 por mes')
    const same = { montevideo: zones.montevideo, canelones: zones.canelones }
    expect(carInsuranceChoices(withZone('montevideo', national, same)).zones).toEqual([])
    expect(carInsuranceChoices(insightCosts(12_000)).zones).toEqual([])
    expect(carInsuranceChoices(insightCosts(12_000)).zone).toBeNull()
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

  it('lo que la persona agrega incluye su seguro voluntario', () => {
    const items = motoCostItems(input(), { kmYear: 10_000, extraMonthlyUyu: 500 })
    expect(items.find(item => item.id === 'extra')).toMatchObject({
      label: 'Seguro voluntario, cochera y otros',
      annualUyu: 6_000,
    })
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
