import { describe, expect, it } from 'vitest'
import {
  phoneDirectoryCards,
  phoneFacets,
  phoneFilterChips,
  phoneNormalizeQuery,
  phoneOffers,
  phoneQueryParams,
  phoneQueryWithout,
  phoneSearch,
} from '../../utils/phoneDirectory'
import type { PhoneHubCard } from '../../utils/phones'
import { normalizeSharePath } from '../../utils/sharedLinks'

const card = (
  brandLabel: string,
  familyLabel: string,
  storageGb: number,
  bestNewUyu: number | null,
  newSellers: number,
  used: PhoneHubCard['used'] = null
): PhoneHubCard => ({
  slug: `${brandLabel} ${familyLabel} ${storageGb}gb`.toLowerCase().replaceAll(' ', '-'),
  name: `${brandLabel} ${familyLabel} ${storageGb} GB`,
  brandLabel,
  familyLabel,
  storageGb,
  image: null,
  bestNewUyu,
  newSellers,
  used,
  lastSeen: '2026-12-28',
})
const cards = phoneDirectoryCards({
  brands: [
    {
      brand: 'apple',
      brandLabel: 'Apple',
      models: [
        card('Apple', 'iPhone 13', 128, 22000, 3),
        card('Apple', 'iPhone 17', 256, 50000, 6),
      ],
    },
    {
      brand: 'samsung',
      brandLabel: 'Samsung',
      models: [
        card('Samsung', 'Galaxy A17', 128, 9000, 5),
        card('Samsung', 'Galaxy A17', 256, 11000, 2),
      ],
    },
  ],
})
const search = (raw: Record<string, unknown>) =>
  phoneSearch(cards, phoneNormalizeQuery(raw)).map(item => item.slug)

describe('the search of the phone directory', () => {
  it('starts with every model in the order of the hub', () => {
    expect(search({})).toEqual(cards.map(item => item.slug))
    expect(phoneOffers(cards)).toBe(16)
  })

  it('takes several values in each list', () => {
    expect(search({ marca: 'samsung,apple', memoria: '256' })).toEqual([
      'apple-iphone-17-256gb',
      'samsung-galaxy-a17-256gb',
    ])
    expect(search({ modelo: 'samsung-galaxy-a17,apple-iphone-13' })).toHaveLength(3)
  })

  it('finds a model by its words, with the storage glued or apart', () => {
    expect(search({ q: 'a17 256gb' })).toEqual(['samsung-galaxy-a17-256gb'])
    expect(search({ q: 'IPHONE 128 GB' })).toEqual(['apple-iphone-13-128gb'])
    expect(search({ q: 'nokia' })).toEqual([])
  })

  it('limits the price, both ends included, and orders by it', () => {
    expect(search({ precioMin: '9000', precioMax: '11000', orden: 'precio_desc' })).toEqual([
      'samsung-galaxy-a17-256gb',
      'samsung-galaxy-a17-128gb',
    ])
    expect(search({ precioMax: '0' })).toEqual([])
  })
})

