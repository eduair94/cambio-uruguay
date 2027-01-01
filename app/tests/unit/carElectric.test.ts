import { describe, expect, it } from 'vitest'
import {
  carChargeText,
  carConnectorsText,
  carElectricRow,
  carFullChargeUyu,
  carRangeSource,
  formatCarBattery,
  formatCarRange,
} from '../../utils/carElectric'
import { carRangeFactSource, carSpecFacts, carSpecFactsEstimated } from '../../utils/carDetailHead'
import {
  carsFilterChips,
  carsListKey,
  carsMatch,
  carsQueryParams,
  carsSort,
  carsSortField,
  normalizeCarsQuery,
} from '../../utils/cars'
import type { PublicCarListing } from '../../utils/carsPublic'

const ROW = {
  range: { km: 395, basis: 'model', cycle: null },
  battery: { kwh: 39.4, basis: 'advert' },
  connectors: ['ccs2', 'tipo2', 'enchufe'],
  charge: { minutes: 390, speed: 'slow' },
}

describe('autonomía de un eléctrico', () => {
  it('escribe cada cifra, con «≈» si no la dice el aviso', () => {
    const ev = carElectricRow(ROW)
    expect(formatCarRange(ev)).toBe('≈ 395\u00A0km')
    expect(formatCarBattery(ev)).toBe('39,4\u00A0kWh')
    expect(carConnectorsText(ev)).toBe('Tipo 2 · CCS2')
    expect(carChargeText(ev)).toBe('6 h 30 min en carga lenta')
    expect(carFullChargeUyu(ev)).toBeGreaterThan(100)
    expect(carRangeSource(ev)).toContain('URSEA')
  })

  it('lo que llega mal de la base no se publica', () => {
    expect(carElectricRow(null)).toBeNull()
    expect(carElectricRow({ range: { km: 5000, basis: 'advert' } })).toBeNull()
    expect(carElectricRow({ range: { km: 300, basis: 'otro' } })).toBeNull()
  })

  it('filtra desde un mínimo y se puede quitar', () => {
    const query = normalizeCarsQuery({ autonomiaMin: '300' })
    expect(carsMatch(query, new Date(), 10)['ev.range.km']).toEqual({ $gte: 300 })
    expect(carsQueryParams(query).autonomiaMin).toBe('300')
    expect(carsListKey(query)).not.toBe(carsListKey(normalizeCarsQuery({})))
    expect(carsFilterChips(query).map(chip => [chip.label, chip.keys])).toContainEqual([
      'Autonomía desde 300 km',
      ['autonomiaMin'],
    ])
  })

  it('ordena de mayor a menor y deja afuera al que no tiene el dato, también en 0 km', () => {
    for (const estado of ['', '0km', 'todos']) {
      const query = normalizeCarsQuery({ estado, sort: 'range_desc' })
      expect(query.sort).toBe('range_desc')
      expect(carsSort(query)).toEqual({ 'ev.range.km': -1, priceUsd: 1, key: 1 })
      expect(carsSortField(query)).toBe('ev.range.km')
    }
  })

  it('en la ficha, el «≈» de la autonomía lo explica su propia línea', () => {
    const car = { ev: carElectricRow(ROW), fuel: 'electrico' } as unknown as PublicCarListing
    const facts = carSpecFacts(car)
    expect(facts).toContainEqual({ label: 'Autonomía', value: '≈ 395\u00A0km' })
    expect(carSpecFactsEstimated(facts)).toBe(false)
    expect(carRangeFactSource(car, false)).toContain('URSEA')
    expect(carRangeFactSource({ ev: null }, true)).toContain('no dice la versión')
    expect(carRangeFactSource({ ev: null }, false)).toBeNull()
  })
})
