import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  carAlertCandidate,
  listingAlertInventoryUnchanged,
  matchListingAlertCandidates,
  motoAlertCandidate,
  partAlertCandidate,
  readListingAlertInventory,
  saleAlertCandidate,
} from '../../server/utils/listingAlertSources'

const mocks = vi.hoisted(() => ({
  carFind: vi.fn(),
  carMeta: vi.fn(),
  motoFind: vi.fn(),
  motoMeta: vi.fn(),
  saleFind: vi.fn(),
  saleAggregate: vi.fn(),
  saleMeta: vi.fn(),
  partFind: vi.fn(),
  partMeta: vi.fn(),
}))
/** Every query-builder method returns the same chain; `lean`/`option` resolve the rows. */
const { chain, metaModel } = vi.hoisted(() => {
  function chain(rows: unknown) {
    const c: Record<string, unknown> = {}
    for (const method of ['select', 'sort', 'limit', 'maxTimeMS', 'collation']) c[method] = () => c
    c.lean = async () => rows
    c.option = async () => rows
    return c
  }
  const metaModel = (lean: () => unknown) => ({
    findOne: () => ({ select: () => ({ lean }) }),
  })
  return { chain, metaModel }
})
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
vi.mock('../../server/models/CarCatalog', () => ({ CarCatalogModel: { find: mocks.carFind } }))
vi.mock('../../server/models/CarCatalogMeta', () => ({
  CarCatalogMetaModel: metaModel(mocks.carMeta),
}))
vi.mock('../../server/models/MotoCatalog', () => ({ MotoCatalogModel: { find: mocks.motoFind } }))
vi.mock('../../server/models/MotoCatalogMeta', () => ({
  MotoCatalogMetaModel: metaModel(mocks.motoMeta),
}))
vi.mock('../../server/models/CarPartListing', () => ({
  CarPartListingModel: { find: mocks.partFind },
}))
vi.mock('../../server/models/CarPartMeta', () => ({ CarPartMetaModel: metaModel(mocks.partMeta) }))
vi.mock('../../server/models/PropertySaleCatalog', () => ({
  PropertySaleCatalogModel: { find: mocks.saleFind, aggregate: mocks.saleAggregate },
  PropertySaleCatalogMetaModel: metaModel(mocks.saleMeta),
}))

const now = Date.parse('2026-10-17T12:00:00Z')
const car = (key: string, price = 9000) => ({
  key,
  title: 'Citroën Xsara 1.6',
  price,
  currency: 'USD',
  year: 2011,
  km: 150000,
  department: 'Montevideo',
  picture: 'https://http2.mlstatic.com/a.jpg',
  lastSeen: '2026-10-17T10:00:00.000Z',
})

describe('listing alert candidates', () => {
  it('builds a car candidate that links to its own page', () => {
    expect(carAlertCandidate(car('ml-MLU123456'))).toMatchObject({
      id: 'car:ml-MLU123456',
      propertyKey: 'car:ml-MLU123456',
      url: '/autos-usados-uruguay/ml-MLU123456',
      price: { amount: 9000, currency: 'USD' },
      facts: ['2011', '150.000 km', 'Montevideo'],
    })
    expect(carAlertCandidate({ ...car('not a key') })).toBeNull()
    expect(carAlertCandidate({ ...car('ml-MLU123456'), price: 0 })).toBeNull()
  })
  it('links a moto to its original advert only on Mercado Libre Uruguay over https', () => {
    const row = {
      key: 'ml-MLU99',
      title: 'Honda Wave 110',
      price: 1500,
      currency: 'USD',
      year: 2022,
      displacement: 110,
      department: 'Canelones',
      marketSlug: 'honda-wave',
      fuel: 'nafta',
      picture: null,
    }
    expect(
      motoAlertCandidate({ ...row, permalink: 'https://moto.mercadolibre.com.uy/MLU-99-honda' })
    ).toMatchObject({
      id: 'moto:ml-MLU99',
      link: 'https://moto.mercadolibre.com.uy/MLU-99-honda',
      facts: ['2022', '110 cc', 'Canelones'],
    })
    expect(motoAlertCandidate({ ...row, permalink: 'http://evil.example/x' })?.link).toBeUndefined()
    // Una cilindrada estimada se avisa como estimada, igual que en la página.
    expect(
      motoAlertCandidate({ ...row, displacementBasis: 'model', permalink: '' })?.facts
    ).toEqual(['2022', '≈ 110 cc', 'Canelones'])
    expect(
      motoAlertCandidate({ ...row, permalink: 'https://mercadolibre.com.uy.evil.example/x' })?.link
    ).toBeUndefined()
  })
  it('builds a sale candidate with rooms, area and place', () => {
    expect(
      saleAlertCandidate({
        key: 'infocasas-1',
        title: 'Apartamento en Pocitos',
        price: { amount: 180000, currency: 'USD' },
        propertyType: 'apartamento',
        bedrooms: 2,
        areas: { built: 80 },
        neighborhood: 'Pocitos',
        department: 'Montevideo',
        image: null,
      })
    ).toMatchObject({
      id: 'sale:infocasas-1',
      url: '/venta-viviendas-uruguay/infocasas-1',
      facts: ['Apartamento', '2 dorm.', '80 m²', 'Pocitos, Montevideo'],
      neighborhood: 'Pocitos',
      bedrooms: 2,
    })
  })
})

