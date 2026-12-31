import { beforeEach, describe, expect, it, vi } from 'vitest'
import { installNitroGlobals } from './helpers/nitro'

const find = vi.fn()
const query = (rows: () => unknown[]) => {
  const chain = { select: () => chain, maxTimeMS: () => chain, lean: async () => rows() }
  return chain
}
let rentals: unknown[] = []
let sales: unknown[] = []
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
vi.mock('../../server/models/RentalListing', () => ({
  RentalListingModel: {
    find: (filter: unknown) => {
      find('rent', filter)
      return query(() => rentals)
    },
  },
}))
vi.mock('../../server/models/PropertySaleCatalog', () => ({
  PropertySaleCatalogModel: {
    find: (filter: unknown) => {
      find('sale', filter)
      return query(() => sales)
    },
  },
}))
const { getQuery } = installNitroGlobals()
vi.stubGlobal('useRuntimeConfig', () => ({ apiBaseServer: 'http://api' }))
const setResponseHeader = vi.fn()
vi.stubGlobal('setResponseHeader', setResponseHeader)
const backend = vi.fn()
vi.stubGlobal('$fetch', backend)
const handler = (await import('../../server/api/property-estimate/index.get'))
  .default as unknown as (event: unknown) => Promise<any>
const zones = (await import('../../server/api/property-estimate/zonas.get')).default as unknown as (
  event: unknown
) => Promise<any>

const asked = { operation: 'rent', department: 'Montevideo', zone: 'Pocitos', bedrooms: '2' }
const reply = {
  status: 'ok',
  generatedAt: '2026-12-30T15:00:00.000Z',
  usdUyu: 42,
  zone: { department: 'Montevideo', name: 'Pocitos' },
  season: null,
  estimate: {
    usd: 800,
    lowUsd: 600,
    highUsd: 1000,
    n: 40,
    scope: 'barrio',
    errorPct: 11,
    asking: null,
    time: [
      {
        source: 'infocasas',
        at: [{ gapPct: 0, asked: false, fromWeeks: 3, halfWeeks: 9, toWeeks: null }],
      },
    ],
    comparables: [
      { key: 'gone-1', usd: 790 },
      { key: 'depto-pocitos-1', usd: 810 },
    ],
  },
}
const rental = {
  key: 'depto-pocitos-1',
  title: 'Apartamento en Pocitos',
  department: 'Montevideo',
  neighborhood: 'Pocitos',
  offers: [{ image: 'javascript:alert(1)' }, { image: 'https://cdn.example/1.jpg' }],
  bedrooms: 2,
  area: 60,
  price: 33000,
  currency: 'UYU',
}

describe('GET /api/property-estimate', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    getQuery.mockReturnValue(asked)
    backend.mockResolvedValue(reply)
    rentals = [rental]
    sales = []
  })

  it('adds a card to each advert still published, and says nothing of the others', async () => {
    const got = await handler({})
    expect(got.estimate.comparables).toEqual([
      {
        key: 'depto-pocitos-1',
        usd: 810,
        path: '/alquileres/depto-pocitos-1',
        title: 'Apartamento en Pocitos',
        place: 'Pocitos · Montevideo',
        photo: 'https://cdn.example/1.jpg',
        bedrooms: 2,
        areaM2: 60,
        price: { amount: 33000, currency: 'UYU' },
      },
    ])
    expect(got.estimate.time).toEqual([
      { source: 'infocasas', at: [{ gapPct: 0, asked: false, halfWeeks: 9 }] },
    ])
    expect(find).toHaveBeenCalledWith(
      'rent',
      expect.objectContaining({ lastSeen: expect.anything() })
    )
  })

  it('still answers when the adverts cannot be read', async () => {
    find.mockImplementation(() => {
      throw new Error('mongo')
    })
    expect((await handler({})).estimate).toMatchObject({ usd: 800, comparables: [] })
    find.mockReset()
  })

  it('refuses a question without a zone and does not ask for it', async () => {
    getQuery.mockReturnValue({ operation: 'rent' })
    await expect(handler({})).rejects.toMatchObject({ statusCode: 400 })
    expect(backend).not.toHaveBeenCalled()
  })

  it('never keeps a failure: neither a dead backend nor one without fresh data', async () => {
    for (const answer of [() => Promise.reject(new Error('x')), () => Promise.resolve(null)]) {
      backend.mockImplementation(answer)
      await expect(handler({})).rejects.toMatchObject({ statusCode: 503 })
      await expect(zones({})).rejects.toMatchObject({ statusCode: 503 })
      expect(setResponseHeader).toHaveBeenLastCalledWith({}, 'cache-control', 'no-store')
    }
  }, 20_000)
})
