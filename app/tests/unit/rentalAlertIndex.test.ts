import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  prepareRentalAlertBaseline,
  prewarmRentalAlertIndex,
  refreshRentalAlertIndex,
  rentalAlertFrontier,
} from '../../server/utils/rentalAlertIndex'
import { LISTING_ALERT_KINDS } from '../../utils/listingAlerts'
const mocks = vi.hoisted(() => ({
  inventory: vi.fn(),
  previous: vi.fn(),
  known: vi.fn(),
  write: vi.fn(),
  state: vi.fn(),
  prices: vi.fn(),
  priceWrite: vi.fn(),
  leases: [] as string[],
  unchanged: vi.fn(),
  marks: vi.fn(),
  markWrite: vi.fn(),
  states: vi.fn(),
}))
vi.mock('../../server/models/RentalAlertPrice', () => ({
  RentalAlertPriceModel: {
    find: () => ({ select: () => ({ lean: mocks.prices }) }),
    bulkWrite: mocks.priceWrite,
  },
}))
vi.mock('../../server/models/RentalAlertMark', () => ({
  RentalAlertMarkModel: {
    find: () => ({ select: () => ({ lean: mocks.marks }) }),
    bulkWrite: mocks.markWrite,
  },
}))
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
vi.mock('../../server/utils/rentalAlertLease', () => ({
  withRentalAlertLease: async (key: string, fn: () => Promise<unknown>) => {
    mocks.leases.push(key)
    return fn()
  },
}))
vi.mock('../../server/utils/rentalAlertCandidates', () => ({
  readAlertInventory: mocks.inventory,
}))
vi.mock('../../server/utils/listingAlertSources', () => ({
  listingAlertInventoryUnchanged: mocks.unchanged,
}))
vi.mock('../../server/models/RentalAlertEvent', () => ({
  RentalAlertEventModel: {
    find: () => ({ select: () => ({ lean: mocks.known }) }),
    bulkWrite: mocks.write,
  },
  RentalAlertIndexModel: {
    findById: () => ({ lean: mocks.previous }),
    find: () => ({ select: () => ({ lean: mocks.states }) }),
    replaceOne: mocks.state,
  },
}))

