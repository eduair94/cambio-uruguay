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
  PropertySaleCatalogMetaModel: {},
}))
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
const { loadPropertySalesCoverage } = await import('../../server/utils/propertySales')

beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-25T07:00:00Z') }))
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
