import { beforeEach, describe, expect, it, vi } from 'vitest'
import { installNitroGlobals } from './helpers/nitro'

const connectDb = vi.fn()
const lean = vi.fn()
const collation = vi.fn()
const aggregate = vi.fn<(stages: unknown[]) => { collation: typeof collation }>(() => ({
  collation,
}))
const buildRentalPage = vi.fn()
const rentalPageEvidenceStages = vi.fn()
const rentalPageIdentityStages = vi.fn(() => [{ $match: { identity: true } }])
const rentalPageReprice = vi.fn(value => value)
const rentalPageMarket = vi.fn(() => ({ status: 'insufficient' }))
const rentalPageSimilarKeys = vi.fn(() => ['peer'])
const rentalPageSimilarStages = vi.fn(() => [{ $match: { similar: true } }])
vi.mock('../../server/utils/db', () => ({ connectDb }))
const findClosedRental = vi.fn(async (): Promise<unknown> => null)
vi.mock('../../server/utils/closedRentals', () => ({ findClosedRental }))
vi.mock('../../server/models/RentalMeta', () => ({
  RentalMetaModel: { findOne: () => ({ select: () => ({ lean }) }) },
}))
// `findOne` is the gone page's lookup (rentalFichaGone.test.ts covers it): here the row is pruned.
vi.mock('../../server/models/RentalListing', () => ({
  RentalListingModel: {
    aggregate,
    findOne: () => ({ select: () => ({ maxTimeMS: () => ({ lean: async () => null }) }) }),
  },
}))
vi.mock('../../server/utils/rentalAvailability', () => ({
  loadRentalAvailabilityIndex: async () => ({}),
  annotateRentalAvailability: (property: unknown) => property,
}))
// Sin lista de Search Console por defecto: la higiene del índice no cambia nada (ver el último test).
let indexAllowlist: unknown = null
vi.mock('../../server/utils/rentalIndexAllowlist', () => ({
  loadRentalIndexAllowlist: () => Promise.resolve(indexAllowlist),
}))
// El enlace al barrio tiene su propio test (rentalBarrioServer); acá sólo se ve que llega a la respuesta.
const resolveIndexableBarrioLink = vi.fn(async () => ({
  path: '/alquiler/montevideo/pocitos',
  label: 'Pocitos',
}))
vi.mock('../../server/utils/rentalBarrio', () => ({
  RENTAL_BARRIO_LINK_TIMEOUT_MS: 1500,
  startIndexableRentalBarrioLinks: () => Promise.resolve(null),
  resolveIndexableBarrioLink,
}))
// El teléfono del anunciante: sólo el booleano viaja con la ficha (components/property/PhoneReveal.vue).
vi.mock('../../server/utils/propertyContactStore', () => ({
  propertyHasContact: vi.fn(async () => false),
}))
vi.mock('../../server/utils/rentalPage', () => ({
  buildRentalPage,
  rentalPageEvidenceStages,
  rentalPageIdentityStages,
  rentalPageReprice,
  rentalPageMarket,
  rentalPageSimilarKeys,
  rentalPageSimilarStages,
  RENTAL_PAGE_STALE_DAYS: 10,
}))
const { getRouterParam, getQuery } = installNitroGlobals()
const setResponseHeader = vi.fn()
const setResponseStatus = vi.fn()
vi.stubGlobal('setResponseHeader', setResponseHeader)
vi.stubGlobal('setResponseStatus', setResponseStatus)
const handler = (await import('../../server/api/rentals/ficha/[key].get')).default