const part = (over: Record<string, unknown> = {}) => ({
  listingId: 'gil-123',
  kind: 'pieza',
  source: 'gil',
  sellerName: 'Autopartes Gil',
  title: 'Capot Fiat Uno 2010-2016',
  url: 'https://autopartesgil.com/producto/capot-fiat-uno/',
  system: 'carroceria',
  piece: 'capot',
  side: null,
  position: null,
  condition: 'usado',
  price: 4500,
  currency: 'UYU',
  priceUyu: 4500,
  brandSlug: 'fiat',
  brand: 'Fiat',
  modelSlugs: ['fiat-uno'],
  modelNames: ['Uno'],
  modelLabel: null,
  yearFrom: 2010,
  yearTo: 2016,
  oem: null,
  department: null,
  ...over,
})

describe('car part alerts', () => {
  beforeEach(() => vi.clearAllMocks())

  it('says which car it fits and links the original advert', () => {
    expect(partAlertCandidate(part())).toMatchObject({
      id: 'part:gil-123',
      title: 'Capot Fiat Uno 2010-2016',
      price: { amount: 4500, currency: 'UYU' },
      facts: ['Capot · Usado', 'Fiat Uno 2010 a 2016', 'Autopartes Gil'],
      link: 'https://autopartesgil.com/producto/capot-fiat-uno/',
    })
  })
  it('announces an advert without a price, and never a price that is a filler', () => {
    expect(partAlertCandidate(part({ price: null, priceUyu: null }))?.price.amount).toBe(0)
    expect(partAlertCandidate(part({ price: 1, priceUyu: null }))?.price.amount).toBe(0)
  })
  it.each([
    'https://evil.example/capot',
    'https://autopartesgil.com.evil.example/capot',
    'http://autopartesgil.com/capot',
    'https://www.facebook.com/profile/1',
  ])('leaves %s out of the email', url => {
    expect(partAlertCandidate(part({ url }))?.link).toBeUndefined()
  })
  it('reads the inventory by listingId and leaves the unpriced out of the price ledger', async () => {
    mocks.partMeta.mockResolvedValue({ generatedAt: 'g1' })
    mocks.partFind.mockReturnValue(
      chain([part(), part({ listingId: 'fb-99', price: null, priceUyu: null })])
    )
    const inventory = await readListingAlertInventory('part-search')
    expect(inventory.ids).toEqual(['part:fb-99', 'part:gil-123'])
    expect([...(inventory.prices?.keys() ?? [])]).toEqual(['part:gil-123'])
  })
  it('matches with the filter of the page, restricted to the new adverts', async () => {
    let filter: Record<string, unknown> = {}
    mocks.partFind.mockImplementation((query: Record<string, unknown>) => {
      filter = query
      return chain([part()])
    })
    const found = await matchListingAlertCandidates(
      'part-search',
      { marca: 'fiat', pieza: 'capot' },
      ['part:gil-123', 'car:ml-MLU1'],
      now
    )
    expect(found.map(item => item.id)).toEqual(['part:gil-123'])
    const [page, keys] = filter.$and as Record<string, unknown>[]
    expect(keys).toEqual({ listingId: { $in: ['gil-123'] } })
    expect(page!.$and).toContainEqual({ brandSlug: 'fiat' })
    expect(page!.$and).toContainEqual({ freshUntil: { $gte: new Date(now).toISOString() } })
    expect(page!.$and).toContainEqual({ unavailable: null })
  })
  it('knows when the directory was not published again since the last observation', async () => {
    mocks.partMeta.mockResolvedValue({ generatedAt: 'g1' })
    const seen = { algorithm: 'part-search-v1', sourceVersion: 'g1' }
    expect(await listingAlertInventoryUnchanged('part-search', seen)).toBe(true)
    expect(
      await listingAlertInventoryUnchanged('part-search', { ...seen, sourceVersion: 'g0' })
    ).toBe(false)
    expect(
      await listingAlertInventoryUnchanged('part-search', { ...seen, algorithm: 'older' })
    ).toBe(false)
    mocks.partMeta.mockResolvedValue(null)
    expect(await listingAlertInventoryUnchanged('part-search', seen)).toBe(false)
  })
})

