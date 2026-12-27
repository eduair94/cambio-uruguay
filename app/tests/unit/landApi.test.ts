import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  LAND_NOW,
  LAND_ZONES,
  landComparison,
  landMeta,
  landRow,
  landZoneOf,
} from './helpers/landRows'

const db = vi.hoisted(() => ({
  rows: [] as any[],
  meta: null as any,
  down: false,
  reads: 0,
  pipeline: [] as any[],
  headers: {} as Record<string, string>,
}))
vi.mock('../../server/utils/db', () => ({
  connectDb: async () => {
    if (db.down) throw new Error('mongo is down')
  },
}))
vi.mock('../../server/models/LandCatalog', () => {
  const one = (value: () => unknown) => {
    const query: any = { lean: async () => structuredClone(value()) }
    for (const name of ['select', 'maxTimeMS']) query[name] = () => query
    return query
  }
  return {
    LandMetaModel: { findOne: () => one(() => db.meta) },
    LandCatalogModel: {
      findOne: ({ key }: { key: string }) =>
        one(() => db.rows.find(row => row.key === key) ?? null),
      aggregate: (pipeline: any[]) => {
        db.reads++
        db.pipeline = pipeline
        const rows = structuredClone(db.rows)
        const query: any = { cursor: () => rows }
        query.option = () => query
        return query
      },
    },
  }
})
vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('getQuery', (event: any) => event.query ?? {})
vi.stubGlobal('getRouterParam', (event: any) => event.key)
vi.stubGlobal('setResponseHeader', (_event: unknown, name: string, value: string) => {
  db.headers[name] = value
})
vi.stubGlobal('createError', (options: any) =>
  Object.assign(new Error(options.statusMessage), options)
)

const DESCRIBED = 'Lote con monte de EUCALIPTOS, a pasos de la Laguna'
const ROWS = () => [
  landRow({ key: 'infocasas-1', rank: -80, freshAt: '2026-12-01' }),
  landRow({ key: 'infocasas-2', rank: -80, freshAt: '2026-12-24', description: DESCRIBED }),
  landRow({
    key: 'infocasas-3',
    rank: 90,
    title: "Chacra 'La Ñata' en Río Negro",
    compare: landComparison({ keys: ['infocasas-2', 'infocasas-99', 'infocasas-7'] }),
    twins: ['infocasas-1'],
    geo: { lat: -34.9, lng: -54.9, precision: 'approximate' },
  }),
  // Nobody saw it in months: it is stored, never offered.
  landRow({ key: 'infocasas-7', lastSeen: '2026-08-01T00:00:00.000Z' }),
]

/** Each test is a process that has read nothing yet. */
async function api() {
  vi.resetModules()
  const [list, map, zones, cards, detail] = (
    await Promise.all([
      import('../../server/api/land/index.get'),
      import('../../server/api/land/mapa.get'),
      import('../../server/api/land/zonas.get'),
      import('../../server/api/land/tarjetas.get'),
      import('../../server/api/land/ficha/[key].get'),
    ])
  ).map(module => module.default as any)
  return {
    list: (query = {}) => list({ query }),
    map: (query = {}) => map({ query }),
    zones: () => zones({}),
    cards: (claves: unknown) => cards({ query: { claves } }),
    detail: (key: unknown) => detail({ key }),
  }
}
const keys = (items: Array<{ key: string }>) => items.map(({ key }) => key.split('-')[1]).join('')

