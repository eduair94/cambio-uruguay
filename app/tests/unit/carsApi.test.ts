import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CarMarketResponse } from '../../utils/cars'
import { installNitroGlobals } from './helpers/nitro'

const connectDb = vi.fn()
const loadCarCatalogMeta = vi.fn()
const loadCarNewCatalogMeta = vi.fn().mockResolvedValue(null)
const loadCarOpportunities = vi.fn()
const loadCarMarket = vi.fn()
const loadCarModelInfo = vi.fn().mockResolvedValue(null)
const loadCarCare = vi.fn().mockResolvedValue(null)
const loadCarReport = vi.fn().mockResolvedValue(null)
const loadCarAdvisor = vi.fn().mockResolvedValue(null)
const loadCarFuelPrices = vi.fn().mockResolvedValue(null)
const findOneLean = vi.fn()
const findLean = vi.fn()
const countDocuments = vi.fn()
const aggregate = vi.fn()
const findOneNewLean = vi.fn()
const findNewLean = vi.fn()
const countNew = vi.fn()
const aggregateNew = vi.fn()
// La lista de modelos se guarda por proceso: la misma para todas las pruebas del archivo.
const modelsLean = vi.fn().mockResolvedValue([
  {
    generatedAt: '2026-12-26T12:00:00.000Z',
    snapshot: {
      slug: 'byd-dolphin',
      brand: 'BYD',
      brandSlug: 'byd',
      model: 'Dolphin',
      listings: 40,
      photo: 'https://http2.mlstatic.com/D_NQ_NP_2X_1-F.webp',
      offer: {
        fromUsd: 15_000,
        medianUsd: 18_000,
        body: 'hatchback',
        yearFrom: 2023,
        yearTo: 2026,
      },
    },
  },
  {
    generatedAt: '2026-12-26T12:00:00.000Z',
    snapshot: {
      slug: 'byd-e2',
      brand: 'BYD',
      brandSlug: 'byd',
      model: 'E2',
      listings: 7,
      offer: null,
    },
  },
])
const closedCopyLean = vi.fn().mockResolvedValue(null)
const chain = (lean: () => unknown) => {
  const query: Record<string, unknown> = {}
  for (const name of ['select', 'sort', 'skip', 'limit', 'maxTimeMS']) query[name] = () => query
  query.lean = lean
  return query
}
vi.mock('../../server/utils/db', () => ({ connectDb }))
vi.mock('../../server/utils/cars', async importOriginal => ({
  ...(await importOriginal<typeof import('../../server/utils/cars')>()),
  loadCarCatalogMeta,
  loadCarNewCatalogMeta,
  loadCarOpportunities,
  loadCarMarket,
  loadCarCare,
  loadCarModelInfo,
  loadCarReport,
  loadCarAdvisor,
}))
vi.mock('../../server/utils/carFuelPrices', () => ({
  loadCarFuelPrices,
}))
vi.mock('../../server/models/CarCatalog', () => ({
  CarCatalogModel: {
    findOne: () => chain(findOneLean),
    find: () => chain(findLean),
    countDocuments: () => ({ maxTimeMS: countDocuments }),
    aggregate: (pipeline: unknown) => ({ option: () => aggregate(pipeline) }),
  },
  // El catálogo aparte de los 0 km: con sus propias funciones, para ver quién lo lee.
  CarNewCatalogModel: {
    collection: { name: 'carnewcatalog' },
    findOne: () => chain(findOneNewLean),
    find: () => chain(findNewLean),
    countDocuments: () => ({ maxTimeMS: countNew }),
    aggregate: (pipeline: unknown) => ({ option: () => aggregateNew(pipeline) }),
  },
}))
vi.mock('../../server/models/CarMarketSnapshot', () => ({
  CarMarketSnapshotModel: { find: () => chain(modelsLean) },
}))
vi.mock('../../server/models/ClosedCopies', () => ({
  closedCopyKey: () => 'key',
  closedCopyModel: () => ({ findOne: () => chain(closedCopyLean) }),
}))
const { getRouterParam, getQuery } = installNitroGlobals()
vi.stubGlobal('setResponseHeader', vi.fn())