describe('listing alert inventory', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })
  it('reads every key with its price between two identical catalogue versions', async () => {
    mocks.carMeta.mockResolvedValue({ generatedAt: 'g1' })
    mocks.carFind.mockReturnValue(chain([car('ml-MLU100002'), car('ml-MLU100001', 8000)]))
    const inventory = await readListingAlertInventory('car-search')
    expect(inventory.ids).toEqual(['car:ml-MLU100001', 'car:ml-MLU100002'])
    expect(inventory.prices?.get('car:ml-MLU100001')).toEqual({ amount: 8000, currency: 'USD' })
    expect(inventory.algorithm).toBe('car-search-v1')
    expect(inventory.sourceVersion).toBe('g1')
  })
  it('keeps a car whose currency was deduced out of the price ledger', async () => {
    mocks.carMeta.mockResolvedValue({ generatedAt: 'g1' })
    mocks.carFind.mockReturnValue(
      chain([{ ...car('fb-1234567'), currencyInferred: true }, car('ml-MLU100001')])
    )
    const inventory = await readListingAlertInventory('car-search')
    expect(inventory.ids).toEqual(['car:fb-1234567', 'car:ml-MLU100001'])
    expect([...(inventory.prices?.keys() ?? [])]).toEqual(['car:ml-MLU100001'])
  })
  it('refuses a scan during which the catalogue was republished', async () => {
    mocks.carMeta.mockResolvedValueOnce({ generatedAt: 'g1' }).mockResolvedValueOnce({
      generatedAt: 'g2',
    })
    mocks.carFind.mockReturnValue(chain([car('ml-MLU100001')]))
    await expect(readListingAlertInventory('car-search')).rejects.toThrow(/changed/)
  })
  it('refuses an empty catalogue and a missing one', async () => {
    mocks.saleMeta.mockResolvedValue({ generatedAt: 'g1' })
    mocks.saleFind.mockReturnValue(chain([]))
    await expect(readListingAlertInventory('sale-search')).rejects.toThrow()
    mocks.motoMeta.mockResolvedValue(null)
    await expect(readListingAlertInventory('moto-search')).rejects.toThrow()
  })
})

describe('listing alert matching', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })
  it('runs the directory filter restricted to the candidate keys', async () => {
    mocks.carMeta.mockResolvedValue({ generatedAt: 'g1', meta: { key: 'uy-cars', freshDays: 4 } })
    let filter: Record<string, unknown> = {}
    mocks.carFind.mockImplementation((query: Record<string, unknown>) => {
      filter = query
      return chain([car('ml-MLU100001')])
    })
    const found = await matchListingAlertCandidates(
      'car-search',
      { brand: 'citroen', yearMin: '2010' },
      ['car:ml-MLU100001', 'car:ml-MLU100002'],
      now
    )
    expect(found.map(row => row.id)).toEqual(['car:ml-MLU100001'])
    expect(filter).toMatchObject({
      brandSlug: 'citroen',
      year: { $gte: 2010 },
      key: { $in: ['ml-MLU100001', 'ml-MLU100002'] },
      lastSeen: { $gte: '2026-10-13T12:00:00.000Z' },
    })
  })
  it('matches sales through the directory pipeline with the candidate keys', async () => {
    mocks.saleMeta.mockResolvedValue({ generatedAt: 'g1', usdUyu: 40 })
    let stages: Array<Record<string, unknown>> = []
    mocks.saleAggregate.mockImplementation((pipeline: Array<Record<string, unknown>>) => {
      stages = pipeline
      return chain([
        {
          key: 'infocasas-1',
          title: 'Casa',
          price: { amount: 100000, currency: 'USD' },
          propertyType: 'casa',
          department: 'Canelones',
        },
      ])
    })
    const found = await matchListingAlertCandidates(
      'sale-search',
      { department: 'Canelones' },
      ['sale:infocasas-1'],
      now
    )
    expect(found.map(row => row.id)).toEqual(['sale:infocasas-1'])
    expect(JSON.stringify(stages)).toContain('"infocasas-1"')
    expect(JSON.stringify(stages)).toContain('Canelones')
  })
  it('ignores ids of other kinds and malformed keys without querying', async () => {
    expect(
      await matchListingAlertCandidates('car-search', {}, ['moto:ml-1', 'car:bad key'], now)
    ).toEqual([])
    expect(mocks.carFind).not.toHaveBeenCalled()
  })
})
