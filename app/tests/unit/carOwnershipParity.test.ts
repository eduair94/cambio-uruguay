import { describe, expect, it } from 'vitest'
import {
  buildPatenteIndex,
  INSURANCE_ZONES,
  insuranceZoneOf,
  newCarPatente,
  PATENTE_DEFAULT_FACTOR,
  PATENTE_RULES,
  patenteFormulaUyu,
} from '../../../classes/autos/declaredCosts'
import {
  createOwnership,
  fuelFallbackOf,
  insuranceBandFor,
  OWNERSHIP_FIGURES,
  OWNERSHIP_KM,
} from '../../../classes/autos/ownership'
import type { CarListing } from '../../../classes/autos/types'
import { carAdvisorFuelFallback, carOwnershipCosts } from '../../utils/carAdvisor'
import { carNewPatente } from '../../utils/carInsight'
import {
  CAR_ADVISOR_FIGURES,
  estimatePatenteUyu,
  PATENTE_2026,
} from '../../utils/carAdvisorFigures'
import {
  CAR_COST_KM,
  CAR_DEPARTMENTS,
  CAR_INSURANCE_ZONES,
  CAR_PATENTE_DEFAULT_FACTOR,
  carInsuranceBand,
  carInsuranceZoneOf,
} from '../../utils/carOwnership'
import { CAR_DEPARTMENTS as BACKEND_DEPARTMENTS } from '../../../classes/autos/normalize'
import type {
  PublicCarAdvisorModel,
  PublicCarAdvisorSnapshot,
  PublicCarFuel,
} from '../../utils/carsPublic'
import { TRANSPORT_MODE_ASSUMPTIONS } from '../../utils/transportAssumptions'

// La corrida de autos precalcula el costo mensual que el directorio filtra y ordena; la ficha lo vuelve
// a calcular con `carOwnershipCosts`. Son dos copias de la misma cuenta en dos paquetes: si una cifra
// cambia de un lado solo, la tarjeta y la ficha del mismo auto dicen números distintos.
const model = {
  marketSlug: 'nissan-kicks',
  adverts: 20,
  parts: { readAt: '2026-12-01', index: 1.047, offers: 40, parts: [] },
  variants: [
    { fuel: 'nafta', transmission: 'automatica', adverts: 14, litersPer100Km: 7.3, years: [] },
    { fuel: 'hibrido', transmission: 'automatica', adverts: 3, litersPer100Km: 5.1, years: [] },
  ],
} as unknown as PublicCarAdvisorModel
const advisor = { typicalDrop: 0.06, partsBaseline: [], models: [model] }
const prices = { super95: 87.01, gasoil50s: 62.79 }
const costs = {
  patenteFactor: 1.146,
  patenteAdverts: 0,
  patenteSellers: 0,
  insuranceTotal: [{ maxUsd: null, p25: 30_000, median: 35_000, p75: 40_000, adverts: 60 }],
  insuranceTerceros: { maxUsd: null, p25: 16_000, median: 17_000, p75: 18_000, adverts: 52 },
  insuranceFuel: { electrico: { factor: 0.89, adverts: 21, sellers: 9 } },
  insuranceZone: {
    canelones: { factor: 1, adverts: 79, sellers: 24 },
    interior: { factor: 0.79, adverts: 34, sellers: 17 },
  },
  insuranceFrom: { year: 1999, priceUsd: 2_400 },
  insuranceAdverts: 100,
}
const listing = (over: Partial<CarListing>) =>
  ({
    key: 'ml-1',
    marketSlug: 'nissan-kicks',
    year: 2022,
    fuel: 'nafta',
    priceUsd: 17_100,
    fuelEconomy: null,
    ...over,
  }) as CarListing

