import { describe, expect, it } from 'vitest'
import {
  carElectricText,
  carNextService,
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
const doc = { marketSlug: 'nissan-kicks', service, belt: null, electric: null, recalls: [recall] }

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
})
