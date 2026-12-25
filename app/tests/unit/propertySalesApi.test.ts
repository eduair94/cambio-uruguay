import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

const data = vi.hoisted(() => ({
  meta: null as any,
  calls: [] as any[],
  headers: [] as any[],
  stall: '',
  staleCoverage: false,
  staleMeta: false,
}))
vi.mock('../../server/models/PropertySaleCatalog', () => ({
  PropertySaleCatalogModel: {
    aggregate: (pipeline: any[]) => {
      const call = { pipeline, collation: null as any, options: null as any, disk: false }
      data.calls.push(call)
      // `stall`: la faceta de ese campo se pasa de su maxTimeMS.
      const stalled =
        data.stall &&
        pipeline.some(
          stage => stage.$group?._id === data.stall || (data.stall === 'page' && stage.$skip === 0)
        )
      const result = (
        stalled
          ? Promise.reject(Object.assign(new Error('x'), { name: 'MongoServerError', code: 50 }))
          : Promise.resolve([])
      ) as any
      result.collation = (value: any) => {
        call.collation = value
        return result
      }
      result.allowDiskUse = (value: boolean) => {
        call.disk = value
        return result
      }
      result.option = (value: any) => {
        call.options = value
        return result
      }
      return result
    },
  },
}))
vi.mock('../../server/utils/propertyDeals', async original => ({
  ...(await original<typeof import('../../server/utils/propertyDeals')>()),
  loadPropertyDeals: async () => ({
    order: ['sale:infocasas:1', 'sale:infocasas:2'],
    byRow: new Map(),
  }),
}))
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
vi.mock('../../server/utils/propertySales', () => ({
  readPropertySalesMeta: () => Promise.resolve({ value: data.meta, stale: data.staleMeta }),
  loadPropertySalesCoverage: () =>
    Promise.resolve({
      value: { listings: 0, sources: [], computedAt: '2026-09-06' },
      stale: data.staleCoverage,
    }),
}))
vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('getQuery', (event: any) => event.query || {})
vi.stubGlobal('setResponseHeader', (_event: unknown, name: string, value: string) =>
  data.headers.push([name, value])
)
vi.stubGlobal('createError', (options: Record<string, unknown>) =>
  Object.assign(new Error(String(options.statusMessage)), options)
)
const list = (await import('../../server/api/property-sales/index.get')).default
const map = (await import('../../server/api/property-sales/mapa.get')).default

