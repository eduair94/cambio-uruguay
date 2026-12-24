import { beforeEach, describe, expect, it, vi } from 'vitest'

// Sentry CAMBIO-URUGUAY-BACKEND-C (2026-12-24): each deploy emptied the in-memory directory and the
// first request waited for a scan of every listing, which timed out. A new process now starts from
// the copy the previous one saved.
const db = vi.hoisted(() => ({
  saved: null as null | { builtAt: Date; rows: unknown[] },
  readError: null as Error | null,
  scan: vi.fn(),
  write: vi.fn(),
}))
vi.mock('../../server/utils/db', () => ({ connectDb: async () => {} }))
vi.mock('../../server/models/RentalListing', () => ({
  RentalListingModel: { aggregate: () => ({ option: () => db.scan('rent') }) },
}))
vi.mock('../../server/models/PropertySaleCatalog', () => ({
  PropertySaleCatalogModel: { aggregate: () => ({ option: () => db.scan('sale') }) },
}))
vi.mock('../../server/models/AgencyDirectorySnapshot', () => ({
  AgencyDirectorySnapshotModel: {
    findOne: () => ({
      maxTimeMS: () => ({
        lean: async () => {
          if (db.readError) throw db.readError
          return db.saved
        },
      }),
    }),
    updateOne: db.write,
  },
}))

const MINUTE = 60_000
const agency = () => ({
  version: 1,
  key: 'infocasas:123',
  name: 'Agencia pública',
  profileUrl: 'https://www.infocasas.com.uy/inmobiliarias/perfil/123-empresa',
  observedAt: new Date().toISOString(),
})
const savedRows = [{ agency: { key: 'infocasas:999' }, listings: 7 }]
const scanned = async (operation: string) =>
  operation === 'rent'
    ? [
        {
          agency: agency(),
          source: 'infocasas',
          count: 2,
          lastSeen: new Date().toISOString(),
          operation,
          department: 'Montevideo',
          neighborhood: 'Pocitos',
        },
      ]
    : []
const timeout = async () => {
  throw Object.assign(new Error('operation exceeded time limit'), {
    name: 'MongoServerError',
    code: 50,
  })
}
/** A process that has just started: the module's memory is empty. */
async function freshProcess() {
  vi.resetModules()
  return (await import('../../server/utils/agencies')).loadAgencyDirectory
}

beforeEach(() => {
  db.saved = null
  db.readError = null
  db.scan.mockReset().mockImplementation(scanned)
  db.write.mockReset().mockResolvedValue({})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('agency directory across a restart', () => {
  it('answers from the saved copy while the scan times out behind it', async () => {
    db.saved = { builtAt: new Date(Date.now() - 40 * MINUTE), rows: savedRows }
    db.scan.mockImplementation(timeout)
    const load = await freshProcess()
    expect(await load()).toEqual(savedRows)
    expect(db.scan).toHaveBeenCalled()
  })
  it('does not scan at all when the saved copy is still fresh', async () => {
    db.saved = { builtAt: new Date(Date.now() - 5 * MINUTE), rows: savedRows }
    const load = await freshProcess()
    expect(await load()).toEqual(savedRows)
    expect(db.scan).not.toHaveBeenCalled()
  })
  it('rebuilds instead of serving a copy older than six hours', async () => {
    db.saved = { builtAt: new Date(Date.now() - 7 * 60 * MINUTE), rows: savedRows }
    const load = await freshProcess()
    expect((await load()).map(row => row.agency.key)).toEqual(['infocasas:123'])
  })
  it('saves what it built, and builds it when nothing was saved', async () => {
    const load = await freshProcess()
    const rows = await load()
    expect(rows).toHaveLength(1)
    expect(db.write).toHaveBeenCalledTimes(1)
    expect(db.write.mock.calls[0]?.[1].$set.rows).toEqual(rows)
  })
  it('still builds when the saved copy cannot be read, and still answers when it cannot be saved', async () => {
    db.readError = new Error('connection lost')
    db.write.mockRejectedValue(new Error('connection lost'))
    const load = await freshProcess()
    expect(await load()).toHaveLength(1)
  })
  it('reports the failure when there is nothing to serve', async () => {
    db.scan.mockImplementation(timeout)
    const load = await freshProcess()
    await expect(load()).rejects.toThrow('time limit')
  })
})
