// The runner end to end for a followed advert: a pending digest about a sale is delivered, the
// outbox is marked complete, and the watch ends — even when the per-account lease is lost right
// after the outbox completed (the deactivation is guarded by revision and `active` itself, so it
// must not wait on the lease: a lost lease there left a sold watch active forever).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
// vi.mock is hoisted above the imports, so the runner loads with the mocks in place.
import { runRentalAlerts } from '../../server/utils/rentalAlertRunner'

const ALERT_ID = 'a'.repeat(24)

const h = vi.hoisted(() => ({
  alertUpdates: [] as Array<[Record<string, unknown>, Record<string, unknown>]>,
  outboxUpdates: [] as Array<[Record<string, unknown>, Record<string, unknown>]>,
  complete: false,
  candidates: [] as Array<Record<string, unknown>>,
  alert: null as Record<string, unknown> | null,
  outbox: null as Record<string, unknown> | null,
}))

vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
// The lease is lost the moment the outbox is complete: any later `guard()` throws.
vi.mock('../../server/utils/rentalAlertLease', () => ({
  withRentalAlertLease: (_key: string, fn: (guard: () => Promise<void>) => unknown) =>
    fn(async () => {
      if (h.complete) throw new Error('lease lost')
    }),
}))
vi.mock('../../server/utils/rentalAlertIndex', () => ({
  refreshRentalAlertIndex: async () => ({
    state: { algorithm: 'v1', baselineAt: new Date(0), scannedAt: new Date() },
    added: [],
  }),
  prewarmRentalAlertIndex: async () => null,
}))
vi.mock('../../server/utils/rentalAlertCandidates', () => ({
  alertEventWanted: () => true,
  alertFiltersCurrent: () => true,
  alertWantsPriceDrops: () => false,
  alertWithStoredFilters: (alert: unknown) => alert,
  groupAlertCandidates: (items: unknown) => items,
  matchAlertCandidates: async () => h.candidates,
}))
vi.mock('../../server/utils/rentalAlertDelivery', () => ({
  deliverRentalAlertChannel: async () => ({ status: 'sent' }),
}))
vi.mock('../../server/models/RentalAlertEvent', () => ({ RentalAlertEventModel: {} }))
vi.mock('../../server/models/RentalAlert', () => {
  const list = (rows: unknown[]) => {
    const chain = {
      select: () => chain,
      sort: () => chain,
      limit: () => chain,
      lean: async () => rows,
    }
    return chain
  }
  return {
    RentalAlertModel: {
      distinct: async () => ['listing-watch'],
      // The runner's page of active alerts; the inactive-outbox sweep asks for none.
      find: (filter: { _id?: unknown }) =>
        list(filter._id ? [] : [{ _id: ALERT_ID, kind: 'listing-watch' }]),
      findById: () => ({ select: () => ({ lean: async () => h.alert }) }),
      updateOne: async (filter: Record<string, unknown>, update: Record<string, unknown>) => {
        h.alertUpdates.push([filter, update])
        return { modifiedCount: 1 }
      },
    },
  }
})
vi.mock('../../server/models/RentalAlertOutbox', () => ({
  RentalAlertOutboxModel: {
    find: () => ({ sort: () => ({ limit: () => ({ lean: async () => [] }) }) }),
    findOne: () => ({ sort: () => ({ lean: async () => h.outbox }) }),
    updateMany: async () => ({ modifiedCount: 0 }),
    updateOne: async (filter: Record<string, unknown>, update: { $set?: { state?: string } }) => {
      h.outboxUpdates.push([filter, update])
      if (update.$set?.state === 'complete') h.complete = true
      return { modifiedCount: 1 }
    },
  },
}))

const channel = (status: 'pending' | 'skipped') => ({
  status,
  attempts: 0,
  nextAttemptAt: null,
  reason: null,
})
const candidate = (state: 'sold' | 'reserved') => ({
  id: `123456~${state}~2026-12-07T10:00:00.000Z`,
  propertyKey: '123456',
  title: 'Toyota Corolla 2015',
  url: '/autos-usados-uruguay',
  price: { amount: 9500, currency: 'USD' },
  expenses: null,
  department: '',
  neighborhood: '',
  bedrooms: null,
  image: null,
  watchState: state,
})

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'production')
  vi.stubGlobal('useRuntimeConfig', () => ({ rentalAlerts: { enabled: true } }))
  h.alertUpdates.length = 0
  h.outboxUpdates.length = 0
  h.complete = false
  h.alert = {
    _id: ALERT_ID,
    uid: 'u1',
    kind: 'listing-watch',
    active: true,
    revision: 3,
    channels: { email: true, push: false },
    filters: { item: '123456', feed: 'autos' },
    locale: 'es',
  }
  h.outbox = {
    _id: 'digest1',
    alertId: ALERT_ID,
    uid: 'u1',
    kind: 'listing-watch',
    revision: 3,
    algorithm: 'v1',
    candidateIds: [],
    cursorAt: new Date(),
    cursorId: '123456',
    state: 'pending',
    channels: { email: channel('pending'), push: channel('skipped') },
    createdAt: new Date(),
    completedAt: null,
  }
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('the runner and a followed advert', () => {
  it('ends the watch after a delivered sold notice, even if the lease is lost once the outbox is complete', async () => {
    h.candidates = [candidate('sold')]
    const result = await runRentalAlerts()
    expect(result).toMatchObject({ sent: 1, errors: [] })
    expect(h.complete).toBe(true)
    expect(h.alertUpdates).toContainEqual([
      { _id: ALERT_ID, revision: 3, active: true },
      { $set: { active: false }, $inc: { revision: 1 } },
    ])
  })

  it('keeps the watch after a delivered reserved notice', async () => {
    h.candidates = [candidate('reserved')]
    const result = await runRentalAlerts()
    expect(result).toMatchObject({ sent: 1, errors: [] })
    expect(h.complete).toBe(true)
    expect(h.alertUpdates.some(([, update]) => 'active' in ((update.$set as object) ?? {}))).toBe(
      false
    )
  })
})
