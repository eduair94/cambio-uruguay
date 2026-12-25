// La cobertura de /ventas con la base trabada: el conteo anterior, con SU hora y sin guardarse como
// nuevo. La primera versión del arreglo le ponía la hora de ahora y lo dejaba un minuto en memoria.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({ rows: [] as any[], stalled: false, reads: 0 }))
vi.mock('../../server/models/PropertySaleCatalog', () => ({
  PropertySaleCatalogModel: {
    aggregate: () => {
      db.reads++
      const result = (
        db.stalled
          ? Promise.reject(Object.assign(new Error('x'), { name: 'MongoServerError', code: 50 }))
          : Promise.resolve(db.rows)
      ) as any
      result.collation = () => result
      result.option = () => result
      return result
    },
  },
  PropertySaleCatalogMetaModel: {
    findOne: () => {
      const query: any = { select: () => query, maxTimeMS: () => query }
      query.lean = () =>
        db.stalled
          ? Promise.reject(Object.assign(new Error('x'), { name: 'MongoServerError', code: 50 }))
          : Promise.resolve({ generatedAt: '2026-12-25T06:21:00Z', usdUyu: 40, total: 7 })
      return query
    },
  },
}))
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
const { loadPropertySalesCoverage, readPropertySalesMeta } =
  await import('../../server/utils/propertySales')

beforeEach(() => {
  db.stalled = false
  vi.useFakeTimers({ now: new Date('2026-12-25T07:00:00Z') })
})
afterEach(() => vi.useRealTimers())

it('serves the old count with its own time, marked stale, and asks the database again', async () => {
  db.rows = [{ _id: 'infocasas', listings: 7, lastSeen: null }]
  const fresh = await loadPropertySalesCoverage()
  expect(fresh).toMatchObject({ stale: false, value: { listings: 7 } })

  db.stalled = true
  vi.setSystemTime(new Date('2026-12-25T07:18:00Z'))
  const old = await loadPropertySalesCoverage()
  expect(old).toEqual({ stale: true, value: fresh.value })
  expect(old.value.computedAt).toBe('2026-12-25T07:00:00.000Z')

  // La base vuelve segundos después: la copia vieja no puede tapar el conteo nuevo.
  db.stalled = false
  db.rows = [{ _id: 'infocasas', listings: 9, lastSeen: null }]
  vi.setSystemTime(new Date('2026-12-25T07:18:05Z'))
  expect(await loadPropertySalesCoverage()).toMatchObject({ stale: false, value: { listings: 9 } })
  expect(db.reads).toBe(3)
})

// Es la primera lectura del directorio: sin copia, tumbaba la página antes de llegar a las demás.
it('serves the previous catalogue summary, with its own dates', async () => {
  const fresh = await readPropertySalesMeta()
  db.stalled = true
  expect(await readPropertySalesMeta()).toEqual({ value: fresh.value, stale: true })
  expect(fresh.value?.generatedAt).toBe('2026-12-25T06:21:00Z')
})
