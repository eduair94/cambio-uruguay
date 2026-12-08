// «Avisarme si se vende»: the `listing-watch` kind of the alert engine (docs/app/RENTAL_ALERTS.md).
// The index runs for real against in-memory doubles of the event ledger and of `fbitemphotos`, so the
// baseline is the engine's own, not a copy of it.
import mongoose from 'mongoose'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RentalAlertDoc } from '../../server/models/RentalAlert'
import type { RentalAlertEventDoc } from '../../server/models/RentalAlertEvent'
import { RentalAlertValidationError } from '../../utils/alertErrors'
import {
  LISTING_WATCH_FEEDS,
  LISTING_WATCH_LIMIT,
  listingWatchEventId,
  normalizeListingWatchFilters,
} from '../../utils/listingWatch'
import {
  normalizeRentalAlertFilters,
  rentalAlertFiltersCurrent,
  rentalAlertLimit,
  rentalAlertSearchUrl,
  type RentalAlertCandidate,
} from '../../utils/rentalAlerts'
import { kindSupportsPriceDrops } from '../../utils/listingAlerts'
import {
  matchListingWatchCandidates,
  readListingWatchInventory,
} from '../../server/utils/listingWatchSource'
import {
  groupAlertCandidates,
  matchAlertCandidates,
} from '../../server/utils/rentalAlertCandidates'
import {
  prepareRentalAlertBaseline,
  refreshRentalAlertIndex,
} from '../../server/utils/rentalAlertIndex'
import { endListingWatchIfSold, rentalAlertCursor } from '../../server/utils/rentalAlertRunner'
import {
  deliverRentalAlertChannel,
  listingWatchPushLine,
  rentalAlertEmail,
} from '../../server/utils/rentalAlertDelivery'

const h = vi.hoisted(() => ({
  events: new Map<string, Record<string, unknown>>(),
  index: null as Record<string, unknown> | null,
  docs: [] as Array<Record<string, unknown>>,
  queries: [] as Array<{ filter: Record<string, any>; options: Record<string, any> }>,
  alertUpdate: vi.fn(),
  alertExists: vi.fn(),
  getUser: vi.fn(),
  sendPush: vi.fn(),
  devices: vi.fn(),
}))

vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
vi.mock('../../server/utils/rentalAlertLease', () => ({
  withRentalAlertLease: (_key: string, fn: (guard: () => Promise<void>) => unknown) =>
    fn(async () => {}),
}))
vi.mock('../../server/models/RentalAlertEvent', () => ({
  RentalAlertEventModel: {
    find: (query: { _id: { $in: string[] } }) => ({
      select: () => ({
        lean: async () => query._id.$in.filter(id => h.events.has(id)).map(_id => ({ _id })),
      }),
    }),
    bulkWrite: async (
      ops: Array<{ updateOne: { filter: { _id: string }; update: { $setOnInsert: any } } }>
    ) => {
      for (const { updateOne } of ops)
        if (!h.events.has(updateOne.filter._id))
          h.events.set(updateOne.filter._id, updateOne.update.$setOnInsert)
    },
  },
  RentalAlertIndexModel: {
    findById: () => ({ lean: async () => h.index }),
    replaceOne: async (_filter: unknown, doc: Record<string, unknown>) => {
      h.index = doc
    },
  },
}))
vi.mock('../../server/models/RentalAlert', () => ({
  RentalAlertModel: { updateOne: h.alertUpdate, exists: h.alertExists },
}))
vi.mock('../../server/utils/firebaseAdmin', () => ({ adminAuth: () => ({ getUser: h.getUser }) }))
vi.mock('../../server/utils/mailer', () => ({ sendMail: vi.fn(), isMailerConfigured: () => true }))
vi.mock('../../server/models/PushRegistration', () => ({
  PushRegistrationModel: {
    exists: async () => true,
    find: () => ({ sort: () => ({ limit: () => ({ lean: h.devices }) }) }),
  },
}))
vi.mock('../../server/utils/push', () => ({ sendPushNotification: h.sendPush }))
vi.mock('../../server/utils/pushRegistrations', () => ({ unregisterPushToken: vi.fn() }))

const ITEM = '1234567890123456'
const OTHER = '6543210987654321'
const watch = {
  item: ITEM,
  feed: 'autos',
  title: 'Toyota Corolla 2015',
  amount: '9500',
  currency: 'USD',
  picture: 'https://fotos.cambio-uruguay.com/fb/1234567890123456/abcdef0123456789.jpg',
}
const iso = (offsetDays: number) => new Date(Date.now() - offsetDays * 86_400_000).toISOString()

