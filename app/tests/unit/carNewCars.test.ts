import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { mergeCarBrandFacets, mergeCarFacets } from '../../utils/carFacets'
import {
  carNewFaq,
  carNewModelRows,
  carNewModelsSummary,
  type CarNewModelRow,
} from '../../utils/carNewModels'
import {
  carNewCarsLocation,
  carNewGapLabel,
  carNewPriceAmount,
  carNewPriceLabel,
  carNewPriceRow,
  carNewPriceSentence,
  carSameYearLocation,
  carUsedPriceRow,
  carUsedPriceSentence,
} from '../../utils/carNewPrice'
import {
  CARS_NEW_PATH,
  CARS_PATH,
  carsFiltered,
  carsLocation,
  carsQueryCleared,
  carsQueryParams,
  normalizeCarsQuery,
} from '../../utils/cars'
import { tableRowMatches } from '../../utils/tableTools'
import type {
  PublicCarNewModel,
  PublicCarNewPrice,
  PublicCarUsedPrice,
} from '../../utils/carsPublic'

const price = (over: Partial<PublicCarNewPrice> = {}): PublicCarNewPrice => ({
  priceUsd: 20_000,
  basis: 'model',
  year: 2026,
  adverts: 12,
  sellers: 5,
  gapUsd: 6_000,
  gap: 0.3,
  ...over,
})
const usedPrice = (over: Partial<PublicCarUsedPrice> = {}): PublicCarUsedPrice => ({
  priceUsd: 17_000,
  basis: 'model',
  year: 2026,
  adverts: 7,
  gapUsd: 3_000,
  gap: 0.15,
  ...over,
})
/** Los montos llevan un espacio que no corta; acá se compara el texto. */
const plain = (text: string) => text.replace(/\u00A0/g, ' ')
const car = { brand: 'Chevrolet', model: 'Onix', trim: 'LTZ' }

describe('la búsqueda de autos y sus 0 km', () => {
  it('sin decir nada es la de usados, con su orden de siempre', () => {
    const query = normalizeCarsQuery({})
    expect(query.estado).toBe('')
    expect(query.sort).toBe('opportunity')
    expect(carsLocation(query)).toEqual({ path: CARS_PATH, query: {} })
  })

  it('«los dos» viaja en la dirección del directorio; un valor inventado no', () => {
    const both = normalizeCarsQuery({ estado: 'todos', brand: 'fiat' })
    expect(carsLocation(both)).toEqual({
      path: CARS_PATH,
      query: { estado: 'todos', brand: 'fiat' },
    })
    expect(both.sort).toBe('recent')
    expect(carsFiltered(both)).toBe(true)
    expect(normalizeCarsQuery({ estado: 'usado' }).estado).toBe('')
  })

  it('los 0 km son otra página: la dirección no repite el estado, la API sí lo recibe', () => {
    const query = normalizeCarsQuery({ estado: '0km', brand: 'fiat' })
    expect(carsLocation(query)).toEqual({ path: CARS_NEW_PATH, query: { brand: 'fiat' } })
    expect(carsQueryParams(query)).toEqual({ estado: '0km', brand: 'fiat' })
    expect(carsFiltered(normalizeCarsQuery({ estado: '0km' }))).toBe(false)
  })

  it('un filtro que sólo cumple un usado no deja vacía la lista de 0 km', () => {
    const query = normalizeCarsQuery({
      estado: '0km',
      kmMax: '50000',
      yearMax: '2020',
      opportunity: '1',
      noRisk: '1',
      source: 'facebook',
      sale: 'rapida',
      sort: 'km_asc',
      fuel: 'electrico',
      priceMax: '30000',
    })
    expect(carsQueryParams(query)).toEqual({ estado: '0km', fuel: 'electrico', priceMax: '30000' })
  })

  it('repuestos, costo, consumo, puertas y color filtran y ordenan también los 0 km', () => {
    const asked = {
      estado: '0km',
      rep: 'facil',
      repcosto: 'economico',
      puntaje: 'alto',
      costMax: '9000',
      l100Max: '7',
      doors: '5',
      color: 'gris',
      size: 'chico',
      sort: 'cost_asc',
    }
    expect(carsQueryParams(normalizeCarsQuery(asked))).toEqual(asked)
    for (const sort of ['parts_easy', 'parts_cheap', 'rating', 'patente_asc', 'consumption_asc'])
      expect(normalizeCarsQuery({ estado: '0km', sort }).sort).toBe(sort)
  })

  it('limpiar los filtros conserva qué autos se miran', () => {
    const cleared = carsQueryCleared(
      normalizeCarsQuery({ estado: 'todos', brand: 'fiat', sort: 'price_asc' })
    )
    expect(carsQueryParams(cleared)).toEqual({ estado: 'todos', sort: 'price_asc' })
  })
})