describe('new and used phones', () => {
  const mixed = phoneDirectoryCards({
    brands: [
      {
        brand: 'apple',
        brandLabel: 'Apple',
        models: [
          card('Apple', 'iPhone 15', 128, 34000, 4, { typicalUyu: 24500, adverts: 52 }),
          card('Apple', 'iPhone 16', 128, 36000, 5, { typicalUyu: 31500, adverts: 30 }),
          card('Apple', 'iPhone 17', 256, 54000, 6),
          card('Apple', 'iPhone 12', 128, null, 0, { typicalUyu: 13000, adverts: 32 }),
        ],
      },
    ],
  })
  const find = (raw: Record<string, unknown>) =>
    phoneSearch(mixed, phoneNormalizeQuery(raw)).map(item => item.model.replace('apple-', ''))

  it('filters by condition; both is the same as none', () => {
    expect(find({ estado: 'usado' })).toEqual(['iphone-15', 'iphone-16', 'iphone-12'])
    expect(find({ estado: 'nuevo' })).toEqual(['iphone-15', 'iphone-16', 'iphone-17'])
    expect(find({ estado: 'usado,nuevo' })).toEqual(find({}))
  })

  it('takes the price range from the chosen condition, or from either one', () => {
    expect(find({ precioMax: '25000' })).toEqual(['iphone-15', 'iphone-12'])
    expect(find({ precioMax: '25000', estado: 'nuevo' })).toEqual([])
    expect(find({ precioMin: '33000', precioMax: '40000' })).toEqual(['iphone-15', 'iphone-16'])
  })

  it('orders by the price it was asked for, and by what a used one saves', () => {
    expect(find({ orden: 'precio' })).toEqual(['iphone-12', 'iphone-15', 'iphone-16', 'iphone-17'])
    expect(find({ orden: 'precio', estado: 'nuevo' })[0]).toBe('iphone-15')
    expect(find({ orden: 'precio_desc' })[0]).toBe('iphone-17')
    expect(find({ orden: 'ahorro' }).slice(0, 2)).toEqual(['iphone-15', 'iphone-16'])
  })

  it('counts sellers of the new ones and adverts of the used ones', () => {
    expect(phoneOffers(mixed)).toBe(129)
    expect(phoneOffers(mixed, 'nuevo')).toBe(15)
    expect(phoneOffers(mixed, 'usado')).toBe(114)
    expect(
      phoneFacets(mixed, phoneNormalizeQuery({ memoria: '128', estado: 'nuevo' })).states
    ).toEqual([
      { value: 'nuevo', label: 'Nuevo', count: 2 },
      { value: 'usado', label: 'Usado', count: 3 },
    ])
  })
})

describe('the address of the phone directory', () => {
  it('writes back what it read, and nothing for the whole directory', () => {
    const params = {
      q: 'a17',
      estado: 'usado',
      marca: 'apple,samsung',
      modelo: 'samsung-galaxy-a17',
      memoria: '128,256',
      precioMin: '5000',
      precioMax: '15000',
      orden: 'precio',
    }
    expect(phoneQueryParams(phoneNormalizeQuery(params))).toEqual(params)
    expect(phoneQueryParams(phoneNormalizeQuery({}))).toEqual({})
    const shared = normalizeSharePath(`/celulares-uruguay?${new URLSearchParams(params)}`)!
    expect(Object.fromEntries(new URL(shared, 'https://cambio-uruguay.com').searchParams)).toEqual(
      params
    )
  })

  it('ignores what is not one of its values', () => {
    for (const precioMax of ['-1', 'Infinity', 'NaN', '1000001', '4e2', ''])
      expect(phoneNormalizeQuery({ precioMax }).precioMax).toBeNull()
    expect(phoneNormalizeQuery({ marca: '<script>', memoria: '100', orden: 'x' })).toEqual(
      phoneNormalizeQuery({})
    )
  })

  it('puts a range written backwards the right way round', () => {
    expect(phoneNormalizeQuery({ precioMin: '20000', precioMax: '5000' })).toMatchObject({
      precioMin: 5000,
      precioMax: 20000,
    })
  })
})

describe('what the filters offer', () => {
  it('counts each option with the other filters in place', () => {
    const facets = phoneFacets(cards, phoneNormalizeQuery({ marca: 'samsung', memoria: '256' }))
    expect(facets.brands.map(({ value, count }) => [value, count])).toEqual([
      ['apple', 1],
      ['samsung', 1],
    ])
    expect(facets.models).toEqual([
      { value: 'samsung-galaxy-a17', label: 'Samsung Galaxy A17', count: 1 },
    ])
    expect(facets.storages.map(({ label, count }) => [label, count])).toEqual([
      ['128 GB', 1],
      ['256 GB', 1],
    ])
  })

  it('names the filters in place and takes one away', () => {
    const query = phoneNormalizeQuery({
      marca: 'apple,samsung',
      modelo: 'apple-iphone-13',
      memoria: '1024',
      precioMax: '12000',
    })
    expect(phoneFilterChips(query, cards).map(chip => chip.label)).toEqual([
      'Apple o Samsung',
      'iPhone 13',
      '1 TB',
      'Hasta $\u00A012.000',
    ])
    expect(phoneQueryParams(phoneQueryWithout(query, ['marca', 'memoria']))).toEqual({
      modelo: 'apple-iphone-13',
      precioMax: '12000',
    })
  })
})