/** The `fbitemphotos` collection as the app reads it: filter by state and `stateSince`, project. */
const fbItemPhotos = {
  find(filter: Record<string, any>, options: Record<string, any>) {
    h.queries.push({ filter, options })
    return {
      toArray: async () =>
        h.docs
          .filter(
            doc =>
              filter.state.$in.includes(doc.state) &&
              String(doc.stateSince) >= String(filter.stateSince.$gte)
          )
          .map(doc => ({ id: doc.id, state: doc.state, stateSince: doc.stateSince })),
    }
  },
}
let previousDb: unknown
beforeEach(() => {
  vi.clearAllMocks()
  h.events.clear()
  h.index = null
  h.docs = []
  h.queries = []
  previousDb = mongoose.connection.db
  ;(mongoose.connection as unknown as { db: unknown }).db = { collection: () => fbItemPhotos }
})
afterEach(() => {
  ;(mongoose.connection as unknown as { db: unknown }).db = previousDb
})

/** What `gather` asks Mongo for: non-baseline events after the subscription's cursor. */
function deliverable(cursor: { at: Date; id: string }): RentalAlertEventDoc[] {
  return ([...h.events.values()] as unknown as RentalAlertEventDoc[]).filter(
    event =>
      !event.baseline &&
      (event.discoveredAt.getTime() > cursor.at.getTime() ||
        (event.discoveredAt.getTime() === cursor.at.getTime() && event.candidateId > cursor.id))
  )
}

const code = (fn: () => unknown) => {
  try {
    fn()
  } catch (error) {
    return error instanceof RentalAlertValidationError ? error.code : 'other'
  }
  return 'no-error'
}

describe('listing-watch filters', () => {
  it('accepts a valid watch and keeps the item a digit string', () => {
    expect(normalizeListingWatchFilters({ ...watch, amount: 9500 })).toEqual(watch)
    expect(normalizeRentalAlertFilters('listing-watch', watch)).toEqual(watch)
    expect(rentalAlertFiltersCurrent('listing-watch', watch)).toBe(true)
    expect(normalizeListingWatchFilters({ item: ITEM, feed: 'equipar' })).toEqual({
      item: ITEM,
      feed: 'equipar',
      title: '',
      amount: '',
      currency: '',
      picture: '',
    })
  })

  it.each([
    [{ item: '12a' }],
    [{ item: 1234567890 }],
    [{ feed: 'alquileres' }],
    [{ picture: 'http://fotos.cambio-uruguay.com/fb/1/a.jpg' }],
    [{ picture: 'javascript:alert(1)' }],
    [{ amount: '9.500' }],
    [{ currency: 'EUR' }],
    [{ seller: 'someone' }],
  ])('rejects %j', patch => {
    expect(code(() => normalizeListingWatchFilters({ ...watch, ...patch }))).not.toBe('no-error')
    expect(code(() => normalizeListingWatchFilters({ ...watch, ...patch }))).not.toBe('other')
  })

  it('caps the title at 120 characters without splitting an emoji', () => {
    const title = `${'a'.repeat(119)}🚗🚗🚗`
    const normalized = normalizeListingWatchFilters({ ...watch, title }).title
    expect(Array.from(normalized)).toHaveLength(120)
    expect(normalized.endsWith('🚗')).toBe(true)
    expect(normalizeListingWatchFilters({ ...watch, title: normalized }).title).toBe(normalized)
  })

  it('points at the directory it came from, never at the item, and has its own limit', () => {
    expect(LISTING_WATCH_FEEDS.equipar).toBe('/equipar-casa-uruguay/productos')
    expect(rentalAlertSearchUrl({ kind: 'listing-watch', filters: watch, locale: 'en' })).toBe(
      '/en/autos-usados-uruguay'
    )
    expect(rentalAlertLimit('listing-watch')).toBe(LISTING_WATCH_LIMIT)
    expect(rentalAlertLimit('car-search')).toBe(20)
    expect(kindSupportsPriceDrops('listing-watch')).toBe(false)
  })
})