describe('persistent rental novelty index', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.previous.mockResolvedValue(null)
    mocks.inventory.mockResolvedValue({
      ids: ['rent:infocasas:1'],
      algorithm: 'v1',
      sourceVersion: 'now',
    })
    mocks.known.mockResolvedValue([])
    mocks.prices.mockResolvedValue([])
    mocks.marks.mockResolvedValue([])
    mocks.states.mockResolvedValue([])
    mocks.unchanged.mockResolvedValue(false)
    mocks.leases.length = 0
  })

  it('does not read a directory again while its last publication stands', async () => {
    const previous = {
      _id: 'part-search',
      scannedAt: new Date('2026-01-01'),
      baselineAt: new Date('2026-01-01'),
      algorithm: 'v1',
      sourceVersion: 'g1',
    }
    mocks.previous.mockResolvedValue(previous)
    mocks.unchanged.mockResolvedValue(true)
    expect(await refreshRentalAlertIndex('part-search')).toEqual({ state: previous, added: [] })
    expect(mocks.inventory).not.toHaveBeenCalled()
    expect(mocks.state).not.toHaveBeenCalled()
    // A dry run is asked for what the reading would find, and rentals have no such version.
    await refreshRentalAlertIndex('part-search', { dryRun: true })
    await refreshRentalAlertIndex('rental-search')
    expect(mocks.inventory).toHaveBeenCalledTimes(2)
  })

  it('locks the index per kind so a car alert never waits for the rental scan', async () => {
    await refreshRentalAlertIndex('car-search')
    await refreshRentalAlertIndex('rental-search')
    expect(mocks.leases).toEqual(['index:car-search', 'index:rental-search'])
  })

  it('turns a lower price on a known advert into a drop event, after writing the event', async () => {
    mocks.previous.mockResolvedValue({
      scannedAt: new Date('2026-01-01'),
      baselineAt: new Date('2026-01-01'),
      algorithm: 'v1',
    })
    mocks.inventory.mockResolvedValue({
      ids: ['rent:infocasas:1'],
      prices: new Map([['rent:infocasas:1', { amount: 30000, currency: 'UYU' }]]),
      algorithm: 'v1',
      sourceVersion: 'later',
    })
    mocks.known.mockResolvedValue([{ _id: 'rental-search:rent:infocasas:1' }])
    mocks.prices.mockResolvedValue([
      { _id: 'rental-search:rent:infocasas:1', amount: 33000, currency: 'UYU', low: 33000 },
    ])
    const result = await refreshRentalAlertIndex('rental-search')
    expect(result.added.map(row => row.candidateId)).toEqual([
      'rent:infocasas:1~drop~UYU~30000~33000',
    ])
    expect(result.added[0].baseline).toBe(false)
    expect(mocks.write.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.priceWrite.mock.invocationCallOrder[0]
    )
    expect(mocks.priceWrite.mock.calls[0][0][0].updateOne.update.$set).toMatchObject({
      amount: 30000,
      currency: 'UYU',
      low: 30000,
    })
  })

  it('seeds prices silently on the first observation of a kind', async () => {
    mocks.inventory.mockResolvedValue({
      ids: ['rent:infocasas:1'],
      prices: new Map([['rent:infocasas:1', { amount: 30000, currency: 'UYU' }]]),
      algorithm: 'v1',
      sourceVersion: 'now',
    })
    const result = await refreshRentalAlertIndex('rental-search')
    expect(result.added.map(row => row.candidateId)).toEqual(['rent:infocasas:1'])
    expect(mocks.priceWrite).toHaveBeenCalledTimes(1)
  })

  it('does not write prices in dry run', async () => {
    mocks.inventory.mockResolvedValue({
      ids: ['rent:infocasas:1'],
      prices: new Map([['rent:infocasas:1', { amount: 30000, currency: 'UYU' }]]),
      algorithm: 'v1',
      sourceVersion: 'now',
    })
    await refreshRentalAlertIndex('rental-search', { dryRun: true })
    expect(mocks.priceWrite).not.toHaveBeenCalled()
  })

  describe('facts learned after the first appearance', () => {
    const seen = {
      scannedAt: new Date('2026-01-01'),
      baselineAt: new Date('2026-01-01'),
      algorithm: 'v1',
    }
    const inventory = (marks: string[]) =>
      mocks.inventory.mockResolvedValue({
        ids: ['pc:fb-1'],
        marks: new Map([['pc:fb-1', marks]]),
        algorithm: 'v1',
        sourceVersion: 'later',
      })
    const written = () =>
      mocks.markWrite.mock.calls.flatMap(([rows]) =>
        rows.map(
          (row: { updateOne: { update: { $addToSet: { marks: { $each: string[] } } } } }) =>
            row.updateOne.update.$addToSet.marks.$each
        )
      )

    it('makes one event per new fact of a known advert, and writes the ledger after it', async () => {
      mocks.previous.mockResolvedValue(seen)
      mocks.known.mockResolvedValue([{ _id: 'computer-search:pc:fb-1' }])
      mocks.marks.mockResolvedValue([{ _id: 'computer-search:pc:fb-1', marks: ['ramGb'] }])
      inventory(['ramGb', 'gpuModel'])
      const result = await refreshRentalAlertIndex('computer-search')
      expect(result.added.map(row => row.candidateId)).toEqual(['pc:fb-1~mark~gpuModel'])
      expect(result.added[0]!.baseline).toBe(false)
      expect(written()).toEqual([['gpuModel']])
      expect(mocks.write.mock.invocationCallOrder[0]).toBeLessThan(
        mocks.markWrite.mock.invocationCallOrder[0]!
      )
    })
    it('says nothing apart about a new advert: its facts are stored before it is announced', async () => {
      mocks.previous.mockResolvedValue(seen)
      inventory(['gpuModel'])
      const result = await refreshRentalAlertIndex('computer-search')
      expect(result.added.map(row => row.candidateId)).toEqual(['pc:fb-1'])
      expect(written()).toEqual([['gpuModel']])
      expect(mocks.markWrite.mock.invocationCallOrder[0]).toBeLessThan(
        mocks.write.mock.invocationCallOrder[0]!
      )
    })
    it('seeds the facts of the first reading without events, and nothing in a dry run', async () => {
      mocks.known.mockResolvedValue([{ _id: 'computer-search:pc:fb-1' }])
      inventory(['gpuModel'])
      expect((await refreshRentalAlertIndex('computer-search')).added).toEqual([])
      expect(written()).toEqual([['gpuModel']])
      mocks.markWrite.mockClear()
      await refreshRentalAlertIndex('computer-search', { dryRun: true })
      expect(mocks.markWrite).not.toHaveBeenCalled()
    })
  })

  describe('reading a directory before anybody follows it', () => {
    const now = Date.parse('2026-12-28T12:00:00Z')
    it('takes one directory per run, the one never read first', async () => {
      mocks.states.mockResolvedValue(
        LISTING_ALERT_KINDS.filter(kind => kind !== 'mower-search').map(kind => ({
          _id: kind,
          scannedAt: new Date(now - 48 * 3_600_000),
        }))
      )
      expect(await prewarmRentalAlertIndex([], now)).toBe('mower-search')
      expect(mocks.leases).toEqual(['index:mower-search'])
    })
    it('gives the turn to the next directory when the oldest one cannot be read', async () => {
      const day = (days: number) => new Date(now - days * 86_400_000)
      mocks.states.mockResolvedValue(
        LISTING_ALERT_KINDS.map(kind => ({
          _id: kind,
          scannedAt: day(kind === 'solar-search' ? 9 : kind === 'mower-search' ? 8 : 0),
        }))
      )
      mocks.inventory.mockRejectedValueOnce(new Error('solar is down'))
      expect(await prewarmRentalAlertIndex([], now)).toBe('mower-search')
      expect(mocks.leases).toEqual(['index:solar-search', 'index:mower-search'])
    })
    it('leaves alone what an active alert reads anyway and what was read today', async () => {
      mocks.states.mockResolvedValue(
        LISTING_ALERT_KINDS.filter(kind => kind !== 'mower-search').map(kind => ({
          _id: kind,
          scannedAt: new Date(now - 3_600_000),
        }))
      )
      expect(await prewarmRentalAlertIndex(['mower-search'], now)).toBeNull()
      expect(mocks.inventory).not.toHaveBeenCalled()
    })
  })

  it('seeds every existing ID silently before returning an activation boundary', async () => {
    const boundary = await prepareRentalAlertBaseline('rental-search')
    const document = mocks.write.mock.calls[0][0][0].updateOne.update.$setOnInsert
    expect(document).toMatchObject({
      candidateId: 'rent:infocasas:1',
      baseline: true,
      discoveredAt: boundary,
    })
    expect(mocks.write.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.state.mock.invocationCallOrder[0]
    )
  })

  it('preserves old IDs on reread or group splits and creates only truly unobserved IDs', async () => {
    mocks.previous.mockResolvedValue({
      scannedAt: new Date('2026-01-01'),
      baselineAt: new Date('2026-01-01'),
      algorithm: 'v1',
    })
    mocks.inventory.mockResolvedValue({
      ids: ['rent:infocasas:1', 'rent:infocasas:2'],
      algorithm: 'v1',
      sourceVersion: 'later',
    })
    mocks.known.mockResolvedValue([{ _id: 'rental-search:rent:infocasas:1' }])
    const result = await refreshRentalAlertIndex('rental-search')
    expect(result.added.map(row => row.candidateId)).toEqual(['rent:infocasas:2'])
    expect(result.added[0].baseline).toBe(false)
    expect(mocks.write.mock.calls[0][0][0].updateOne.update).toHaveProperty('$setOnInsert')
    expect(mocks.write.mock.calls[0][0][0].updateOne.update).not.toHaveProperty('$set')
  })

  it('silently resets the opportunity boundary when the comparison algorithm changes', async () => {
    mocks.previous.mockResolvedValue({
      scannedAt: new Date('2026-01-01'),
      baselineAt: new Date('2026-01-01'),
      algorithm: 'older',
    })
    const result = await refreshRentalAlertIndex('rental-opportunity')
    expect(result.added[0].baseline).toBe(true)
    expect(result.state.baselineAt).toEqual(result.state.scannedAt)
  })

  it('does not mutate the ledger or index in dry run', async () => {
    await refreshRentalAlertIndex('rental-search', { dryRun: true })
    expect(mocks.write).not.toHaveBeenCalled()
    expect(mocks.state).not.toHaveBeenCalled()
  })

  it('does not seal the generation after an interrupted ledger write', async () => {
    mocks.write.mockRejectedValueOnce(new Error('database down'))
    await expect(refreshRentalAlertIndex('rental-search')).rejects.toThrow('database down')
    expect(mocks.state).not.toHaveBeenCalled()
  })

  it('indexes more than one batch without discarding later IDs', async () => {
    mocks.inventory.mockResolvedValue({
      ids: Array.from({ length: 1201 }, (_, i) => `rent:infocasas:${i}`),
      algorithm: 'v1',
      sourceVersion: 'now',
    })
    const result = await refreshRentalAlertIndex('rental-search')
    expect(result.added).toHaveLength(1201)
    expect(mocks.write).toHaveBeenCalledTimes(3)
  })

  it('makes the next boundary newer when the wall clock is identical or moved backwards', () => {
    const old = new Date('2026-01-01T00:00:00.000Z')
    expect(+rentalAlertFrontier(old, +old)).toBe(+old + 1)
    expect(+rentalAlertFrontier(old, +old - 10000)).toBe(+old + 1)
  })
})
