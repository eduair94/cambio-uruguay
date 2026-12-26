import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  CAR_BRAND_MARKS,
  carBrandDescription,
  carBrandFaq,
  carBrandIndexable,
  carBrandSummary,
  carBrandTitle,
  carModelBodies,
  carModelBrands,
  carPagesLd,
  cheapestCarModel,
  filterCarModels,
  sortCarModels,
} from '../../utils/carBrandPage'
import type { CarModelIndexRow } from '../../utils/carModelPage'
import { DESCRIPTION_MAX, titleFits } from '../../utils/liveRateSeo'

const plain = (text: string) => text.replace(/\u00A0/g, ' ')
const model = (
  brand: string,
  name: string,
  listings: number,
  over: Partial<CarModelIndexRow> = {}
): CarModelIndexRow => ({
  slug: `${brand}-${name}`.toLowerCase(),
  brand,
  brandSlug: brand.toLowerCase().replaceAll(' ', '-').replace('ë', 'e'),
  model: name,
  listings,
  fromUsd: 5000,
  medianUsd: 9000,
  body: 'hatchback',
  photo: null,
  yearFrom: 2010,
  yearTo: 2024,
  ...over,
})
const rows = [
  model('Chevrolet', 'Onix', 400, { fromUsd: 8900, medianUsd: 13_000 }),
  model('Citroën', 'C3', 90),
  model('Chevrolet', 'S10', 80, { body: 'pickup', fromUsd: 6000, medianUsd: 19_000 }),
  model('BYD', 'F3', 40, { fromUsd: null, medianUsd: null, body: 'sedan' }),
  model('BYD auto', 'F0', 11),
]

describe('the makes of the hub', () => {
  it('counts every advert of the make, also those of models without a page', () => {
    const brands = carModelBrands(rows, new Map([['Chevrolet', 600]]))
    expect(brands.map(carBrandSummary)).toEqual([
      { slug: 'chevrolet', name: 'Chevrolet', listings: 600, models: 2 },
      { slug: 'citroen', name: 'Citroën', listings: 90, models: 1 },
      // Mercado Libre la lista con dos nombres.
      { slug: 'byd', name: 'BYD', listings: 51, models: 2 },
    ])
  })

  it('adds the adverts that write the name of the make in another way', () => {
    const totals = new Map([
      ['Citroën', 90],
      ['Citroen', 3],
      ['BYD', 50],
      ['Byd', 2],
      ['BYD auto', 11],
    ])
    const listings = carModelBrands(rows, totals).map(brand => [brand.slug, brand.listings])
    expect(listings).toEqual([
      ['chevrolet', 480],
      ['citroen', 93],
      ['byd', 63],
    ])
  })

  it('indexes a make with two models and enough adverts', () => {
    expect(carBrandIndexable({ models: 2, listings: 20 })).toBe(true)
    expect(carBrandIndexable({ models: 1, listings: 300 })).toBe(false)
    expect(carBrandIndexable({ models: 3, listings: 19 })).toBe(false)
  })

  it('has every logo it announces, and no other', () => {
    const sprite = readFileSync(
      new URL('../../public/img/autos/marcas.svg', import.meta.url),
      'utf8'
    )
    const ids = [...sprite.matchAll(/<symbol id="([^"]+)"/g)].map(match => match[1]!)
    expect(ids.sort()).toEqual([...CAR_BRAND_MARKS].sort())
  })
})

describe('filters and order', () => {
  const slugs = (found: readonly CarModelIndexRow[]) => found.map(row => row.model)
  it('finds by brand and model without accents, and by several body types', () => {
    expect(slugs(filterCarModels(rows, { search: ' CHEVROLET oni ' }))).toEqual(['Onix'])
    expect(slugs(filterCarModels(rows, { search: 'citroen' }))).toEqual(['C3'])
    expect(slugs(filterCarModels(rows, { search: null, bodies: ['pickup', 'sedan'] }))).toEqual([
      'S10',
      'F3',
    ])
    expect(filterCarModels(rows, { search: 'zzz' })).toEqual([])
  })

  it('orders by price with the unpriced last, and never touches the original', () => {
    expect(slugs(sortCarModels(rows, 'price'))).toEqual(['C3', 'F0', 'S10', 'Onix', 'F3'])
    expect(slugs(sortCarModels(rows, 'name'))).toEqual(['C3', 'F0', 'F3', 'Onix', 'S10'])
    expect(slugs(sortCarModels(rows, 'listings'))).toEqual(slugs(rows))
    expect(cheapestCarModel(rows)?.model).toBe('C3')
    expect(cheapestCarModel([rows[3]!])).toBeNull()
  })

  it('offers body types only when there are two to choose from', () => {
    expect(carModelBodies(rows)).toEqual(['hatchback', 'pickup', 'sedan'])
    expect(carModelBodies(rows.slice(0, 2))).toEqual([])
  })
})

describe('what the page of a make says', () => {
  const chevrolet = { slug: 'chevrolet', name: 'Chevrolet', listings: 2597, models: 29 }
  const models = [rows[0]!, rows[2]!]
  it('says how many and from how much, and always fits', () => {
    expect(plain(carBrandTitle(chevrolet, 3500))).toBe('Chevrolet usados: 2.597 desde US$ 3.500')
    for (const name of ['Volkswagen', 'Mercedes-Benz', 'Land Rover'])
      for (const from of [null, 12_345]) {
        expect(titleFits(carBrandTitle({ ...chevrolet, name }, from))).toBe(true)
        expect(carBrandDescription({ ...chevrolet, name }, models).length).toBeLessThanOrEqual(
          DESCRIPTION_MAX
        )
      }
  })

  it('answers with the figures of today, and stays quiet without them', () => {
    const answers = carBrandFaq(chevrolet, models).map(item => plain(item.answer))
    expect(answers[0]).toContain('un S10: el más barato pide US$ 6.000')
    expect(answers[1]).toContain('Onix (400 avisos), S10 (80 avisos)')
    expect(answers[2]).toContain('la mitad de los Onix pide menos de US$ 13.000')
    expect(carBrandFaq(chevrolet, [rows[3]!])).toEqual([])
  })

  it('lists the pages it leads to, with a photo only where there is one', () => {
    const ld = carPagesLd({
      name: 'Chevrolet usados',
      path: '/autos-usados-uruguay/marcas/chevrolet',
      items: [
        { name: 'Onix', path: '/a', image: 'https://x/1.webp' },
        { name: 'S10', path: '/b', image: null },
      ],
    }) as { mainEntity: { itemListElement: unknown[] } }
    expect(ld.mainEntity.itemListElement).toEqual([
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Onix',
        url: 'https://cambio-uruguay.com/a',
        image: 'https://x/1.webp',
      },
      { '@type': 'ListItem', position: 2, name: 'S10', url: 'https://cambio-uruguay.com/b' },
    ])
  })
})