beforeEach(() => {
  vi.setSystemTime(LAND_NOW)
  Object.assign(db, { rows: ROWS(), meta: landMeta(), down: false, reads: 0, headers: {} })
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('the list', () => {
  it('answers with the best first and, among equals, the newest', async () => {
    const { list } = await api()
    const answer = await list()
    expect(answer).toMatchObject({ status: 'ok', total: 3, page: 1, pages: 1 })
    expect(keys(answer.items)).toBe('321')
    expect(answer.coverage.total).toBe(4)
    expect(db.headers['cache-control']).toContain('s-maxage')
  })

  it('shows the last page when the address asks for one past the end', async () => {
    db.rows = Array.from({ length: 30 }, (_, index) => landRow({ key: `infocasas-${index}` }))
    const { list } = await api()
    const answer = await list({ pagina: '999' })
    expect(answer).toMatchObject({ page: 2, pages: 2, total: 30 })
    expect(answer.items).toHaveLength(6)
    expect(await list({ tipo: 'campo', pagina: '7' })).toMatchObject({
      page: 1,
      pages: 1,
      total: 0,
    })
  })

  it.each([
    ['eucaliptos', '2'],
    ['LAGUNA eucaliptos', '2'],
    ['chacra la nata', '3'],
    ['chacra "la ñata"', '3'],
    ['rio negro', '3'],
    ['la barra', '321'],
    ['inmobiliaria del este', '321'],
    ['chacra eucaliptos', ''],
    ['.*', '321'],
    ['(((', '321'],
  ])('looks for «%s» in all the texts of an advert', async (q, expected) => {
    const { list, map } = await api()
    expect(keys((await list({ q })).items)).toBe(expected)
    expect((await map({ q })).total).toBe(expected.length)
  })

  it('does not break with what a bot writes in the address', async () => {
    const { list, map } = await api()
    const odd = ['__proto__', 'constructor', '-1', 'NaN', '1e999', '%00', '[object Object]', '🏡']
    for (const name of ['q', 'zona', 'tipo', 'inmobiliaria', 'claves', 'pagina', 'orden', 'debajo'])
      for (const value of [...odd, odd, { $ne: 1 }]) {
        const answer = await list({ [name]: value })
        expect(answer.status).toBe('ok')
        const drawn = await map({ [name]: value })
        const inPlaces = drawn.zones.reduce((sum: number, zone: any) => sum + zone.count, 0)
        expect(drawn.points.length + inPlaces + drawn.unplaced).toBe(answer.total)
      }
  })

  it('reads the catalogue once per publication', async () => {
    const { list, map } = await api()
    await Promise.all([list(), map(), list()])
    await list()
    expect(db.reads).toBe(1)
    // A minute later nothing was published.
    vi.setSystemTime(LAND_NOW + 61_000)
    await list()
    await vi.waitFor(() => expect(db.reads).toBe(1))
    db.rows = [landRow({ key: 'infocasas-50' })]
    db.meta = landMeta({ generatedAt: '2026-12-26T12:01:30.000Z' })
    vi.setSystemTime(LAND_NOW + 200_000)
    // Nobody waits for the new one: the previous answers while it is read.
    expect(keys((await list()).items)).toBe('321')
    await vi.waitFor(async () => expect(keys((await list()).items)).toBe('50'))
    expect(db.reads).toBe(2)
  })

  it('asks the database for no private field and no gallery', async () => {
    await (await api()).list()
    const project = db.pipeline.find(stage => stage.$project).$project
    expect(project).toMatchObject({ publicContact: 0, images: 0, history: 0, hash: 0 })
  })
})

describe('before the first publication, and with the database down', () => {
  it.each([
    ['nothing published', () => (db.meta = null)],
    ['a publication with no rows', () => (db.rows = [])],
  ])('says it is being prepared: %s', async (_name, arrange) => {
    arrange()
    const { list, map, zones, cards, detail } = await api()
    expect(await list()).toMatchObject({ status: 'preparing', items: [], total: 0, coverage: null })
    expect(await map()).toEqual({ points: [], zones: [], total: 0, unplaced: 0 })
    expect(await zones()).toEqual({ zones: [], without: 0, generatedAt: null })
    expect(await cards('infocasas-1')).toEqual({ items: [] })
    expect(db.headers['cache-control']).toBe('no-store')
    await expect(detail('infocasas-1')).rejects.toMatchObject({ statusCode: 404 })
  })

  it('answers 503 that nobody keeps, and recovers alone', async () => {
    db.down = true
    const { list, map, zones, cards, detail } = await api()
    for (const ask of [list, map, zones, () => cards('infocasas-1'), () => detail('infocasas-1')])
      await expect(ask()).rejects.toMatchObject({ statusCode: 503 })
    expect(db.headers['cache-control']).toBe('no-store')
    db.down = false
    expect((await list()).total).toBe(3)
  })

  it('keeps answering with what it has when the database goes away', async () => {
    const { list, detail } = await api()
    await list()
    db.down = true
    vi.setSystemTime(LAND_NOW + 120_000)
    expect((await list()).total).toBe(3)
    await vi.waitFor(() => expect(console.error).toHaveBeenCalled())
    expect((await list()).total).toBe(3)
    // The whole advert is only in the database.
    await expect(detail('infocasas-1')).rejects.toMatchObject({ statusCode: 503 })
  })
})

describe('the rest of the answers', () => {
  it('gives the cards asked for, in that order and only what is on offer', async () => {
    const { cards } = await api()
    const asked = [
      'infocasas-1,infocasas-7,infocasas-404',
      'infocasas-3',
      'infocasas-1',
      '__proto__',
    ]
    expect(keys((await cards(asked)).items)).toBe('13')
    expect(await cards(undefined)).toEqual({ items: [] })
  })

  it('lists the places with enough lots', async () => {
    const lots = {
      n: 9,
      sellers: 4,
      p25UsdM2: 1,
      medianUsdM2: 2,
      p75UsdM2: 3,
      medianUsd: 4,
      medianM2: 5,
    }
    db.meta = landMeta({ zones: [...LAND_ZONES, landZoneOf('rocha/centro', { lots })] })
    const { zones } = await api()
    const answer = await zones()
    expect(answer.zones.map(({ key }: any) => key)).toEqual(['rocha/centro'])
    expect(answer.without).toBe(LAND_ZONES.length)
  })

  it('says what lots ask in the place searched, when it is one and lots are among the kinds', async () => {
    const { list } = await api()
    const zoneOf = async (query: object) => (await list(query)).zone?.key ?? null
    const zona = 'maldonado/la-barra'
    expect(await zoneOf({ zona })).toBe(zona)
    expect(await zoneOf({ zona, tipo: 'terreno,chacra' })).toBe(zona)
    expect(await zoneOf({ zona, tipo: 'chacra' })).toBeNull()
    expect(await zoneOf({ zona: `${zona},rocha/centro` })).toBeNull()
    expect(await zoneOf({})).toBeNull()
  })

  it('tells where a withdrawn advert was, so the page can offer the rest of the place', async () => {
    const { detail } = await api()
    await expect(detail('infocasas-7')).rejects.toMatchObject({
      statusCode: 404,
      data: { zone: 'maldonado/la-barra' },
    })
    await expect(detail('infocasas-404')).rejects.toMatchObject({ data: { zone: null } })
  })

  it('opens an advert with what it was compared with and its twin, without the withdrawn ones', async () => {
    const { detail } = await api()
    const answer = await detail('infocasas-3')
    expect(answer.land.key).toBe('infocasas-3')
    expect(answer.zone.key).toBe('maldonado/la-barra')
    expect(keys(answer.comparables)).toBe('2')
    expect(keys(answer.twins)).toBe('1')
    expect(answer.nearby).toEqual([])
    expect(JSON.stringify(answer)).not.toMatch(/"rank"|"keys"|"places"/)
  })

  it('offers others of the place, never itself or its twin, when there is no comparison', async () => {
    db.rows[0].twins = ['infocasas-3']
    const { detail } = await api()
    expect(keys((await detail('infocasas-1')).nearby)).toBe('2')
  })

  it.each(['infocasas-7', 'infocasas-404', '__proto__', '', undefined, 'infocasas-1/x', '../meta'])(
    'has no page for %s',
    async key => {
      const { detail } = await api()
      await expect(detail(key)).rejects.toMatchObject({ statusCode: 404 })
      expect(db.headers['cache-control']).toBe('no-store')
    }
  )
})
