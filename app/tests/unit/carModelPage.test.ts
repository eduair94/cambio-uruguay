import { describe, expect, it } from 'vitest'
import {
  CAR_MODELS_INDEX,
  carModelBrands,
  carModelDescription,
  carModelFaq,
  carModelLinkRow,
  carModelPickKeys,
  carModelTitle,
  carModelTrimQuery,
  relatedCarModels,
  type CarModelIndexRow,
} from '../../utils/carModelPage'
import type { PublicCarMarketRow, PublicCarModelOffer } from '../../utils/carsPublic'
import { DESCRIPTION_MAX, titleFits } from '../../utils/liveRateSeo'

const plain = (text: string) => text.replace(/\u00A0/g, ' ')

const offer = (over: Partial<PublicCarModelOffer> = {}): PublicCarModelOffer => ({
  n: 19,
  fromUsd: 5490,
  medianUsd: 12_500,
  toUsd: 19_000,
  yearFrom: 2001,
  yearTo: 2020,
  body: 'sedan',
  cheapestKey: 'ml-MLU1',
  lowestKmKey: 'ml-MLU2',
  newestKey: 'ml-MLU3',
  trims: [
    { name: 'Titanium', n: 14, fromUsd: 9900, yearFrom: 2017, yearTo: 2020, searchable: true },
    { name: 'se plus', n: 2, fromUsd: 12_800, yearFrom: 2017, yearTo: 2017, searchable: false },
  ],
  ...over,
})
const model = (over: Partial<CarModelIndexRow> = {}): CarModelIndexRow => ({
  slug: 'ford-focus',
  brand: 'Ford',
  brandSlug: 'ford',
  model: 'Focus',
  listings: 24,
  fromUsd: 5490,
  medianUsd: 12_500,
  body: 'sedan',
  ...over,
})

describe('the title and description of a model page', () => {
  it('says how many are for sale and from how much', () => {
    expect(plain(carModelTitle('Ford Focus', 24, offer()))).toBe(
      'Ford Focus usados: 24 desde US$ 5.490'
    )
    expect(plain(carModelDescription('Ford Focus', 24, offer()))).toContain(
      '24 avisos de Ford Focus usado en Uruguay, desde US$ 5.490'
    )
  })

  it('drops the figures one by one before Google cuts the title', () => {
    const names = ['Volkswagen Gol', 'Mercedes-Benz Clase GLA', 'Great Wall Haval Jolion Hybrid']
    for (const name of names) {
      const title = carModelTitle(name, 1_234, offer({ fromUsd: 129_900 }))
      expect(titleFits(title), title).toBe(true)
      expect(title.startsWith(name)).toBe(true)
      const description = carModelDescription(name, 1_234, offer({ fromUsd: 129_900 }))
      expect(description.length, description).toBeLessThanOrEqual(DESCRIPTION_MAX)
    }
  })

  it('promises no price without an offer', () => {
    expect(carModelTitle('Ford Focus', 6, null)).toBe('Ford Focus usados en venta')
    expect(carModelDescription('Ford Focus', 6, undefined)).not.toContain('US$')
    expect(carModelFaq('Ford Focus', null, [], null)).toEqual([])
    expect(titleFits(CAR_MODELS_INDEX.title)).toBe(true)
    expect(CAR_MODELS_INDEX.description.length).toBeLessThanOrEqual(DESCRIPTION_MAX)
  })
})

describe('the adverts it points at', () => {
  it('never shows the same one twice', () => {
    expect(carModelPickKeys(offer({ newestKey: 'ml-MLU2' }))).toEqual([
      { kind: 'cheapest', key: 'ml-MLU1' },
      { kind: 'lowest-km', key: 'ml-MLU2' },
    ])
    expect(carModelPickKeys(offer({ lowestKmKey: null })).map(pick => pick.kind)).toEqual([
      'cheapest',
      'newest',
    ])
    expect(carModelPickKeys(null)).toEqual([])
  })

  it('links a version only when the directory returns exactly those adverts', () => {
    const market = { brandSlug: 'ford', slug: 'ford-focus' }
    const [titanium, sePlus] = offer().trims
    expect(carModelTrimQuery(market, titanium!)).toEqual({
      brand: 'ford',
      model: 'ford-focus',
      q: 'Titanium',
      sort: 'price_asc',
    })
    expect(carModelTrimQuery(market, sePlus!)).toBeNull()
  })
})

