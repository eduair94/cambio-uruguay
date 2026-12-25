// Con la base trabada, el bloque de repuestos sale como estaba hace un rato y no como un 503.
// Sentry CAMBIO-URUGUAY-BACKEND-C, 25/12/2026 15:11 UTC (`/api/repuestos/:item`).
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({ stalled: false, reads: 0, headers: [] as string[] }))
const ROW = {
  brand: 'Chevrolet',
  piece: 'optica',
  condition: 'usado',
  priceUyu: 2500,
  modelSlugs: ['chevrolet-corsa'],
  modelNames: ['Corsa'],
}
vi.mock('../../server/models/CarPartListing', () => ({
  CarPartListingModel: {
    find: () => {
      const chain = {
        select: () => chain,
        maxTimeMS: () => chain,
        lean: () => {
          db.reads++
          return db.stalled
            ? Promise.reject(Object.assign(new Error('x'), { name: 'MongoServerError', code: 50 }))
            : Promise.resolve([ROW])
        },
      }
      return chain
    },
  },
}))
vi.mock('../../server/models/CarCatalog', () => ({ CarCatalogModel: {} }))
vi.mock('../../server/utils/cars', () => ({ loadCarCatalogMeta: async () => null }))
vi.mock('../../server/utils/carPartsPreview', () => ({ readCarPartsPreview: async () => null }))
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('getQuery', (event: { query: unknown }) => event.query)
vi.stubGlobal('setResponseHeader', (_event: unknown, _name: string, value: string) =>
  db.headers.push(value)
)
vi.stubGlobal('createError', (options: object) => Object.assign(new Error('http'), options))
const handler = (await import('../../server/api/repuestos/resumen.get'))
  .default as unknown as (event: { query: object }) => Promise<{ total: number }>

beforeEach(() => {
  db.stalled = false
  db.headers = []
})
afterAll(() => vi.unstubAllGlobals())

describe('GET /api/repuestos/resumen con la base trabada', () => {
  it('devuelve la última copia buena, sin dejarla en la caché', async () => {
    const good = await handler({ query: { marca: 'chevrolet' } })
    expect(good.total).toBe(1)
    db.stalled = true
    db.headers = []
    expect(await handler({ query: { marca: 'chevrolet' } })).toEqual(good)
    expect(db.headers).toEqual(['no-store'])
  })

  it('sin copia, la falla sigue saliendo como 503', async () => {
    db.stalled = true
    await expect(handler({ query: { marca: 'fiat' } })).rejects.toMatchObject({ statusCode: 503 })
    expect(db.headers).toEqual(['no-store'])
  })
})