describe('listing-watch inventory', () => {
  it('reads only sold and reserved items of the last 30 days, projected and bounded', async () => {
    h.docs = [
      { id: ITEM, state: 'sold', stateSince: iso(1) },
      { id: OTHER, state: 'reserved', stateSince: iso(2) },
      { id: '1111111111', state: 'paused', stateSince: iso(1) },
      { id: '2222222222', state: 'live', stateSince: iso(1) },
      { id: '3333333333', state: 'sold', stateSince: iso(40) },
      { id: 'not-a-number', state: 'sold', stateSince: iso(1) },
    ]
    const inventory = await readListingWatchInventory()
    expect(inventory.algorithm).toBe('listing-watch-v1')
    expect(inventory.ids).toEqual(
      [`${ITEM}~sold~${h.docs[0]!.stateSince}`, `${OTHER}~reserved~${h.docs[1]!.stateSince}`].sort()
    )
    expect(inventory.prices).toBeUndefined()
    const { filter, options } = h.queries[0]!
    expect(filter.state).toEqual({ $in: ['sold', 'reserved'] })
    const windowDays = (Date.now() - Date.parse(filter.stateSince.$gte)) / 86_400_000
    expect(windowDays).toBeGreaterThan(29.99)
    expect(windowDays).toBeLessThan(30.01)
    expect(options.projection).toEqual({ _id: 0, id: 1, state: 1, stateSince: 1 })
    expect(options.maxTimeMS).toBeGreaterThan(0)
  })

  it('an empty inventory is a valid observation, not an outage', async () => {
    await expect(readListingWatchInventory()).resolves.toMatchObject({ ids: [] })
  })

  it('a sale recorded before the subscription never reaches it; a later one does', async () => {
    // The kind's index already exists: other people watch other items.
    await refreshRentalAlertIndex('listing-watch')
    h.docs = [{ id: ITEM, state: 'sold', stateSince: iso(0.5) }]
    const startsAt = await prepareRentalAlertBaseline('listing-watch')
    const alert = { startsAt, cursorAt: null, cursorId: '' } as unknown as RentalAlertDoc
    const cursor = rentalAlertCursor(alert, h.index as never)
    expect(h.events.size).toBe(1)
    expect(deliverable(cursor)).toEqual([])

    // Relisted and sold again: a new stateSince is a new event, after the subscription.
    const again = new Date(Date.now() + 1000).toISOString()
    h.docs = [{ id: ITEM, state: 'sold', stateSince: again }]
    await refreshRentalAlertIndex('listing-watch')
    const events = deliverable(cursor)
    expect(events.map(event => event.candidateId)).toEqual([
      listingWatchEventId(ITEM, 'sold', again),
    ])
    const matched = await matchAlertCandidates(
      'listing-watch',
      watch,
      events.map(e => e.candidateId),
      {
        priceDrops: false,
      }
    )
    expect(matched).toHaveLength(1)
  })

  it('the same sale read twice is one event', async () => {
    h.docs = [{ id: ITEM, state: 'sold', stateSince: iso(1) }]
    await refreshRentalAlertIndex('listing-watch')
    const second = await refreshRentalAlertIndex('listing-watch')
    expect(second.added).toEqual([])
    expect(h.events.size).toBe(1)
  })
})