describe('canonical rental page API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    connectDb.mockReset().mockResolvedValue(undefined)
    lean.mockReset().mockResolvedValue({ usdUyu: 40 })
    collation
      .mockReset()
      .mockResolvedValueOnce([{ key: 'canonical-key', offers: [] }])
      .mockResolvedValueOnce([{ key: 'peer', offers: [] }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ key: 'full-peer', offers: [] }])
    getRouterParam.mockReturnValue('canonical-key')
    getQuery.mockReturnValue({ monthlyMax: '1', source: 'facebook' })
    rentalPageEvidenceStages.mockReturnValue([{ $match: { peer: true } }])
    buildRentalPage.mockReturnValue({
      canonicalPath: '/alquileres/canonical-key',
      property: { key: 'canonical-key', offers: [] },
      similar: [],
    })
  })
  it('ignores user query parameters so canonical content does not change by entrance path', async () => {
    expect(await handler({} as any)).toEqual({
      canonicalPath: '/alquileres/canonical-key',
      property: { key: 'canonical-key', offers: [] },
      similar: [],
      // La etiqueta es la de la página del barrio, no la grafía cruda del aviso.
      barrioLink: { path: '/alquiler/montevideo/pocitos', label: 'Pocitos' },
      hasContact: false,
    })
    expect(getQuery).not.toHaveBeenCalled()
    expect(buildRentalPage).toHaveBeenCalledWith(
      { key: 'canonical-key', offers: [] },
      [{ key: 'full-peer', offers: [] }],
      40,
      false,
      { status: 'insufficient' }
    )
    expect(aggregate.mock.calls[0]![0]).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ $match: { source: 'facebook' } })])
    )
  })
  it('preserves an honest 404 for an absent/expired property instead of returning a thin 200', async () => {
    collation.mockReset().mockResolvedValue([])
    // Answered, not thrown: a thrown 404 gets Nitro's `no-cache`, and this one is edge-cacheable.
    // `canonical-key` names no department, so there is nothing to offer instead: a bare 404, which
    // keeps thirty seconds (rentalFichaGone.test.ts covers the five-minute one with alternatives).
    expect(await handler({} as any)).toMatchObject({ error: true, statusCode: 404 })
    expect(setResponseStatus).toHaveBeenCalledWith({}, 404, 'Rental property is not available')
    expect(setResponseHeader).toHaveBeenCalledWith(
      {},
      'cache-control',
      'public, max-age=0, s-maxage=30'
    )
    expect(buildRentalPage).not.toHaveBeenCalled()
    expect(aggregate).toHaveBeenCalledTimes(1)
  })
  it('una que ya no se ofrece es una página, sin indexar y sin teléfono', async () => {
    collation.mockReset().mockResolvedValue([])
    const property = { key: 'canonical-key', offers: [], closed: { state: 'sold' } }
    findClosedRental.mockResolvedValueOnce(property)
    buildRentalPage.mockReturnValue({
      property,
      similar: [],
      seo: { indexable: true, reasons: [] },
    })
    expect(await handler({} as any)).toMatchObject({
      property: { closed: { state: 'sold' } },
      seo: { indexable: false, reasons: ['closed'] },
      hasContact: false,
    })
    expect(setResponseStatus).not.toHaveBeenCalled()
  })
  it('si no se pueden leer las copias, el 404 es el de siempre', async () => {
    collation.mockReset().mockResolvedValue([])
    findClosedRental.mockRejectedValueOnce(new Error('DB unavailable'))
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      expect(await handler({} as any)).toMatchObject({ error: true, statusCode: 404 })
    } finally {
      log.mockRestore()
    }
  })
  it('returns 503 on dependency failure, including peer data, instead of false absence or zero benchmark', async () => {
    collation
      .mockReset()
      .mockResolvedValueOnce([{ key: 'canonical-key', offers: [] }])
      .mockRejectedValueOnce(new Error('DB unavailable'))
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      await expect(handler({} as any)).rejects.toMatchObject({ statusCode: 503 })
    } finally {
      log.mockRestore()
    }
  })
  it('rejects invalid keys before opening a connection', async () => {
    getRouterParam.mockReturnValue(' '.repeat(3))
    expect(await handler({} as any)).toMatchObject({ statusCode: 404 })
    expect(connectDb).not.toHaveBeenCalled()
  })
  it('sends an old dossier without measured search demand to noindex, keeping its canonical', async () => {
    buildRentalPage.mockReturnValue({
      canonicalPath: '/alquileres/canonical-key',
      property: { key: 'canonical-key', offers: [], firstSeen: '2026-05-01' },
      seo: { indexable: true, reasons: [], contentUpdatedAt: null },
      similar: [],
    })
    indexAllowlist = {
      asOf: new Date().toISOString().slice(0, 10),
      windowDays: 56,
      minImpressions: 5,
      paths: new Set(['/alquileres/otra-con-demanda']),
    }
    try {
      const page = await handler({} as any)
      expect(page.canonicalPath).toBe('/alquileres/canonical-key')
      expect(page.seo).toEqual({
        indexable: false,
        reasons: ['no_search_demand'],
        contentUpdatedAt: null,
      })
    } finally {
      indexAllowlist = null
    }
  })
})