beforeEach(() => {
  data.meta = null
  data.calls = []
  data.headers = []
  data.stall = ''
  data.staleCoverage = false
  data.staleMeta = false
})
afterAll(() => {
  vi.unstubAllGlobals()
})
describe('sale API availability and bounded queries', () => {
  it.each([
    ['list', list],
    ['map', map],
  ] as const)(
    'returns 503 from %s while the catalogue has not been published',
    async (_name, handler) => {
      const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
      await expect(handler({ query: {} } as any)).rejects.toMatchObject({
        statusCode: 503,
        statusMessage: 'Property sales catalogue is being prepared',
      })
      expect(data.calls).toHaveLength(0)
      expect(data.headers).toContainEqual(['cache-control', 'no-store'])
      quiet.mockRestore()
    }
  )
  it('serves the adverts without a facet that timed out, and does not cache that answer', async () => {
    data.meta = { usdUyu: 40, total: 0, sources: [] }
    data.stall = '$neighborhood'
    const result = await list({ query: {} } as any)
    expect(result.facets.neighborhoods).toEqual([])
    expect(data.headers).toEqual([['cache-control', 'no-store']])
  })
  // Sentry CAMBIO-URUGUAY-BACKEND-C, 2026-12-25 07:18 UTC: el disco trabado 17 s, y /ventas en 503.
  it('serves the last good page of a search whose rows timed out, and does not cache it', async () => {
    data.meta = { usdUyu: 40, total: 0, sources: [] }
    const query = { department: 'Rocha' }
    await list({ query } as any)
    data.stall = 'page'
    data.headers = []
    const result = await list({ query } as any)
    expect(result).toMatchObject({ total: 0, page: 1, items: [] })
    expect(data.headers).toEqual([['cache-control', 'no-store']])
  })
  it('says when the coverage was counted, and does not cache an answer with an old count', async () => {
    data.meta = { usdUyu: 40, total: 0, sources: [] }
    data.staleCoverage = true
    const result = await list({ query: {} } as any)
    expect(result.coverage).toEqual({ listings: 0, sources: [], computedAt: '2026-09-06' })
    expect(data.headers).toEqual([['cache-control', 'no-store']])
  })
  it.each([
    ['list', list],
    ['map', map],
  ] as const)('does not cache a %s built on an old catalogue summary', async (_name, handler) => {
    data.meta = { usdUyu: 40, total: 0, sources: [] }
    data.staleMeta = true
    await handler({ query: {} } as any)
    expect(data.headers).toEqual([['cache-control', 'no-store']])
  })
  it('asks once more for a search without a copy, then fails', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    data.meta = { usdUyu: 40, total: 0, sources: [] }
    data.stall = 'page'
    await expect(list({ query: { department: 'Salto' } } as any)).rejects.toMatchObject({
      statusCode: 503,
    })
    const reads = data.calls.filter(call => call.pipeline.some((stage: any) => stage.$skip === 0))
    expect(reads).toHaveLength(2)
    quiet.mockRestore()
  })
  it.each([
    ['list', list],
    ['map', map],
  ] as const)(
    'distinguishes a valid empty %s and caps all database work',
    async (_name, handler) => {
      data.meta = { usdUyu: 40, total: 0, sources: [] }
      const result = await handler({
        query: { department: 'montevideo', q: 'terraza norte' },
      } as any)
      expect(result.total).toBe(0)
      expect(data.calls.length).toBeGreaterThan(0)
      for (const call of data.calls) {
        expect(call.options).toEqual({ maxTimeMS: 10000 })
        expect(call.collation).toEqual({ locale: 'es', strength: 1 })
        expect(call.pipeline[0].$match.operation).toBe('sale')
        expect(call.pipeline[0].$match.lastSeen.$gte).toBeTruthy()
      }
      expect(data.headers).toContainEqual(['cache-control', 'public, max-age=60, s-maxage=120'])
    }
  )
  it.each([
    ['list', list],
    ['map', map],
  ] as const)(
    'lets the %s sort spill to disk, since the projection runs after it',
    async (_name, handler) => {
      data.meta = { usdUyu: 40, total: 0, sources: [] }
      await handler({ query: {} } as any)
      // Every matching advert crosses this sort whole: `/api/rentals` reached
      // Mongo's 100 MiB in-memory limit with the same shape and answered 503.
      const sorted = data.calls.filter((call: any) =>
        call.pipeline.some((stage: any) => stage.$sort?._freshAt || stage.$sort?._displayPrice)
      )
      expect(sorted).toHaveLength(1)
      expect(sorted[0].disk).toBe(true)
    }
  )
  it('groups only adverts without published coordinates into zone markers', async () => {
    data.meta = { usdUyu: 40, total: 0, sources: [] }
    await map({ query: {} } as any)
    const zones = data.calls.find(call =>
      call.pipeline.some((stage: any) => stage.$group?._id?.neighborhood)
    )
    const zoneMatch = zones.pipeline.find((stage: any) => stage.$match?.$nor)?.$match
    expect(zoneMatch.department).toBe('Montevideo')
    expect(zoneMatch.$nor[0]).toHaveProperty('geo.lat')
    expect(zoneMatch.$nor[0]).toHaveProperty('geo.lng')
    expect(zoneMatch.$nor[0]).toHaveProperty('geo.precision')
  })

  const pinCall = () =>
    data.calls.find(call => call.pipeline.some((stage: any) => stage.$limit === 3000))
  const boxOf = (call: any) =>
    // The box, not the «has a published location» match that every map pipeline carries.
    call.pipeline.find((stage: any) => stage.$match?.['geo.lat'] && !stage.$match['geo.precision'])
      ?.$match

  it('draws up to 3.000 light pins: only their fields cross the sort and leave the database', async () => {
    data.meta = { usdUyu: 40, total: 0, sources: [] }
    const result = await map({ query: {} } as any)
    expect(result.limit).toBe(3000)
    const pins = pinCall()
    const sortAt = pins.pipeline.findIndex((stage: any) => stage.$sort)
    const before = pins.pipeline[sortAt - 1].$project
    const after = pins.pipeline.at(-1).$project
    for (const projection of [before, after]) {
      expect(projection).toHaveProperty('key')
      expect(projection).not.toHaveProperty('description')
      expect(projection).not.toHaveProperty('images')
      expect(projection).not.toHaveProperty('title')
      expect(projection).not.toHaveProperty('image')
    }
    // What the sort orders by has to survive the first projection, and nothing else of it leaves.
    for (const field of Object.keys(pins.pipeline[sortAt].$sort)) {
      expect(before).toHaveProperty(field)
      if (field !== 'key') expect(after).not.toHaveProperty(field)
    }
  })

  it('without a box counts no area and filters none', async () => {
    data.meta = { usdUyu: 40, total: 0, sources: [] }
    const result = await map({ query: {} } as any)
    expect(result.inArea).toBeNull()
    expect(data.calls).toHaveLength(4)
    expect(data.calls.some(call => boxOf(call))).toBe(false)
  })

  it('«search this area» keeps the pins of the box and counts them, not the totals', async () => {
    data.meta = { usdUyu: 40, total: 0, sources: [] }
    const result = await map({ query: { bbox: '-34.95,-56.25,-34.85,-56.10' } } as any)
    expect(result.inArea).toBe(0)
    expect(data.calls).toHaveLength(5)
    expect(boxOf(pinCall())).toEqual({
      'geo.lat': { $gte: -34.95, $lte: -34.85 },
      'geo.lng': { $gte: -56.25, $lte: -56.1 },
    })
    // The pins and the count of the area carry the box; the search's totals and the zones do not.
    expect(data.calls.filter(call => boxOf(call))).toHaveLength(2)
    for (const call of data.calls) {
      expect(call.options).toEqual({ maxTimeMS: 10000 })
      expect(call.pipeline[0].$match.operation).toBe('sale')
    }
  })

  it('ignores a box that is not one instead of answering an empty map', async () => {
    data.meta = { usdUyu: 40, total: 0, sources: [] }
    for (const bbox of ['1,2,3', '-34.85,-56.25,-34.95,-56.10', '40,-4,41,-3', ['a']]) {
      data.calls = []
      const result = await map({ query: { bbox } } as any)
      expect(result.inArea, String(bbox)).toBeNull()
      expect(data.calls.some(call => boxOf(call))).toBe(false)
    }
  })
})