describe('listing-watch matching and delivery', () => {
  const soldId = listingWatchEventId(ITEM, 'sold', '2026-12-07T10:00:00.000Z')
  const reservedId = listingWatchEventId(ITEM, 'reserved', '2026-12-06T10:00:00.000Z')
  const otherId = listingWatchEventId(OTHER, 'sold', '2026-12-07T10:00:00.000Z')

  it('a watch on one item never matches another item', () => {
    const matched = matchListingWatchCandidates(watch, [otherId, soldId])
    expect(matched.map(item => item.id)).toEqual([soldId])
    expect(matched[0]).toMatchObject({
      propertyKey: ITEM,
      title: watch.title,
      url: '/autos-usados-uruguay',
      price: { amount: 9500, currency: 'USD' },
      facts: ['Se vendió en Facebook'],
      image: watch.picture,
      watchState: 'sold',
    })
    expect(matchListingWatchCandidates(watch, [reservedId])[0]!.facts).toEqual([
      'Reservado en Facebook',
    ])
  })

  it('a sold notice wins over an earlier reserved one of the same item', () => {
    const cards = groupAlertCandidates(matchListingWatchCandidates(watch, [reservedId, soldId]))
    expect(cards.map(card => card.id)).toEqual([soldId])
  })

  const alert = (patch: Record<string, unknown> = {}) =>
    ({
      _id: 'alert1',
      uid: 'u1',
      active: true,
      revision: 3,
      kind: 'listing-watch',
      filters: watch,
      channels: { email: true, push: true },
      locale: 'es',
      emailAddress: 'me@example.com',
      unsubscribeToken: 'a'.repeat(64),
      ...patch,
    }) as unknown as RentalAlertDoc
  const sent = { status: 'sent' as const, attempts: 1, nextAttemptAt: null, reason: null }
  const failed = { status: 'failed' as const, attempts: 3, nextAttemptAt: null, reason: null }
  const skipped = { status: 'skipped' as const, attempts: 0, nextAttemptAt: null, reason: null }

  it('ends the watch after a delivered sold notice and keeps it after a reserved one', async () => {
    const [sold] = matchListingWatchCandidates(watch, [soldId])
    const [reserved] = matchListingWatchCandidates(watch, [reservedId])
    expect(await endListingWatchIfSold(alert(), [sold!], { email: sent, push: skipped })).toBe(true)
    expect(h.alertUpdate).toHaveBeenCalledWith(
      { _id: 'alert1', revision: 3, active: true },
      { $set: { active: false }, $inc: { revision: 1 } }
    )
    h.alertUpdate.mockClear()
    expect(await endListingWatchIfSold(alert(), [reserved!], { email: sent, push: sent })).toBe(
      false
    )
    expect(await endListingWatchIfSold(alert(), [sold!], { email: failed, push: skipped })).toBe(
      false
    )
    expect(
      await endListingWatchIfSold(alert({ kind: 'car-search' }), [sold!], {
        email: sent,
        push: skipped,
      })
    ).toBe(false)
    expect(h.alertUpdate).not.toHaveBeenCalled()
  })

  it('titles the email by what happened and escapes the watched title', () => {
    const title = '<img src=x onerror=alert(1)> Moto'
    const filters = { ...watch, title }
    const [sold] = matchListingWatchCandidates(filters, [soldId])
    const [reserved] = matchListingWatchCandidates(filters, [reservedId])
    const soldEmail = rentalAlertEmail(alert({ filters }), [sold!], 'digest1')
    expect(soldEmail.subject).toBe('Se vendió un aviso que seguías')
    expect(soldEmail.html).not.toContain('<img src=x')
    expect(soldEmail.text).toContain('Se vendió en Facebook')
    expect(soldEmail.text).toContain('https://cambio-uruguay.com/autos-usados-uruguay')
    const reservedEmail = rentalAlertEmail(alert({ filters }), [reserved!], 'digest2')
    expect(reservedEmail.subject).toBe('Reservaron un aviso que seguías')
    expect(rentalAlertEmail(alert({ locale: 'en' }), [sold!], 'digest3').subject).toBe(
      'A listing you were following sold'
    )
  })

  it('prints «—» for a watch saved without a price', () => {
    const [sold] = matchListingWatchCandidates({ ...watch, amount: '', currency: '' }, [soldId])
    expect(rentalAlertEmail(alert(), [sold!], 'digest4').text).toMatch(/: —/)
  })

  it('pushes the same subject and names the advert', async () => {
    h.alertExists.mockResolvedValue(true)
    h.getUser.mockResolvedValue({ email: 'me@example.com', emailVerified: true, disabled: false })
    h.devices.mockResolvedValue([{ _id: 'hash1', uid: 'u1', token: 'token1' }])
    h.sendPush.mockResolvedValue({ status: 'sent' })
    const candidates = matchListingWatchCandidates(watch, [soldId]) as RentalAlertCandidate[]
    await deliverRentalAlertChannel({
      channel: 'push',
      alert: alert(),
      candidates,
      deliveryId: 'digest5',
    })
    expect(h.sendPush).toHaveBeenCalledWith(
      'token1',
      'Se vendió un aviso que seguías',
      'Se vendió: Toyota Corolla 2015',
      expect.objectContaining({ url: '/autos-usados-uruguay' })
    )
  })

  it('names the advert in every locale, plain and capped, and counts the rest', () => {
    const [sold] = matchListingWatchCandidates(watch, [soldId]) as RentalAlertCandidate[]
    const [reserved] = matchListingWatchCandidates(watch, [reservedId]) as RentalAlertCandidate[]
    expect(listingWatchPushLine('es', [reserved!])).toBe('Lo reservaron: Toyota Corolla 2015')
    expect(listingWatchPushLine('en', [sold!])).toBe('Sold: Toyota Corolla 2015')
    expect(listingWatchPushLine('pt', [reserved!])).toBe('Reservado: Toyota Corolla 2015')
    // The sold one leads, as the title announces a sale.
    expect(listingWatchPushLine('es', [reserved!, sold!])).toBe(
      'Se vendió: Toyota Corolla 2015 y 1 más'
    )
    expect(listingWatchPushLine('en', [sold!, reserved!, reserved!])).toBe(
      'Sold: Toyota Corolla 2015 and 2 more'
    )
    expect(listingWatchPushLine('pt', [sold!, reserved!])).toBe(
      'Vendido: Toyota Corolla 2015 e mais 1'
    )
    const long = { ...sold!, title: `Moto\n\u0007${'x'.repeat(200)}` }
    const line = listingWatchPushLine('es', [long])
    expect(line).toBe(`Se vendió: Moto ${'x'.repeat(115)}`)
    // eslint-disable-next-line no-control-regex -- asserts the control characters were stripped
    expect(line).not.toMatch(/[\u0000-\u001F]/)
    // Without a title there is nothing to name: the count line, as for the other kinds.
    expect(listingWatchPushLine('es', [{ ...sold!, title: ' ' }])).toBe('1 aviso se vendió')
  })
})
