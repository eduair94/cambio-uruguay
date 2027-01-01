import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  carElectricText,
  matchesElectricGeneration,
  carNextService,
  carOfficialNext,
  carOfficialPrice,
  carOfficialPriceText,
  carRecallScope,
  carRecallsFor,
  validCarCare,
} from '../../utils/carCare'

const NOW = new Date('2026-12-03T12:00:00Z')
const recall = {
  title: 'Automóvil Nissan modelos Versa N18 y Kicks P15',
  url: 'https://www.gub.uy/ministerio-economia-finanzas/comunicacion/noticias/kicks',
  publishedAt: '2022-11-29',
  failure: 'falla en el mecanismo de dirección',
  defect: 'Puede trabarse.',
  units: 270,
  yearFrom: 2021,
  yearTo: 2022,
}
const service = {
  minUyu: 15_236,
  maxUyu: 15_236,
  url: 'https://www.multicenter.uy/producto/kicks/',
  shop: 'Multicenter',
  readAt: '2026-12-01T00:00:00Z',
}
const doc = {
  marketSlug: 'nissan-kicks',
  service,
  belt: null,
  electric: null,
  official: null,
  recalls: [recall],
}
const ten = (km: number, minUsd: number, maxUsd = minUsd) => ({ km, minUsd, maxUsd, versions: 2 })
// La lista del 208 leída el 2026-12-03, recortada a tres pasos por ciclo.
const official = {
  brand: 'Peugeot',
  url: 'https://mantenimientopeugeot.com.uy/',
  readAt: '2026-12-03T08:00:00Z',
  currency: 'USD',
  ivaIncluded: true,
  steps: [ten(10_000, 241, 323), ten(20_000, 353, 466), ten(30_000, 281)],
  electricSteps: [ten(20_000, 161), ten(40_000, 423)],
  fromYear: null,
}