const listHandler = (await import('../../server/api/cars/index.get')).default
const fichaHandler = (await import('../../server/api/cars/ficha/[key].get')).default
const costsHandler = (await import('../../server/api/cars/costos/[key].get')).default
const marketHandler = (await import('../../server/api/cars/market/[slug].get')).default
const modelsHandler = (await import('../../server/api/cars/modelos.get')).default
const brandHandler = (await import('../../server/api/cars/marcas/[marca].get')).default
const opportunitiesHandler = (await import('../../server/api/car-opportunities.get')).default

const row = {
  key: 'ml-MLU700355317',
  brand: 'BYD',
  brandSlug: 'byd',
  model: 'F3',
  modelSlug: 'f3',
  marketSlug: 'byd-f3',
  title: 'Byd F3',
  year: 2017,
  km: null,
  price: 9500,
  currency: 'USD',
  priceUsd: 9500,
  priceConverted: false,
  permalink: 'https://auto.mercadolibre.com.uy/MLU-700355317-x-_JM',
  picture: 'https://tracker.example/x.jpg',
  firstSeen: '2026-09-16T00:00:00.000Z',
  lastSeen: '2026-09-16T00:00:00.000Z',
  flags: [],
  sellerId: 'SECRET',
  description: 'SECRET',
}