describe('la diferencia contra un 0 km', () => {
  it('dice menos, más o casi lo mismo', () => {
    expect(carNewPriceLabel(price())).toBe('30 % menos que 0 km')
    expect(carNewPriceLabel(price({ gap: -0.12 }))).toBe('12 % más que 0 km')
    expect(carNewPriceLabel(price({ gap: 0.02 }))).toBe('Casi lo mismo que 0 km')
    expect(carNewGapLabel(0.3)).toBe('30 % menos')
  })

  it('con el modelo compara contra «desde»; con la versión, contra su precio', () => {
    expect(plain(carNewPriceAmount(price()))).toBe('desde US$ 20.000')
    expect(plain(carNewPriceAmount(price({ basis: 'version' })))).toBe('US$ 20.000')
    expect(plain(carNewPriceSentence({ ...car, newPrice: price() }))).toBe(
      'El Chevrolet Onix 2026 0 km más barato sale US$ 20.000: este usado pide US$ 6.000 menos.'
    )
    expect(plain(carNewPriceSentence({ ...car, newPrice: price({ basis: 'version' }) }))).toBe(
      'Un Chevrolet Onix 2026 LTZ 0 km sale unos US$ 20.000: este usado pide US$ 6.000 menos.'
    )
    expect(
      plain(carNewPriceSentence({ ...car, newPrice: price({ gap: -0.1, gapUsd: -2_000 }) }))
    ).toContain('US$ 2.000 más')
  })

  it('sólo pasa lo que el job pudo haber escrito', () => {
    expect(carNewPriceRow(price(), 2026)).toEqual(price())
    for (const broken of [
      null,
      'x',
      {},
      price({ priceUsd: 0 }),
      price({ gap: 1 }),
      { ...price(), basis: 'otra' },
      price({ adverts: 0 }),
      { ...price(), gapUsd: 'mucho' },
    ])
      expect(carNewPriceRow(broken, 2026)).toBeNull()
  })

  it('un usado de otro año no se compara, aunque la fila guardada traiga la cuenta vieja', () => {
    expect(carNewPriceRow(price(), 2015)).toBeNull()
    expect(carUsedPriceRow(usedPrice(), 2025)).toBeNull()
    expect(carUsedPriceRow(usedPrice(), 2026)).toEqual(usedPrice())
  })

  it('desde un 0 km dice cuánto sale comprarlo usado', () => {
    expect(plain(carUsedPriceSentence({ ...car, usedPrice: usedPrice() }))).toBe(
      'Por un Chevrolet Onix 2026 usado piden unos US$ 17.000: US$ 3.000 menos que por este 0 km.'
    )
    expect(
      plain(carUsedPriceSentence({ ...car, usedPrice: usedPrice({ basis: 'version', gap: 0.01 }) }))
    ).toBe(
      'Por un Chevrolet Onix 2026 LTZ usado piden unos US$ 17.000, casi lo mismo que por este 0 km.'
    )
  })

  it('el botón abre los 0 km y los usados de ese modelo y año en una sola lista, por precio', () => {
    const location = carSameYearLocation({
      brandSlug: 'fiat',
      marketSlug: 'fiat-strada',
      year: 2026,
    })
    expect(location).toEqual({
      path: CARS_PATH,
      query: {
        estado: 'todos',
        brand: 'fiat',
        model: 'fiat-strada',
        yearMin: '2026',
        yearMax: '2026',
        sort: 'price_asc',
      },
    })
  })

  it('lleva a los 0 km de su modelo', () => {
    expect(carNewCarsLocation({ brandSlug: 'fiat', marketSlug: 'fiat-strada' })).toEqual({
      path: CARS_NEW_PATH,
      query: { brand: 'fiat', model: 'fiat-strada' },
    })
  })
})