describe('carCare', () => {
  it('revalida el documento: enlaces de otro sitio y precios viejos no pasan', () => {
    expect(validCarCare(doc, NOW)).toEqual(doc)
    expect(
      validCarCare(
        {
          ...doc,
          service: { ...service, readAt: '2026-09-01T00:00:00Z' },
          recalls: [{ ...recall, url: 'https://otro.com/x' }],
        },
        NOW
      )
    ).toBeNull()
    expect(validCarCare(null, NOW)).toBeNull()
  })

  it('una campaña alcanza a su rango de años con uno de margen; sin años, puede alcanzar', () => {
    const care = validCarCare(doc, NOW)
    expect(carRecallsFor(care, 2023)).toHaveLength(1)
    expect(carRecallsFor(care, 2020)).toHaveLength(1)
    expect(carRecallsFor(care, 2018)).toHaveLength(0)
    expect(
      carRecallsFor({ ...doc, recalls: [{ ...recall, yearFrom: null, yearTo: null }] }, 1999)
    ).toHaveLength(1)
    expect(carRecallsFor(null, 2022)).toEqual([])
  })

  it('dice el alcance con lo que la nota trae', () => {
    expect(carRecallScope(recall)).toBe('270 unidades, años 2021 a 2022')
    expect(carRecallScope({ ...recall, units: 1, yearTo: 2021 })).toBe('1 unidad, año 2021')
    expect(carRecallScope({ ...recall, units: null, yearFrom: null })).toBe('')
  })

  it('no presta la autonomía del registro a otra generación o a un híbrido', () => {
    const car = { year: 2022, title: 'Tesla Model Y', marketSlug: 'tesla-model-y' }
    expect(matchesElectricGeneration(car)).toBe(false)
    const newer = { ...car, year: 2023 }
    expect(matchesElectricGeneration(newer)).toBe(true)
    expect(matchesElectricGeneration({ ...newer, marketSlug: 'porsche-macan' })).toBe(false)
    expect(matchesElectricGeneration({ ...newer, marketSlug: 'mini-cooper', year: 2024 })).toBe(
      false
    )
    expect(matchesElectricGeneration({ ...newer, marketSlug: 'chery-qq', year: 2026 })).toBe(true)
    expect(matchesElectricGeneration({ ...newer, marketSlug: 'hyundai-ioniq' })).toBe(false)
    expect(matchesElectricGeneration({ ...newer, title: 'Híbrido enchufable' })).toBe(false)
  })

  it('dice la autonomía y la batería con el rango de las versiones', () => {
    const electric = { minKwh: 50, maxKwh: 61, minKm: 410, maxKm: 480, versions: 2 }
    expect(validCarCare({ ...doc, electric }, NOW)?.electric).toEqual(electric)
    expect(carElectricText(electric)).toBe('410 a 480 km, batería de 50 a 61 kWh')
    expect(carElectricText({ ...electric, minKm: 480, minKwh: 61 })).toBe(
      '480 km, batería de 61 kWh'
    )
  })

  it('el próximo service es el múltiplo de 10.000 que sigue', () => {
    expect(carNextService(75_000)).toEqual({ atKm: 80_000, inKm: 5_000 })
    expect(carNextService(80_000)).toEqual({ atKm: 90_000, inKm: 10_000 })
    expect(carNextService(null)).toBeNull()
  })

  it('la lista oficial se revalida: marca con su página, dólares con IVA, pasos ordenados, 60 días', () => {
    const valid = validCarCare({ ...doc, official }, NOW)?.official
    expect(valid).toEqual({
      brand: 'Peugeot',
      url: 'https://mantenimientopeugeot.com.uy/',
      readAt: '2026-12-03T08:00:00Z',
      steps: [
        { km: 10_000, minUsd: 241, maxUsd: 323 },
        { km: 20_000, minUsd: 353, maxUsd: 466 },
        { km: 30_000, minUsd: 281, maxUsd: 281 },
      ],
      electricSteps: [
        { km: 20_000, minUsd: 161, maxUsd: 161 },
        { km: 40_000, minUsd: 423, maxUsd: 423 },
      ],
      fromYear: null,
    })
    const broken = [
      { url: 'https://mantenimientoopel.com.uy/' },
      { brand: 'Fiat', url: 'https://otro.com.uy/' },
      { currency: 'UYU' },
      { ivaIncluded: false },
      { readAt: '2026-09-01T00:00:00Z' },
      { steps: [ten(20_000, 300), ten(10_000, 200)] },
      { steps: [ten(10_000, 30_000)] },
      { steps: [], electricSteps: null },
      { electricSteps: [{ km: 'x' }] },
    ]
    for (const change of broken)
      expect(
        validCarCare({ ...doc, official: { ...official, ...change } }, NOW)?.official
      ).toBeNull()
    // BYD sólo por http, y sólo con su marca.
    expect(
      validCarCare(
        {
          ...doc,
          official: { ...official, brand: 'BYD', url: 'http://mantenimiento.byd.com.uy/' },
        },
        NOW
      )?.official?.brand
    ).toBe('BYD')
    // La lista sola alcanza para publicar el documento.
    expect(
      validCarCare({ marketSlug: 'peugeot-208', official, recalls: [] }, NOW)?.official
    ).not.toBeNull()
  })

  it('el próximo service oficial: el paso que sigue, y pasado el último la lista vuelve a empezar', () => {
    const care = validCarCare({ ...doc, official }, NOW)!.official
    const next = (km: number | null, electric = false, year = 2020) =>
      carOfficialNext(care, { km, year, electric })
    expect(next(15_000)).toMatchObject({ atKm: 20_000, inKm: 5_000, cycleKm: 30_000 })
    expect(next(15_000)!.step.minUsd).toBe(353)
    expect(next(0)).toMatchObject({ atKm: 10_000 })
    expect(next(30_000)).toMatchObject({ atKm: 40_000, inKm: 10_000, step: { km: 10_000 } })
    expect(next(125_000)).toMatchObject({ atKm: 130_000, step: { km: 10_000 } })
    expect(next(59_999)).toMatchObject({ atKm: 60_000, step: { km: 30_000 } })
    // Un eléctrico usa la lista de las eléctricas, que va cada 20.000 km.
    expect(next(45_000, true)).toMatchObject({ atKm: 60_000, step: { km: 20_000, minUsd: 161 } })
    expect(next(null)).toBeNull()
    expect(
      carOfficialNext({ ...care!, electricSteps: null }, { km: 1, year: 2024, electric: true })
    ).toBeNull()
    expect(
      carOfficialNext({ ...care!, steps: [] }, { km: 1, year: 2024, electric: false })
    ).toBeNull()
    // Una generación vieja que la lista no tiene.
    expect(
      carOfficialNext({ ...care!, fromYear: 2019 }, { km: 1, year: 2015, electric: false })
    ).toBeNull()
    expect(carOfficialNext(null, { km: 1, year: 2024, electric: false })).toBeNull()
  })

  it('dice el precio en dólares y su equivalente en pesos, redondeado a cien', () => {
    expect(carOfficialPriceText({ km: 10_000, minUsd: 281, maxUsd: 281 }, 40.9)).toBe(
      'US$\u00A0281 (≈ $ 11.500)'
    )
    expect(carOfficialPriceText({ km: 40_000, minUsd: 587, maxUsd: 1_004 }, 40)).toBe(
      'US$\u00A0587 a 1.004 (≈ $ 23.500 a 40.200)'
    )
    expect(carOfficialPriceText({ km: 10_000, minUsd: 281, maxUsd: 281 }, 0)).toBe('US$\u00A0281')
    expect(carOfficialPrice({ km: 10_000, minUsd: 281, maxUsd: 281 }, 40.9)).toEqual({
      usd: 'US$\u00A0281',
      uyu: '≈ $ 11.500',
    })
  })

  it('la ficha muestra la lista oficial junto al taller, con la lista de su combustible', () => {
    const vue = readFileSync(
      new URL('../../components/cars/OwnershipCosts.vue', import.meta.url),
      'utf8'
    )
    expect(vue).toContain('data-testid="car-next-service"')
    expect(vue).toContain('data-testid="car-next-official"')
    expect(vue).toMatch(
      /carOfficialNext\(props\.care\?\.official,[\s\S]*?electric: props\.costs\.fuel === 'electrico'/
    )
    expect(vue).toContain('carOfficialPrice(official.value.step, props.costs.usdUyu)')
  })
})