describe('publicCarRow', () => {
  it('rebuilds the size and the facts of the model, and drops malformed ones', async () => {
    const { publicCarRow } = await import('../../server/utils/cars')
    const read = (over: Record<string, unknown>) =>
      publicCarRow({ ...row, source: 'mercadolibre', ...over })
    expect(read({ size: { type: 'chico', basis: 'model', extra: 1 } }).size).toEqual({
      type: 'chico',
      basis: 'model',
    })
    expect(read({ size: { type: 'enorme', basis: 'model' } }).size).toBeNull()
    expect(read({}).size).toBeNull()
    const facts = {
      doors: { value: 5, basis: 'model_year', sellers: 12, extra: 1 },
      transmission: { value: 'tiptronic', basis: 'model', sellers: 9 },
    }
    expect(read({ modelFacts: facts }).modelFacts).toEqual({
      doors: { value: 5, basis: 'model_year', sellers: 12 },
      transmission: null,
      engine: null,
      seats: null,
      drivetrain: null,
    })
    expect(read({ modelFacts: { doors: { value: 5 } } }).modelFacts).toBeNull()
  })

  it('carries the fuel economy, rebuilt, and drops a malformed one', async () => {
    const { publicCarRow } = await import('../../server/utils/cars')
    const economy = {
      litersPer100Km: 6.7,
      city: 7.7,
      highway: 5.9,
      combined: null,
      basis: 'advert',
      sellers: null,
      extra: 'SECRET',
    }
    expect(
      publicCarRow({ ...row, source: 'mercadolibre', fuelEconomy: economy })?.fuelEconomy
    ).toEqual({
      litersPer100Km: 6.7,
      city: 7.7,
      highway: 5.9,
      combined: null,
      basis: 'advert',
      sellers: null,
    })
    expect(
      publicCarRow({
        ...row,
        source: 'mercadolibre',
        fuelEconomy: { litersPer100Km: 6.7, basis: 'guess' },
      })?.fuelEconomy
    ).toBeNull()
    expect(publicCarRow({ ...row, source: 'mercadolibre' })?.fuelEconomy).toBeNull()
  })

  // MLU700552753: priced at the stated cash price, the portal's number kept aside. The first deploy
  // wrote it to the catalogue and this projection dropped it: the card never said "figura US$ 8.990".
  it('carries the listed number when the price is the stated cash price', async () => {
    const { publicCarRow } = await import('../../server/utils/cars')
    expect(
      publicCarRow({ ...row, source: 'mercadolibre', price: 12990, listedPrice: 8990 })?.listedPrice
    ).toBe(8990)
    expect(publicCarRow({ ...row, source: 'mercadolibre' })?.listedPrice).toBeNull()
    expect(
      publicCarRow({ ...row, source: 'mercadolibre', listedPrice: 'x' })?.listedPrice
    ).toBeNull()
  })

  it('rebuilds the spec sheet key by key and the gallery URL by URL', async () => {
    const { publicCarRow } = await import('../../server/utils/cars')
    const sheet = {
      readAt: '2026-09-22T12:00:00.000Z',
      powerHp: 190,
      gears: 'six',
      drivetrain: 'espacial',
      steering: 'electrica',
      equipment: ['abs', 'jetpack', 'bluetooth'],
      missing: 'no',
      singleOwner: true,
      acceptsTrade: 'Sí',
      extra: 'SECRET',
    }
    const car = publicCarRow({
      ...row,
      source: 'mercadolibre',
      specs: sheet,
      pictures: [
        'https://http2.mlstatic.com/D_1.webp',
        'https://tracker.example/x.jpg',
        'https://http2.mlstatic.com/D_1.webp',
        'https://http2.mlstatic.com/D_2.webp',
      ],
    })
    expect(car.specs).toMatchObject({
      readAt: sheet.readAt,
      powerHp: 190,
      gears: null,
      drivetrain: null,
      steering: 'electrica',
      equipment: ['abs', 'bluetooth'],
      missing: [],
      singleOwner: true,
      acceptsTrade: null,
    })
    expect(JSON.stringify(car.specs)).not.toMatch(/SECRET|jetpack/)
    expect(car.pictures).toEqual([
      'https://http2.mlstatic.com/D_1.webp',
      'https://http2.mlstatic.com/D_2.webp',
    ])
    expect(
      publicCarRow({ ...row, source: 'mercadolibre', specs: { powerHp: 190 } }).specs
    ).toBeNull()
    expect(publicCarRow({ ...row, source: 'mercadolibre' })).toMatchObject({
      specs: null,
      pictures: [],
    })
  })

  it('keeps each source on its own permalink and picture hosts', async () => {
    const { publicCarRow } = await import('../../server/utils/cars')
    const facebook = publicCarRow({
      ...row,
      key: 'fb-1',
      source: 'facebook',
      permalink: 'https://www.facebook.com/marketplace/item/1268374875382121/',
      picture: 'https://scontent-yyz1-1.xx.fbcdn.net/v/x.jpg',
      currencyInferred: true,
      reference: { priceUsd: 5000, basis: 'year', updatedAt: '2026-09-17', extra: 'SECRET' },
    })
    expect(facebook).toMatchObject({
      source: 'facebook',
      sourceName: 'Facebook Marketplace',
      currencyInferred: true,
      reference: { priceUsd: 5000, basis: 'year', updatedAt: '2026-09-17' },
    })
    expect(facebook.picture).toBe('https://scontent-yyz1-1.xx.fbcdn.net/v/x.jpg')
    expect(JSON.stringify(facebook)).not.toContain('SECRET')
    expect(
      publicCarRow({
        ...row,
        source: 'facebook',
        permalink: 'https://auto.mercadolibre.com.uy/MLU-1',
      }).permalink
    ).toBe('')
    expect(
      publicCarRow({ ...row, source: 'clasiautos', picture: 'https://http2.mlstatic.com/x.jpg' })
        .picture
    ).toBeNull()
    const legacy = publicCarRow({ ...row, source: undefined })
    expect(legacy).toMatchObject({
      source: 'mercadolibre',
      sourceName: 'Mercado Libre',
      reference: null,
      currencyInferred: false,
    })
    expect(legacy.permalink).toBe('https://auto.mercadolibre.com.uy/MLU-700355317-x-_JM')
    expect(publicCarRow({ ...row, source: 'nope' }).source).toBe('mercadolibre')
  })
})

