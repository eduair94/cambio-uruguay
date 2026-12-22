import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CarQuestionSearchResponse } from '../../utils/carQuestions'
import { searchQuestion } from '../fixtures/carQuestions'
import { installNitroGlobals } from './helpers/nitro'

const mocks = vi.hoisted(() => ({
  findOne: vi.fn(),
  find: vi.fn(),
  listings: vi.fn(),
  listingsFilter: vi.fn(),
  meta: vi.fn(),
  advisor: vi.fn(),
}))
const chain = (lean: () => unknown) => {
  const query = {
    select: () => query,
    sort: () => query,
    limit: () => query,
    maxTimeMS: () => query,
    lean,
  }
  return query
}
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn(async () => undefined) }))
vi.mock('../../server/models/CarQuestion', () => ({
  CarQuestionModel: {
    findOne: (filter: unknown) => chain(() => mocks.findOne(filter)),
    find: () => chain(() => mocks.find()),
  },
}))
vi.mock('../../server/models/CarCatalog', () => ({
  CarCatalogModel: {
    find: (filter: unknown) => {
      mocks.listingsFilter(filter)
      return chain(() => mocks.listings())
    },
  },
}))
vi.mock('../../server/utils/cars', async importOriginal => ({
  ...(await importOriginal<typeof import('../../server/utils/cars')>()),
  loadCarCatalogMeta: mocks.meta,
  loadCarAdvisor: mocks.advisor,
}))
const { getRouterParam } = installNitroGlobals()
const header = vi.fn()
vi.stubGlobal('setResponseHeader', header)
const handler = (await import('../../server/api/cars/questions/[slug].get')).default as unknown as (
  event: unknown
) => Promise<CarQuestionSearchResponse>

const { slug, criteria, summary } = searchQuestion()
const doc = {
  slug,
  kind: 'search',
  criteria,
  models: [],
  asks: 2,
  lastAskedAt: null,
  summary,
  indexable: true,
  createdAt: new Date(),
  analyzedAt: new Date(),
}
const listing = (key: string, marketSlug: string) => ({
  key,
  marketSlug,
  source: 'carone',
  title: key,
  sellerId: 'PRIVATE',
  description: 'PRIVATE',
  lastSeen: new Date().toISOString(),
})

beforeEach(() => {
  vi.clearAllMocks()
  getRouterParam.mockReturnValue(slug)
  mocks.findOne.mockResolvedValue(doc)
  mocks.find.mockResolvedValue([doc])
  mocks.listings.mockResolvedValue([
    listing('carone-1', 'trike-eco-van'),
    listing('carone-2', 'renault-kwid'),
  ])
  mocks.meta.mockResolvedValue({ freshDays: 4, models: [] })
  mocks.advisor.mockResolvedValue(null)
})

describe('GET /api/cars/questions/<slug>', () => {
  it('serves the stored figures with live adverts, the models of the table first', async () => {
    const page = await handler({})
    expect(page.summary.total).toBe(27)
    expect(page.listings.map(car => car.key)).toEqual(['carone-2', 'carone-1'])
    expect(page.indexable).toBe(true)
    expect(JSON.stringify(page)).not.toContain('PRIVATE')
    // A deduced currency is not a published price.
    expect(mocks.listingsFilter.mock.calls[0]![0]).toMatchObject({
      currencyInferred: { $ne: true },
      transmission: 'automatica',
      year: { $gte: 2020 },
    })
  })

  it('stays out of the index when its figures are old', async () => {
    mocks.findOne.mockResolvedValue({ ...doc, analyzedAt: new Date(Date.now() - 11 * 86_400_000) })
    expect((await handler({})).indexable).toBe(false)
  })

  it('still answers without the adverts, and says so in the log', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mocks.listings.mockRejectedValue(new Error('timeout'))
    const page = await handler({})
    expect(page.listings).toEqual([])
    expect(page.summary.total).toBe(27)
    expect(warn).toHaveBeenCalledOnce()
    warn.mockRestore()
  })

  it('is a 404 for an unknown or invalid question and a 503, never cached, for a failure', async () => {
    mocks.findOne.mockResolvedValue(null)
    await expect(handler({})).rejects.toMatchObject({ statusCode: 404 })
    getRouterParam.mockReturnValue('../x')
    await expect(handler({})).rejects.toMatchObject({ statusCode: 404 })
    getRouterParam.mockReturnValue(slug)
    mocks.findOne.mockRejectedValue(new Error('down'))
    await expect(handler({})).rejects.toMatchObject({ statusCode: 503 })
    expect(header).toHaveBeenLastCalledWith({}, 'cache-control', 'no-store')
  })
})
