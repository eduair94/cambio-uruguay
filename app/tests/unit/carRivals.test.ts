import { describe, expect, it } from 'vitest'
import {
  carDifferences,
  buildCarRivals,
  carRivalsLocation,
  carRivalsText,
  carSameYearQuery,
} from '../../utils/carRivals'
import type { PublicCarListing } from '../../utils/carsPublic'

const car = (key: string, overrides: Partial<PublicCarListing> = {}): PublicCarListing =>
  ({
    key,
    brandSlug: 'volkswagen',
    marketSlug: 'volkswagen-gol',
    model: 'Gol',
    year: 2021,
    km: 60_000,
    priceUsd: 10_000,
    currencyInferred: false,
    ...overrides,
  }) as PublicCarListing

const own = car('propio')
const rivalsOf = (others: PublicCarListing[], self = own, dirty: PublicCarListing[] = []) =>
  buildCarRivals({
    car: self,
    listings: [self, ...others, ...dirty],
    clean: others,
    ceilingUsd: self.priceUsd * 1.05,
    trustedKm: item => item.km,
  })

describe('los iguales más baratos', () => {
  it('nombra el que menos pide y el de menos km por esta plata, sin repetir el mismo auto', () => {
    const rivals = rivalsOf([
      car('barato', { priceUsd: 8_500, km: 90_000 }),
      car('barato-y-mejor', { priceUsd: 9_000, km: 40_000 }),
      car('mas-caro-menos-km', { priceUsd: 10_400, km: 20_000 }),
      car('fuera-de-la-plata', { priceUsd: 11_000, km: 5_000 }),
    ])
    expect(rivals.cheaper).toBe(2)
    expect(rivals.cheaperWithFewerKm).toBe(1)
    expect(rivals.picks.map(pick => [pick.kind, pick.car.key])).toEqual([
      ['cheapest', 'barato'],
      ['fewer-km', 'mas-caro-menos-km'],
    ])
    expect(carRivalsText(rivals, own)).toEqual({
      tone: 'cheaper',
      title: 'Hay 2 Gol 2021 más baratos',
      note: 'De 4 sin deuda ni choque declarados. Uno, además, tiene menos kilómetros.',
    })
  })

  it('sólo mira el mismo año, y unos dólares de cotización no son «más barato»', () => {
    const rivals = rivalsOf([
      car('otro-anio', { priceUsd: 7_000, year: 2020 }),
      car('casi-igual', { priceUsd: 9_970 }),
    ])
    expect(rivals).toMatchObject({ listed: 2, clean: 1, cheaper: 0, picks: [] })
    expect(carRivalsText(rivals, own).title).toBe('Ningún Gol 2021 comparable pide menos')
  })

  it('dice por qué no cuentan los más baratos que quedaron afuera', () => {
    const dirty = ['a', 'b'].map(key => car(key, { priceUsd: 4_000 }))
    const rivals = rivalsOf([car('casi-igual', { priceUsd: 9_970 })], own, dirty)
    expect(rivals).toMatchObject({ listed: 4, clean: 1, cheaper: 0 })
    expect(carRivalsText(rivals, own).note).toBe(
      'Hay sólo otro sin deuda ni choque declarados. Los otros 2 declaran un problema o no confirman el precio.'
    )
  })

  it('el número del botón cuenta todos los publicados; la comparación, sólo los limpios', () => {
    const rivals = rivalsOf([], own, [car('chocado', { priceUsd: 4_000 })])
    expect(rivals).toMatchObject({ listed: 2, clean: 0, cheaper: 0, picks: [] })
    expect(carRivalsText(rivals, own).title).toBe('No hay otro Gol 2021 para comparar')
    expect(carRivalsText(rivalsOf([]), own).title).toBe('Es el único Gol 2021 publicado')
  })

  it('con la moneda deducida no afirma que haya otro más barato', () => {
    const self = car('propio', { currencyInferred: true })
    const rivals = rivalsOf([car('barato', { priceUsd: 5_000 })], self)
    expect(rivals).toMatchObject({ listed: 2, cheaper: 0, picks: [] })
    expect(carRivalsText(rivals, self).tone).toBe('none')
  })

  it('sin kilómetros creíbles no promete uno con menos', () => {
    const self = car('propio', { km: null })
    const rivals = rivalsOf([car('barato', { priceUsd: 9_000, km: 1_000 })], self)
    expect(rivals.cheaperWithFewerKm).toBe(0)
    expect(rivals.picks).toHaveLength(1)
  })

  it('el botón abre el modelo y el año, del más barato al más caro', () => {
    expect(carSameYearQuery(own)).toEqual({
      brand: 'volkswagen',
      model: 'volkswagen-gol',
      yearMin: '2021',
      yearMax: '2021',
      sort: 'price_asc',
    })
  })
})

describe('los iguales de un 0 km', () => {
  const fresh = (key: string, over: Partial<PublicCarListing> = {}) =>
    car(key, { condition: 'new', km: 0, year: 2026, priceUsd: 20_000, ...over })
  const self = fresh('propio')

  it('son los 0 km del modelo, de cualquier año, y no habla de deudas ni kilómetros', () => {
    const others = [fresh('a', { priceUsd: 18_000, year: 2027 }), fresh('b', { priceUsd: 22_000 })]
    const text = carRivalsText(rivalsOf(others, self), self)
    expect(text).toEqual({
      tone: 'cheaper',
      title: 'Hay un Gol 0 km más barato',
      note: 'Comparado con otros 2, de cualquier versión.',
    })
    expect(carRivalsText(rivalsOf([], self), self).title).toBe('Es el único Gol 0 km publicado')
  })

  it('el botón abre los 0 km del modelo, del más barato al más caro', () => {
    expect(carRivalsLocation(self)).toEqual({
      path: '/autos-0km-uruguay',
      query: { brand: 'volkswagen', model: 'volkswagen-gol', sort: 'price_asc' },
    })
    expect(carRivalsLocation(own)).toEqual({
      path: '/autos-usados-uruguay',
      query: carSameYearQuery(own),
    })
  })

  it('un año que la web no dice no es una diferencia', () => {
    const other = fresh('a', { year: 2025, yearInferred: true, priceUsd: 21_000 })
    expect(carDifferences(self, other)).toEqual([
      { what: 'price', tone: 'worse', text: 'US$ 1.000 más' },
    ])
  })
})

describe('carDifferences', () => {
  it('dice plata, km y año, y a quién le conviene cada cosa', () => {
    expect(carDifferences(own, car('a', { priceUsd: 8_800, km: 78_000, year: 2022 }))).toEqual([
      { what: 'price', tone: 'better', text: 'US$ 1.200 menos' },
      { what: 'km', tone: 'worse', text: '18.000 km más' },
      { what: 'year', tone: 'better', text: '1 año más nuevo' },
    ])
    expect(carDifferences(own, car('b', { priceUsd: 10_020, km: 60_200 }))).toEqual([
      { what: 'price', tone: 'same', text: 'mismo precio' },
    ])
  })
})