describe('el costo de tenerlo, backend y app', () => {
  it('las cifras fijas son las mismas', () => {
    expect(OWNERSHIP_FIGURES).toEqual({
      soaUyu: CAR_ADVISOR_FIGURES.soaUyu.value,
      maintenanceFixedUyu: CAR_ADVISOR_FIGURES.maintenanceFixedUyu.value,
      maintenancePerKmUyu: CAR_ADVISOR_FIGURES.maintenancePerKmUyu.value,
      evKwhPer100Km: CAR_ADVISOR_FIGURES.evKwhPer100Km.value,
      kwhUyu: CAR_ADVISOR_FIGURES.kwhUyu.value,
      litersPer100Km: TRANSPORT_MODE_ASSUMPTIONS.auto.consumptionPer100Km.value,
    })
    expect(PATENTE_RULES).toEqual({
      usedRate: PATENTE_2026.usedRate,
      electricUsedRate: PATENTE_2026.electricUsedRate,
      ivaRate: PATENTE_2026.ivaRate,
      floorUyu: PATENTE_2026.floorUyu,
      usdUyu: PATENTE_2026.usdUyu,
      payYearBonus: PATENTE_2026.payYearBonus,
      onTimeBonus: PATENTE_2026.onTimeBonus,
      bands: PATENTE_2026.bands,
    })
    expect(OWNERSHIP_KM.map(km => km * 1_000)).toEqual([...CAR_COST_KM])
    expect(PATENTE_DEFAULT_FACTOR).toBe(CAR_PATENTE_DEFAULT_FACTOR)
  })

  it('la fórmula de la patente da lo mismo', () => {
    for (const [price, year] of [
      [13_000, 2019],
      [3_000, 2005],
      [5_000, 1990],
      [5_000, 1970],
    ] as const)
      for (const fuel of ['nafta', 'electrico'] as PublicCarFuel[])
        expect(patenteFormulaUyu(price, fuel === 'electrico', year, 1.146)).toBeCloseTo(
          estimatePatenteUyu(price, fuel, year, 1.146),
          1
        )
  })

  it('la patente de un 0 km es la misma en la tarjeta, la ficha y la calculadora', () => {
    // Los eléctricos cambian de alícuota según el valor sin IVA: un precio de cada tramo y los bordes.
    for (const price of [8_000, 15_000, 23_100, 23_200, 27_000, 30_499, 30_501, 45_000, 120_000])
      for (const electric of [false, true])
        expect(newCarPatente(price, electric)).toEqual(carNewPatente(price, electric))
    const ownership = createOwnership({
      patente: buildPatenteIndex([]),
      costs,
      fuel: prices,
      advisor,
    })
    const fresh = ownership(listing({ year: 2026 }), true)
    expect(fresh.patente).toEqual(carNewPatente(17_100, false))
    expect(fresh.monthly?.soa12).toBeGreaterThan(0)
  })

  it.each([
    ['nafta con el consumo del modelo', {}],
    [
      'consumo del propio aviso',
      {
        fuelEconomy: {
          litersPer100Km: 8.1,
          city: null,
          highway: null,
          combined: 8.1,
          basis: 'advert',
          sellers: null,
        },
      },
    ],
    ['híbrido', { fuel: 'hibrido' }],
    ['diésel sin dato', { fuel: 'diesel' }],
    ['eléctrico', { fuel: 'electrico', priceUsd: 25_000 }],
    ['sin combustible: el más común del modelo', { fuel: null }],
    ['modelo que el asesor no tiene', { marketSlug: 'otro-modelo' }],
    ['modelo viejo', { year: 1988, priceUsd: 2_500 }],
    ['del año más viejo con todo riesgo', { year: 1999, priceUsd: 5_000 }],
    ['más barato que cualquier seguro declarado', { year: 2012, priceUsd: 300 }],
    ['del interior: el todo riesgo de su zona', { department: 'Rocha' }],
    [
      'eléctrico del interior: los dos factores se multiplican',
      { fuel: 'electrico', department: 'Paysandú' },
    ],
    ['de Canelones, con la diferencia que no se distingue de cero', { department: 'Canelones' }],
    ['de una zona sin muestra: la franja del país', { department: 'Montevideo' }],
  ] as Array<[string, Partial<CarListing>]>)('cada cifra mensual coincide: %s', (_name, over) => {
    const car = listing(over)
    const ownership = createOwnership({
      patente: buildPatenteIndex([]),
      costs,
      fuel: prices,
      advisor,
    })(car)
    const own = car.marketSlug === model.marketSlug ? model : null
    const fuel: PublicCarFuel = car.fuel ?? 'nafta'
    const snapshot = {
      version: 1,
      generatedAt: '',
      usdUyu: 42,
      data: advisor,
    } as PublicCarAdvisorSnapshot
    expect([...fuelFallbackOf(advisor.models)]).toEqual([...carAdvisorFuelFallback(snapshot)])
    for (const km of OWNERSHIP_KM) {
      const result = carOwnershipCosts(
        {
          fuel,
          litersPer100Km:
            car.fuelEconomy?.litersPer100Km ??
            own?.variants.find(variant => variant.fuel === fuel)?.litersPer100Km ??
            null,
          partsIndex: own?.parts?.index ?? null,
          annualDrop: null,
          priceUsd: car.priceUsd,
          year: car.year,
          kmYear: km * 1_000,
          patenteUyu: ownership.patente.annualUyu,
        },
        {
          usdUyu: 42,
          typicalDrop: null,
          prices,
          fuelFallback: carAdvisorFuelFallback(snapshot),
        }
      )
      expect(ownership.monthly?.[`soa${km}`]).toBe(Math.round(result.monthlyCashUyu))
      for (const [cover, band] of [
        ['total', carInsuranceBand(costs, car, fuel)],
        ['terceros', costs.insuranceTerceros],
      ] as const)
        expect(ownership.monthly?.[`${cover}${km}`]).toBe(
          band ? Math.round(result.monthlyCashUyu + band.median / 12) : undefined
        )
    }
  })

  it('las zonas y la franja de cada auto son las mismas', () => {
    expect([...CAR_DEPARTMENTS]).toEqual([...BACKEND_DEPARTMENTS])
    expect([...CAR_INSURANCE_ZONES]).toEqual([...INSURANCE_ZONES])
    for (const department of [...CAR_DEPARTMENTS, 'paysandu', 'Buenos Aires', '', null, undefined])
      expect(carInsuranceZoneOf(department)).toBe(insuranceZoneOf(department))
    for (const department of [null, 'Montevideo', 'Canelones', 'Maldonado'])
      for (const fuel of ['nafta', 'hibrido', 'electrico'] as PublicCarFuel[])
        for (const priceUsd of [1_000, 17_100, 40_000]) {
          const car = { priceUsd, year: 2018, department }
          expect(carInsuranceBand(costs, car, fuel)).toEqual(insuranceBandFor(costs, car, fuel))
        }
    expect(
      insuranceBandFor(
        costs,
        { priceUsd: 17_100, year: 2018, department: 'Maldonado' },
        'electrico'
      )
    ).toMatchObject({
      median: 24_600,
      fuel: { factor: 0.89 },
      zone: { zone: 'interior', factor: 0.79, adverts: 34 },
    })
    expect(
      insuranceBandFor(costs, { priceUsd: 17_100, year: 2018, department: null }, 'nafta')
    ).toBe(costs.insuranceTotal[0])
  })

  it('sin precios de combustible o sin rango de seguro no hay cifra, en vez de una a medias', () => {
    const base = { patente: buildPatenteIndex([]), costs, fuel: null, advisor: null }
    expect(createOwnership(base)(listing({})).monthly).toBeNull()
    const noInsurance = createOwnership({
      ...base,
      fuel: prices,
      costs: { ...costs, insuranceTotal: [], insuranceTerceros: null },
    })(listing({})).monthly!
    expect(Object.keys(noInsurance).sort()).toEqual(['soa12', 'soa20', 'soa8'])
  })
})