describe('las opciones de un filtro con los dos catálogos', () => {
  it('suma las repetidas y ordena de la más grande a la más chica', () => {
    const used = [
      { slug: 'fiat', name: 'Fiat', count: 10 },
      { slug: 'byd', name: 'BYD', count: 4 },
    ]
    const fresh = [
      { slug: 'byd', name: 'Byd', count: 9 },
      { slug: 'jaecoo', name: 'Jaecoo', count: 2 },
    ]
    expect(mergeCarFacets([used, fresh])).toEqual([
      { slug: 'byd', name: 'BYD', count: 13 },
      { slug: 'fiat', name: 'Fiat', count: 10 },
      { slug: 'jaecoo', name: 'Jaecoo', count: 2 },
    ])
    // Las listas que entraron quedan como estaban.
    expect(used[1]!.count).toBe(4)
  })

  it('ofrece una sola vez la marca que Mercado Libre lista con dos nombres', () => {
    const facets = [
      { slug: 'byd-auto', name: 'BYD auto', count: 19 },
      { slug: 'byd', name: 'BYD', count: 256 },
    ]
    expect(mergeCarBrandFacets(facets)).toEqual([{ slug: 'byd', name: 'BYD', count: 275 }])
  })
})

describe('la tabla de modelos 0 km', () => {
  const model = (id: string, fromUsd: number | null, gap: number | null): PublicCarNewModel => ({
    slug: `marca-${id}`,
    brandSlug: 'marca',
    brand: 'Marca',
    model: id.toUpperCase(),
    listings: 6,
    sellers: 4,
    fromUsd,
    fromYear: 2026,
    used:
      gap === null || fromUsd === null
        ? null
        : { year: 2026, medianUsd: Math.round(fromUsd * (1 - gap)), n: 9, gap },
  })
  const rows = (gaps: (number | null)[]): CarNewModelRow[] =>
    carNewModelRows(gaps.map((gap, index) => model(`m${index}`, 15_000 + index * 1_000, gap)))

  it('un modelo sin precio respaldado no entra; sin usados, entra sólo con el 0 km', () => {
    const [only, ...rest] = carNewModelRows([model('a', null, null), model('b', 18_000, null)])
    expect(rest).toEqual([])
    expect(only).toMatchObject({ name: 'Marca B', fromUsd: 18_000, usedUsd: null, gap: null })
  })

  it('un usado de otro año no entra en la comparación', () => {
    const old = model('a', 20_000, 0.3)
    old.used!.year = 2023
    expect(carNewModelRows([old])[0]).toMatchObject({ fromUsd: 20_000, usedUsd: null, gap: null })
  })

  it('no resume el ahorro con pocos modelos comparados', () => {
    expect(carNewModelsSummary(rows([0.2, 0.3, null]))).toMatchObject({ compared: 2, gap: null })
    const enough = carNewModelsSummary(rows([0.1, 0.1, 0.2, 0.2, 0.3, 0.3, 0.4, 0.4]))
    expect(enough?.gap).toBeCloseTo(0.25)
    expect(enough?.cheapest.name).toBe('Marca M0')
    expect(carNewModelsSummary([])).toBeNull()
  })

  it('las preguntas salen sólo con cifras de hoy', () => {
    expect(carNewFaq([])).toEqual([])
    const few = carNewFaq(rows([0.2]))
    expect(few.map(item => item.question).join()).not.toContain('Cuánto más barato')
    const all = carNewFaq(rows([0.1, 0.1, 0.2, 0.2, 0.3, 0.3, 0.4, 0.4]))
    expect(all).toHaveLength(3)
    expect(plain(all[0]!.answer)).toContain('Marca M0 (US$ 15.000)')
    expect(plain(all[1]!.answer)).toContain('25 %')
  })
})

describe('el buscador de la tabla de modelos 0 km', () => {
  it('«onix 0km» encuentra el Onix y no le cambia el orden a la tabla', () => {
    const page = readFileSync(resolve(__dirname, '../../pages/autos-0km-uruguay.vue'), 'utf8')
    const header = page.match(/key: 'name',[\s\S]*?\n {2}\}/)?.[0] ?? ''
    expect(header).toContain('text: row => `${row.name} 0 km 0km`')
    expect(header).toContain('sortValue: () => null')
    const cells = [{ text: 'Chevrolet Onix 0 km 0km', value: null }]
    for (const q of ['onix 0km', 'onix 0 km', '0km onix'])
      expect(tableRowMatches(cells, q, {}), q).toBe(true)
    expect(tableRowMatches(cells, 'gol 0km', {})).toBe(false)
  })
})
