import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  carAlertCandidate,
  listingAlertInventoryUnchanged,
  listingAlertMarkUsed,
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
  pcFind: vi.fn(),
  pcMeta: vi.fn(),
  offerFind: vi.fn(),
  homeFind: vi.fn(),
  homeMeta: vi.fn(),
  boxFind: vi.fn(),
  boxMeta: vi.fn(),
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
vi.mock('../../server/models/ComputerCatalog', () => ({
  ComputerCatalogModel: { find: mocks.pcFind },
}))
vi.mock('../../server/models/ComputerMeta', () => ({ ComputerMetaModel: metaModel(mocks.pcMeta) }))
vi.mock('../../server/models/ComputerPartOffer', () => ({
  ComputerPartOfferModel: { find: mocks.offerFind },
}))
vi.mock('../../server/models/EquiparListing', () => ({
  EquiparListingModel: { find: mocks.homeFind },
}))
vi.mock('../../server/models/ContenedorListing', () => ({
  ContenedorListingModel: { find: mocks.boxFind },
}))
vi.mock('../../server/models/ContenedorMeta', () => ({
  ContenedorMetaModel: metaModel(mocks.boxMeta),
}))
vi.mock('../../server/utils/retailMeta', () => ({
  equiparProductosMeta: mocks.homeMeta,
  movilidadProductosMeta: mocks.homeMeta,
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
    expect(inventory.algorithm).toBe('car-search-v3')
    expect(inventory.sourceVersion).toBe('g1')
  })
  it('starts a new ledger when the rows first say what their text says, not at the deploy', async () => {
    mocks.carFind.mockReturnValue(chain([car('ml-MLU100001')]))
    mocks.carMeta.mockResolvedValue({ generatedAt: 'g1', meta: { advertFacts: true } })
    const { algorithm } = await readListingAlertInventory('car-search')
    expect(algorithm).toBe('car-search-v3+advert')
    const seen = { sourceVersion: 'g1' }
    expect(await listingAlertInventoryUnchanged('car-search', { ...seen, algorithm })).toBe(true)
    expect(
      await listingAlertInventoryUnchanged('car-search', { ...seen, algorithm: 'car-search-v3' })
    ).toBe(false)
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

describe('facts learned after the first appearance', () => {
  beforeEach(() => vi.clearAllMocks())

  it('reads them with the inventory, and only when a filter could select them', async () => {
    mocks.pcMeta.mockResolvedValue({ generatedAt: 'g1' })
    mocks.pcFind.mockReturnValue(
      chain([
        {
          slug: 'fb-100001',
          price: 500,
          currency: 'USD',
          gpuModel: 'rtx-3060',
          gpuDedicated: false,
          specCount: 2,
          opportunity: { tier: 'exploratoria', savingsPct: 20 },
        },
        { slug: 'fb-100002', price: 300, currency: 'USD', gpuModel: null, specCount: 4 },
      ])
    )
    const { marks } = await readListingAlertInventory('computer-search')
    expect(marks?.get('pc:fb-100001')).toEqual(['gpuModel', 'opportunity'])
    expect(marks?.get('pc:fb-100002')).toEqual(['specCount'])
  })
  it('are news only for the search that looks at them', () => {
    const used = (
      kind: Parameters<typeof listingAlertMarkUsed>[0],
      filters: object,
      mark: string
    ) => listingAlertMarkUsed(kind, filters as Record<string, string>, mark)
    expect(used('computer-search', { gpu: 'rtx-3060' }, 'gpuModel')).toBe(true)
    expect(used('computer-search', { gpu: 'rtx-3060' }, 'ramGb')).toBe(false)
    expect(used('computer-search', {}, 'gpuModel')).toBe(false)
    expect(used('computer-search', { oportunidad: '1' }, 'opportunity')).toBe(true)
    expect(used('computer-search', { oportunidad: '1' }, 'opportunity.tier')).toBe(false)
    expect(used('computer-search', { evidencia: 'solida' }, 'opportunity.tier')).toBe(true)
    // Several screen sizes are an `$or` in the directory's filter.
    expect(used('computer-search', { pantalla: 'chica,media' }, 'screenInches')).toBe(true)
    expect(used('car-search', { opportunity: '1' }, 'opportunity')).toBe(true)
    expect(used('car-search', { brand: 'fiat' }, 'opportunity')).toBe(false)
    expect(used('car-search', { tier: 'strict' }, 'opportunity.tier')).toBe(true)
    // By band, the exact figure learned later is not news: the band already matched.
    expect(used('moto-search', { cilindrada: 'hasta-125' }, 'displacement')).toBe(false)
    expect(used('moto-search', { ccMin: '125' }, 'displacement')).toBe(true)
    expect(used('pcpart-search', { buenas: '1' }, 'belowPct')).toBe(true)
    expect(used('pcpart-search', { pieza: 'gpu' }, 'belowPct')).toBe(false)
    expect(used('mower-search', { tipo: 'tractor' }, 'kind')).toBe(false)
  })
  it('every mark of a kind can be selected by some filter of its directory', async () => {
    // A mark no filter looks at would fill the ledger with events nobody can receive.
    const looks =
      (kind: Parameters<typeof listingAlertMarkUsed>[0], filters: object[]) => (mark: string) =>
        filters.some(item => listingAlertMarkUsed(kind, item as Record<string, string>, mark))
    const computer = looks('computer-search', [
      { marca: 'intel', familia: 'core-i5', cpuAnio: '2020', ramMin: '16', ssd: '1' },
      { procesador: 'cpu:core-i5-10400', gpu: 'rtx-3060', placa: 'gpu:rtx-3060', dedicada: '1' },
      { vramMin: '8', ramTipo: 'ddr4', discoMin: '512', pantalla: 'chica', linea: 'thinkpad' },
      { marcaEquipo: 'Lenovo', estado: 'good', vendedor: 'tienda', departamento: 'Salto' },
      {
        monitor: '1',
        servidor: '1',
        luzMax: '20',
        conDatos: '1',
        evidencia: 'solida',
        debajo: '1',
      },
    ])
    mocks.pcMeta.mockResolvedValue({ generatedAt: 'g1' })
    let projection: Record<string, number> = {}
    mocks.pcFind.mockImplementation(() => {
      const c = chain([{ slug: 'fb-100001' }]) as { select: unknown }
      c.select = (fields: Record<string, number>) => {
        projection = fields
        return c
      }
      return c
    })
    await readListingAlertInventory('computer-search')
    const facts = Object.keys(projection).filter(
      path => !['_id', 'slug', 'price', 'currency', 'currencyInferred'].includes(path)
    )
    expect(facts.length).toBeGreaterThan(15)
    expect(facts.filter(path => !computer(path))).toEqual([])
  })
})

describe('the directories of things for sale', () => {
  beforeEach(() => vi.clearAllMocks())

  it('links a computer to its page here and a home product to its original advert', async () => {
    mocks.pcMeta.mockResolvedValue({ generatedAt: 'g1' })
    mocks.pcFind.mockReturnValue(
      chain([{ slug: 'fb-100001', title: 'PC RTX 3060', price: 500, currency: 'USD', kind: 'pc' }])
    )
    const [pc] = await matchListingAlertCandidates('computer-search', {}, ['pc:fb-100001'], now)
    expect(pc).toMatchObject({ id: 'pc:fb-100001', title: 'PC RTX 3060' })
    expect(pc!.url).toContain('/computadoras-usadas-uruguay/')
    expect(pc!.link).toBeUndefined()

    mocks.homeMeta.mockResolvedValue({ generatedAt: new Date(now).toISOString() })
    const row = {
      listingId: 'ml:MLU1',
      title: 'Heladera James',
      price: 15000,
      currency: 'UYU',
      category: 'heladera',
      categoryLabel: 'Heladera',
      condition: 'used',
      source: 'ml',
      sellerName: 'x',
      url: 'https://articulo.mercadolibre.com.uy/MLU-1',
    }
    mocks.homeFind.mockReturnValue(chain([row]))
    const match = () =>
      matchListingAlertCandidates(
        'home-search',
        { categoria: 'heladera', condicion: 'usado' },
        ['home:ml:MLU1'],
        now
      )
    expect((await match())[0]).toMatchObject({
      id: 'home:ml:MLU1',
      url: '',
      link: row.url,
      facts: expect.arrayContaining(['Heladera', 'Usado']),
    })
    const [page, keys] = mocks.homeFind.mock.calls.at(-1)![0].$and
    expect(JSON.stringify(page)).toContain('heladera')
    expect(keys).toEqual({ listingId: { $in: ['ml:MLU1'] } })
    mocks.homeFind.mockReturnValue(chain([{ ...row, url: 'javascript:alert(1)' }]))
    expect((await match())[0]!.link).toBeUndefined()
  })
  it('keeps container homes and containers in their own alert', async () => {
    mocks.boxMeta.mockResolvedValue({ generatedAt: 'g1' })
    const box = { price: 5000, currency: 'USD', url: 'https://x.com/a', op: 'venta', title: 'x' }
    mocks.boxFind.mockReturnValue(
      chain([
        { ...box, listingId: 'ml:1', kind: 'casa' },
        { ...box, listingId: 'ml:2', kind: 'maritimo' },
      ])
    )
    const ids = async (ambito: string) =>
      (
        await matchListingAlertCandidates('container-search', { ambito }, [
          'cont:ml:1',
          'cont:ml:2',
        ])
      ).map(row => row.id)
    expect(await ids('casas')).toEqual(['cont:ml:1'])
    expect(await ids('contenedores')).toEqual(['cont:ml:2'])
  })
  it('reads again a directory whose rows may still be on their way', async () => {
    const generatedAt = new Date(Date.now() - 60_000).toISOString()
    mocks.homeMeta.mockResolvedValue({ generatedAt })
    mocks.homeFind.mockReturnValue(chain([{ listingId: 'ml:1', price: 5, currency: 'USD' }]))
    const early = await readListingAlertInventory('home-search')
    expect(await listingAlertInventoryUnchanged('home-search', early)).toBe(false)
    mocks.homeMeta.mockResolvedValue({
      generatedAt: new Date(Date.now() - 3_600_000).toISOString(),
    })
    const settled = await readListingAlertInventory('home-search')
    expect(await listingAlertInventoryUnchanged('home-search', settled)).toBe(true)
  })
})