describe('used-car APIs', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    connectDb.mockResolvedValue(undefined)
    loadCarCatalogMeta.mockResolvedValue({
      key: 'uy-cars',
      freshDays: 4,
      generatedAt: 'g',
      usdUyu: 40,
      listings: 1,
      models: [],
      opportunities: 0,
      lastReadAt: null,
      lastFullReadAt: null,
      reportedTotal: null,
    })
    loadCarOpportunities.mockResolvedValue(null)
    loadCarMarket.mockResolvedValue(null)
    findOneLean.mockResolvedValue(row)
    findLean.mockResolvedValue([row])
    countDocuments.mockResolvedValue(1)
    aggregate.mockResolvedValue([])
    findNewLean.mockResolvedValue([{ ...row, key: 'ml-nuevo', condition: 'new', km: 0 }])
    countNew.mockResolvedValue(3)
    aggregateNew.mockResolvedValue([])
    loadCarNewCatalogMeta.mockResolvedValue(null)
    getQuery.mockReturnValue({})
  })

  it('lists adverts through the explicit projection', async () => {
    const page = (await listHandler({} as never)) as { items: Array<Record<string, unknown>> }
    expect(page.items).toHaveLength(1)
    expect(page.items[0]).not.toHaveProperty('sellerId')
    expect(page.items[0]).not.toHaveProperty('description')
    expect(page.items[0]!.picture).toBeNull()
  })
  it('los autos sin el dato no ocupan un lugar del tope de una faceta', async () => {
    aggregate.mockClear()
    await listHandler({} as never)
    for (const [pipeline] of aggregate.mock.calls) {
      // Lo que dice el aviso es una lista: se cuenta cada dicho.
      const stages = (pipeline as Array<Record<string, unknown>>).filter(
        stage => stage.$unwind !== '$advert.says'
      )
      expect(stages.map(stage => Object.keys(stage)[0])).toEqual(['$match', '$group', '$match'])
      expect(stages[2]).toEqual({ $match: { _id: { $nin: [null, ''] } } })
    }
  })
  it('una faceta trae las opciones con más avisos, hasta su tope', async () => {
    aggregate.mockResolvedValue(
      Array.from({ length: 30 }, (_, index) => ({ _id: `o${index}`, name: 'x', count: index }))
    )
    const page = (await listHandler({} as never)) as {
      facets: { departments: Array<{ slug: string; count: number }> }
    }
    expect(page.facets.departments).toHaveLength(19)
    expect(page.facets.departments[0]).toMatchObject({ slug: 'o29', count: 29 })
  })
  it('sin pedir 0 km no lee su catálogo, y dice cuántos hay para sumar', async () => {
    loadCarNewCatalogMeta.mockResolvedValue({ listings: 3, lastReadAt: 'ayer', models: ['x'] })
    const page = await listHandler({} as never)
    expect(page).toMatchObject({ total: 1, newCars: { listings: 3, lastReadAt: 'ayer' } })
    expect(JSON.stringify(page)).not.toContain('models":["x"]')
    for (const read of [findNewLean, countNew, aggregateNew]) expect(read).not.toHaveBeenCalled()
  })
  it('con los 0 km caídos los usados salen igual', async () => {
    loadCarNewCatalogMeta.mockRejectedValue(new Error('db'))
    expect(await listHandler({} as never)).toMatchObject({ total: 1, newCars: null })
  })
  it('con la base trabada una faceta vuelve vacía, los avisos salen y nada queda en caché', async () => {
    const header = vi.mocked(setResponseHeader)
    header.mockClear()
    aggregate.mockRejectedValueOnce(
      Object.assign(new Error('x'), { name: 'MongoServerError', code: 50 })
    )
    const page = (await listHandler({} as never)) as { total: number; items: unknown[] }
    expect(page).toMatchObject({ total: 1, facets: { brands: [] } })
    expect(page.items).toHaveLength(1)
    expect(header.mock.calls.map(call => call[2])).toEqual(['no-store'])
  })
  it('una faceta con un error propio sigue siendo un 503', async () => {
    aggregate.mockRejectedValueOnce(new TypeError('bug'))
    await expect(listHandler({} as never)).rejects.toMatchObject({ statusCode: 503 })
  })
  it('estado=0km lee sólo el catálogo de los 0 km', async () => {
    getQuery.mockReturnValue({ estado: '0km' })
    const page = await listHandler({} as never)
    expect(page).toMatchObject({ total: 3, items: [{ condition: 'new', km: 0 }] })
    for (const read of [findLean, countDocuments, aggregate]) expect(read).not.toHaveBeenCalled()
  })
  it('estado=todos suma los dos y pagina sobre la mezcla ordenada', async () => {
    getQuery.mockReturnValue({ estado: 'todos', page: '3', sort: 'price_asc' })
    aggregate.mockImplementation(pipeline =>
      Promise.resolve(JSON.stringify(pipeline).includes('$unionWith') ? [row] : [])
    )
    expect(await listHandler({} as never)).toMatchObject({ total: 4, page: 3 })
    const pipeline = aggregate.mock.calls
      .map(([stages]) => stages as Array<Record<string, any>>)
      .find(stages => stages.some(stage => stage.$unionWith))!
    const union = pipeline.find(stage => stage.$unionWith)!.$unionWith
    // Cada lado trae hasta el final de esta página, no el catálogo entero.
    expect(union.coll).toBe('carnewcatalog')
    expect(union.pipeline).toContainEqual({ $limit: 72 })
    expect(pipeline).toContainEqual({ $limit: 72 })
    expect(pipeline.slice(-3).map(stage => Object.keys(stage)[0])).toEqual([
      '$sort',
      '$skip',
      '$limit',
    ])
    expect(pipeline.at(-2)).toEqual({ $skip: 48 })
  })
  it('con los híbridos filtrados cuenta qué declaran de seguro, y sin ese dato la lista sale igual', async () => {
    const insuranceFuel = { hibrido: { factor: 1, adverts: 18, sellers: 8 } }
    loadCarAdvisor.mockResolvedValueOnce({ data: { costs: { insuranceFuel } } })
    getQuery.mockReturnValue({ fuel: 'hibrido' })
    expect(await listHandler({} as never)).toMatchObject({ insuranceFuel })
    loadCarAdvisor.mockRejectedValueOnce(new Error('db'))
    expect(((await listHandler({} as never)) as { items: unknown[] }).items).toHaveLength(1)
    loadCarAdvisor.mockClear()
    getQuery.mockReturnValue({ fuel: 'nafta' })
    await listHandler({} as never)
    expect(loadCarAdvisor).not.toHaveBeenCalled()
  })
  it('el desglose de la tarjeta da sólo los costos, y sin precios de nafta no inventa', async () => {
    getRouterParam.mockReturnValue('ml-MLU700355317')
    expect(await costsHandler({} as never)).toEqual({ costs: null })
    loadCarFuelPrices.mockResolvedValueOnce({
      asOf: 'hoy',
      latest: { super95: 87, gasoil50s: 62 },
    })
    loadCarAdvisor.mockResolvedValueOnce({ usdUyu: 40, data: { models: [], typicalDrop: 0.06 } })
    const { costs } = (await costsHandler({} as never)) as { costs: Record<string, unknown> }
    expect(costs).toMatchObject({ kmYear: 12_000, usdUyu: 40, insurance: { terceros: null } })
    findOneLean.mockResolvedValueOnce(null)
    await expect(costsHandler({} as never)).rejects.toMatchObject({ statusCode: 404 })
  })
  it('answers 503 while the catalogue is being prepared', async () => {
    loadCarCatalogMeta.mockResolvedValue(null)
    await expect(listHandler({} as never)).rejects.toMatchObject({ statusCode: 503 })
  })
  it('404s an invalid or unknown advert key and 503s a database failure', async () => {
    getRouterParam.mockReturnValue('ml-MLU1; drop')
    await expect(fichaHandler({} as never)).rejects.toMatchObject({ statusCode: 404 })
    getRouterParam.mockReturnValue('ml-MLU700355317')
    findOneLean.mockResolvedValue(null)
    await expect(fichaHandler({} as never)).rejects.toMatchObject({ statusCode: 404 })
    findOneLean.mockRejectedValue(new Error('down'))
    await expect(fichaHandler({} as never)).rejects.toMatchObject({ statusCode: 503 })
  })
  it('el que ya no se ofrece conserva su ficha: qué le pasó, sin teléfono ni oportunidad', async () => {
    getRouterParam.mockReturnValue('ml-MLU700355317')
    findOneLean.mockResolvedValue(null)
    const copy = (state: string) => ({
      ...row,
      picture: 'https://http2.mlstatic.com/D_1.jpg',
      hasContact: true,
      closed: { state, since: '2026-12-20', days: 12, listedExact: true },
    })
    loadCarOpportunities.mockResolvedValue({ items: [{ subject: { key: row.key } }] })
    closedCopyLean.mockResolvedValueOnce(copy('sold'))
    expect(await fichaHandler({} as never)).toMatchObject({
      car: {
        permalink: row.permalink,
        hasContact: false,
        closed: { state: 'sold', since: '2026-12-20', days: 12, exact: true },
      },
      opportunity: null,
    })
    // Un aviso que su dueño borró se cuenta sin sus fotos ni su enlace.
    closedCopyLean.mockResolvedValueOnce(copy('removed'))
    expect(await fichaHandler({} as never)).toMatchObject({
      car: { permalink: '', picture: null, pictures: [], closed: { state: 'removed' } },
    })
  })
  it('un 0 km tiene ficha y costos, comparado con los demás 0 km y nunca con usados', async () => {
    getRouterParam.mockReturnValue('ml-MLU700900')
    const fresh = {
      ...row,
      source: 'mercadolibre',
      key: 'ml-MLU700900',
      condition: 'new',
      km: 0,
      year: 2026,
      trim: 'GLX',
      price: 20_000,
      priceUsd: 20_000,
    }
    findOneLean.mockResolvedValue(null)
    findOneNewLean.mockResolvedValue(fresh)
    findNewLean.mockResolvedValue(
      [19_000, 19_500, 20_500, 21_000, 21_500].map((priceUsd, index) => ({
        ...fresh,
        key: `ml-MLU70090${index + 1}`,
        price: priceUsd,
        priceUsd,
      }))
    )
    findLean.mockClear()
    const detail = (await fichaHandler({} as never)) as {
      car: { key: string; condition?: string }
      cohort: unknown
      insight: { position: { n: number; basis: string } | null } | null
    }
    expect(detail.car).toMatchObject({ key: 'ml-MLU700900', condition: 'new' })
    expect(detail.cohort).toBeNull()
    expect(detail.insight?.position).toMatchObject({ n: 5, basis: 'version' })
    expect(findLean).not.toHaveBeenCalled()

    loadCarFuelPrices.mockResolvedValueOnce({
      asOf: 'hoy',
      latest: { super95: 87, gasoil50s: 62 },
    })
    loadCarAdvisor.mockResolvedValueOnce({ usdUyu: 40, data: { models: [], typicalDrop: 0.06 } })
    const { costs } = (await costsHandler({} as never)) as {
      costs: { patente: { basis: string } } | null
    }
    expect(costs?.patente.basis).toBe('new')
    findOneNewLean.mockReset()
    findNewLean.mockReset()
  })
  it('serves an advert even when optional market data fails', async () => {
    getRouterParam.mockReturnValue('ml-MLU700355317')
    loadCarMarket.mockRejectedValue(new Error('slow'))
    loadCarModelInfo.mockRejectedValueOnce(new Error('slow'))
    const detail = (await fichaHandler({} as never)) as {
      car: { key: string }
      cohort: unknown
      insight: { position: unknown } | null
      modelInfo: unknown
    }
    expect(detail.car.key).toBe('ml-MLU700355317')
    expect(detail.cohort).toBeNull()
    // Without the market the comparison still answers (no verdict), and a failed model read is null.
    expect(detail.insight).not.toBeNull()
    expect(detail.insight!.position).toBeNull()
    expect(detail.modelInfo).toBeNull()
  })
  it('drops the comparison instead of claiming there are no comparables when that read fails', async () => {
    getRouterParam.mockReturnValue('ml-MLU700355317')
    findOneLean.mockResolvedValue({ ...row, source: 'mercadolibre' })
    findLean.mockRejectedValue(new Error('slow'))
    const detail = (await fichaHandler({} as never)) as { car: { key: string }; insight: unknown }
    expect(detail.car.key).toBe('ml-MLU700355317')
    expect(detail.insight).toBeNull()
    findLean.mockReset()
  })
  it('404s an unknown model page and marks thin models non-indexable', async () => {
    getRouterParam.mockReturnValue('byd-f3')
    await expect(marketHandler({} as never)).rejects.toMatchObject({ statusCode: 404 })
    loadCarMarket.mockResolvedValue({
      version: 1,
      slug: 'byd-f3',
      brandSlug: 'byd',
      listings: 9,
      years: [],
      rows: [],
    })
    findLean.mockResolvedValue([])
    countDocuments.mockResolvedValue(0)
    expect(await marketHandler({} as never)).toMatchObject({
      indexable: false,
      listings: [],
      picks: [],
    })
  })
  it('shows the first adverts of a model, the three it points at and its neighbours', async () => {
    getRouterParam.mockReturnValue('byd-f3')
    loadCarMarket.mockResolvedValue({
      version: 1,
      slug: 'byd-f3',
      brand: 'BYD',
      model: 'F3',
      brandSlug: 'byd',
      listings: 14,
      offer: {
        fromUsd: 9500,
        medianUsd: 9900,
        body: 'sedan',
        cheapestKey: row.key,
        lowestKmKey: 'ml-MLU000000001',
        newestKey: row.key,
        trims: [],
      },
      years: [],
      rows: [],
    })
    countDocuments.mockResolvedValue(14)
    findLean.mockResolvedValue([
      row,
      ...Array.from({ length: 13 }, (_, i) => ({ ...row, key: `ml-MLU70000000${i}` })),
    ])
    const response = (await marketHandler({} as never)) as CarMarketResponse
    expect(response.indexable).toBe(true)
    expect(response.listings).toHaveLength(12)
    // El de menos km ya no está en el catálogo, y el más nuevo es el mismo que el más barato.
    expect(response.picks.map(pick => [pick.kind, pick.car.key])).toEqual([['cheapest', row.key]])
    expect(response.related.sameBrand.map(model => model.slug)).toEqual(['byd-dolphin'])
    expect(response.related.similar).toEqual([])
    expect(JSON.stringify(response)).not.toContain('SECRET')
    expect(await modelsHandler({} as never)).toEqual({
      generatedAt: '2026-12-26T12:00:00.000Z',
      models: [
        {
          slug: 'byd-dolphin',
          brand: 'BYD',
          brandSlug: 'byd',
          model: 'Dolphin',
          listings: 40,
          fromUsd: 15_000,
          medianUsd: 18_000,
          body: 'hatchback',
          photo: 'https://http2.mlstatic.com/D_NQ_NP_2X_1-F.webp',
          yearFrom: 2023,
          yearTo: 2026,
        },
      ],
      brands: [{ slug: 'byd', name: 'BYD', listings: 47, models: 2 }],
    })
  })
  it('answers a brand with every model that has a page and its first adverts, without private fields', async () => {
    getRouterParam.mockReturnValue('byd')
    findLean.mockResolvedValue([row])
    countDocuments.mockResolvedValue(47)
    const response = await brandHandler({} as never)
    expect(response.brand).toEqual({ slug: 'byd', name: 'BYD', listings: 47, models: 2 })
    // La portada lista los que se indexan; la marca, también los de cinco a nueve avisos.
    expect(response.models.map(model => model.slug)).toEqual(['byd-dolphin', 'byd-e2'])
    expect(response.listings.map(car => car.key)).toEqual(['ml-MLU700355317'])
    expect(response.indexable).toBe(true)
    expect(JSON.stringify(response)).not.toContain('SECRET')
    getRouterParam.mockReturnValue('nadie')
    await expect(brandHandler({} as never)).rejects.toMatchObject({ statusCode: 404 })
  })
  it('answers 503 for opportunities without a snapshot', async () => {
    await expect(opportunitiesHandler({} as never)).rejects.toMatchObject({ statusCode: 503 })
  })
})
