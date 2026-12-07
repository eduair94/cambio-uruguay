import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

// The cards of the list beside the sale map (server/api/property-sales/tarjetas.get.ts): a
// handful of adverts by id. It is asked on every pan, so what it must never do is run unbounded
// or answer with something the catalogue would not show.
const data = vi.hoisted(() => ({
  rows: [] as any[],
  filters: [] as any[],
  selects: [] as any[],
  limits: [] as number[],
  headers: [] as any[],
  fail: false,
}))
vi.mock('../../server/models/PropertySaleCatalog', () => ({
  PropertySaleCatalogModel: {
    find: (filter: any) => {
      data.filters.push(filter)
      const chain: any = {
        select: (projection: any) => {
          data.selects.push(projection)
          return chain
        },
        maxTimeMS: (ms: number) => {
          data.limits.push(ms)
          return chain
        },
        lean: () => (data.fail ? Promise.reject(new Error('down')) : Promise.resolve(data.rows)),
      }
      return chain
    },
  },
}))
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('getQuery', (event: any) => event.query || {})
vi.stubGlobal('setResponseHeader', (_event: unknown, name: string, value: string) =>
  data.headers.push([name, value])
)
vi.stubGlobal('createError', (options: Record<string, unknown>) =>
  Object.assign(new Error(String(options.statusMessage)), options)
)
const cards = (await import('../../server/api/property-sales/tarjetas.get')).default
const { SALE_MAP_CARDS_MAX } = await import('../../utils/propertySalesMap')

const row = (id: string, amount = 150_000) => ({
  key: id,
  id,
  operation: 'sale',
  source: id.split('-')[0],
  listingId: id.split('-')[1],
  url: `https://example.com/${id}`,
  title: `Apartamento ${id}`,
  image: null,
  sellerName: '',
  department: 'Montevideo',
  locality: 'Montevideo',
  neighborhood: 'Cordón',
  propertyType: 'apartamento',
  bedrooms: 2,
  bathrooms: 1,
  areas: { built: 60, total: null, land: null, reported: null },
  price: { amount, currency: 'USD' },
  lastSeen: '2026-12-06T12:00:00.000Z',
})

beforeEach(() => {
  data.rows = []
  data.filters = []
  data.selects = []
  data.limits = []
  data.headers = []
  data.fail = false
})
afterAll(() => {
  vi.unstubAllGlobals()
})

describe('cards for the list beside the sale map', () => {
  it('answers in the order asked, whatever order the database returns', async () => {
    data.rows = [row('casasweb-3'), row('infocasas-1'), row('infocasas-2')]
    const result = await cards({ query: { keys: 'infocasas-2,casasweb-3,infocasas-1' } } as any)
    expect(result.items.map(item => item.key)).toEqual(['infocasas-2', 'casasweb-3', 'infocasas-1'])
  })

  it('asks only for adverts the catalogue shows, with a time limit and the card projection', async () => {
    data.rows = [row('infocasas-1')]
    await cards({ query: { keys: 'infocasas-1' } } as any)
    expect(data.filters[0].operation).toBe('sale')
    expect(data.filters[0].lastSeen.$gte).toBeTruthy()
    expect(data.filters[0].key).toEqual({ $in: ['infocasas-1'] })
    expect(data.limits).toEqual([10000])
    // A card, not the advert: no description and no gallery leave the database.
    expect(data.selects[0]).not.toHaveProperty('description')
    expect(data.selects[0]).not.toHaveProperty('images')
    expect(data.headers).toContainEqual(['cache-control', 'public, max-age=60, s-maxage=120'])
  })

  it('drops what is not an advert id, repeats, and anything past a screenful', async () => {
    const many = Array.from({ length: 40 }, (_, index) => `infocasas-${index + 1}`)
    await cards({
      query: { keys: ['infocasas-1', 'infocasas-1', '../etc', '$where', ...many].join(',') },
    } as any)
    const asked = data.filters[0].key.$in
    expect(asked).toHaveLength(SALE_MAP_CARDS_MAX)
    expect(new Set(asked).size).toBe(asked.length)
    expect(asked.every((id: string) => /^(?:infocasas|casasweb)-\d+$/.test(id))).toBe(true)
  })

  it('does not touch the database when nothing valid was asked', async () => {
    for (const keys of [undefined, '', 'nope', ['infocasas-1']])
      expect(await cards({ query: { keys } } as any)).toEqual({ items: [] })
    expect(data.filters).toHaveLength(0)
  })

  it('leaves out an advert that is gone or has no usable price, and keeps the rest', async () => {
    data.rows = [row('infocasas-1'), row('infocasas-2', 0)]
    const result = await cards({
      query: { keys: 'infocasas-1,infocasas-2,infocasas-3' },
    } as any)
    expect(result.items.map(item => item.key)).toEqual(['infocasas-1'])
  })

  it('answers 503 without caching when the database fails', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    data.fail = true
    await expect(cards({ query: { keys: 'infocasas-1' } } as any)).rejects.toMatchObject({
      statusCode: 503,
    })
    expect(data.headers).toContainEqual(['cache-control', 'no-store'])
    quiet.mockRestore()
  })
})