describe('the questions', () => {
  const year = (over: Partial<PublicCarMarketRow>): PublicCarMarketRow => ({
    year: 2017,
    trim: null,
    engine: null,
    transmission: null,
    n: 12,
    sellers: 12,
    p25: 11_000,
    median: 12_800,
    p75: 14_000,
    kmMedian: 110_000,
    ...over,
  })
  it('answers with the figures of the page', () => {
    const faq = carModelFaq('Ford Focus', offer(), [year({ year: 2018, n: 5 }), year({})], {
      year: 2009,
      priceUsd: 5490,
    })
    expect(faq.map(item => item.id)).toEqual(['precio', 'mas-barato', 'versiones', 'anio'])
    expect(plain(faq[1]!.answer)).toContain('Uno del 2009 que pide US$ 5.490')
    expect(faq[2]!.answer).toContain('Titanium (14 avisos), SE Plus (2 avisos)')
    expect(plain(faq[3]!.answer)).toContain('Del 2017: 12 avisos')
  })
  it('leaves out what the model has no data for', () => {
    expect(carModelFaq('Ford Focus', offer({ trims: [] }), [], null).map(item => item.id)).toEqual([
      'precio',
    ])
  })
})

describe('other models', () => {
  const rows = [
    model({
      slug: 'volkswagen-vento',
      brand: 'Volkswagen',
      brandSlug: 'volkswagen',
      model: 'Vento',
    }),
    model({ slug: 'ford-fiesta', model: 'Fiesta', body: 'hatchback', medianUsd: 9000 }),
    model(),
    model({ slug: 'kia-rio', brand: 'Kia', brandSlug: 'kia', model: 'Rio', medianUsd: 20_000 }),
    model({ slug: 'fiat-uno', brand: 'Fiat', brandSlug: 'fiat', model: 'Uno', body: 'hatchback' }),
    model({ slug: 'byd-f3', brand: 'BYD', brandSlug: 'byd', model: 'F3', medianUsd: null }),
  ]
  it('takes its brand, and other brands with the same body and price', () => {
    const related = relatedCarModels(rows, model())
    expect(related.sameBrand.map(row => row.slug)).toEqual(['ford-fiesta'])
    expect(related.similar.map(row => row.slug)).toEqual(['volkswagen-vento'])
    expect(relatedCarModels(rows, model({ medianUsd: null })).similar).toEqual([])
  })

  it('groups the hub by brand, most adverts first, and finds by brand and model', () => {
    const brands = carModelBrands([
      ...rows,
      model({
        slug: 'citroen-c3',
        brand: 'Citroën',
        brandSlug: 'citroen',
        model: 'C3',
        listings: 90,
      }),
    ])
    expect(brands.slice(0, 2).map(brand => [brand.name, brand.listings])).toEqual([
      ['Citroën', 90],
      ['Ford', 48],
    ])
    expect(carModelBrands(rows, ' FORD foc ').flatMap(brand => brand.models)).toEqual([model()])
    expect(carModelBrands(rows, 'citroen')).toEqual([])
    expect(carModelBrands(rows, 'zzz')).toEqual([])
  })

  it('says on the row how many and from how much', () => {
    const row = carModelLinkRow(model(), path => `/en${path}`)
    expect(row.href).toBe('/en/autos-usados-uruguay/precios/ford-focus')
    expect(plain(row.meta!)).toBe('24 avisos · desde US$ 5.490')
    expect(carModelLinkRow(model({ fromUsd: null, listings: 10 }), path => path).meta).toBe(
      '10 avisos'
    )
  })
})
