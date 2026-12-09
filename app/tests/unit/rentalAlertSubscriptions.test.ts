import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createRentalAlertSubscription,
  updateRentalAlertSubscription,
  deleteRentalAlertSubscription,
  listRentalAlertSubscriptions,
  publicRentalAlert,
  rentalAlertPublicProjection,
} from '../../server/utils/rentalAlertSubscriptions'
import type { RentalAlertDoc } from '../../server/models/RentalAlert'
import type { RentalAlertUser } from '../../server/utils/rentalAlertAuth'
import { RENTAL_ALERT_LIMIT } from '../../utils/rentalAlerts'
import { LISTING_WATCH_LIMIT } from '../../utils/listingWatch'
import { LEAD_ALERT_LIMITS } from '../../utils/leadAlerts'

const mocks = vi.hoisted(() => ({
  find: vi.fn(),
  findOne: vi.fn(),
  count: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  removeOutbox: vi.fn(),
  quota: vi.fn(),
  baseline: vi.fn(),
  lease: vi.fn(),
  guard: vi.fn(),
  leadTier: vi.fn(),
}))
vi.mock('../../server/utils/leadAlertAccess', () => ({ leadAlertTier: mocks.leadTier }))
vi.mock('../../server/models/RentalAlert', () => ({
  RentalAlertModel: {
    find: mocks.find,
    findOne: mocks.findOne,
    countDocuments: mocks.count,
    create: mocks.create,
    findOneAndUpdate: mocks.update,
    deleteOne: mocks.remove,
  },
}))
vi.mock('../../server/models/RentalAlertQuota', () => ({
  RentalAlertQuotaModel: { findOneAndUpdate: mocks.quota },
}))
vi.mock('../../server/models/RentalAlertOutbox', () => ({
  RentalAlertOutboxModel: { deleteMany: mocks.removeOutbox },
}))
vi.mock('../../server/utils/rentalAlertIndex', () => ({
  prepareRentalAlertBaseline: mocks.baseline,
}))
vi.mock('../../server/utils/rentalAlertLease', () => ({ withRentalAlertLease: mocks.lease }))
vi.mock('../../server/utils/rentalAlertAuth', () => ({
  rentalAlertError: (code: string, statusCode = 400) =>
    Object.assign(new Error(code), { statusCode, data: { code } }),
}))

const at = new Date('2026-09-06T13:10:00Z')
const id = '123456789012345678901234'
const user: RentalAlertUser = {
  uid: 'firebase-user-1',
  capabilities: {
    accountEligible: true,
    emailAvailable: true,
    emailVerified: true,
    email: 'verified@example.invalid',
    pushAvailable: true,
    pushRegistered: true,
  },
}
const request = {
  kind: 'rental-search',
  filters: { department: 'Montevideo', priceMax: '30000' },
  channels: { email: true, push: false },
  frequency: 'hourly',
  locale: 'es',
}
const row = (patch: Record<string, unknown> = {}) =>
  ({
    _id: id,
    uid: user.uid,
    kind: 'rental-search',
    name: 'Alquiler con patio',
    filters: request.filters,
    channels: request.channels,
    frequency: 'hourly',
    active: true,
    locale: 'es',
    startsAt: at,
    revision: 1,
    createdAt: at,
    updatedAt: at,
    lastNotifiedAt: null,
    emailAddress: 'verified@example.invalid',
    unsubscribeToken: 'secret'.repeat(10),
    fingerprint: 'private-fingerprint',
    cursorId: 'private-cursor',
    ...patch,
  }) as unknown as RentalAlertDoc

beforeEach(() => {
  vi.clearAllMocks()
  mocks.lease.mockImplementation((_key, callback) => callback(mocks.guard))
  mocks.guard.mockResolvedValue(undefined)
  mocks.findOne.mockReturnValue({ lean: async () => null })
  mocks.count.mockResolvedValue(0)
  mocks.quota.mockReturnValue({ lean: async () => ({ attempts: 1 }) })
  mocks.baseline.mockResolvedValue(at)
  mocks.create.mockImplementation(async value => row(value))
  mocks.remove.mockResolvedValue({ deletedCount: 1 })
})

describe('authenticated rental subscription lifecycle', () => {
  it('binds to the verified owner, observes existing inventory before creating, and redacts private fields', async () => {
    const result = await createRentalAlertSubscription(user, request)
    expect(mocks.lease).toHaveBeenCalledWith(`uid:${user.uid}`, expect.any(Function))
    expect(mocks.baseline).toHaveBeenCalledWith('rental-search')
    expect(mocks.baseline.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.create.mock.invocationCallOrder[0]!
    )
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        uid: user.uid,
        startsAt: at,
        emailAddress: user.capabilities.email,
        unsubscribeToken: expect.stringMatching(/^[a-f\d]{64}$/),
      })
    )
    expect(result.alreadyExists).toBe(false)
    for (const key of [
      'uid',
      'emailAddress',
      'unsubscribeToken',
      'fingerprint',
      'cursorId',
      'revision',
    ])
      expect(result.item).not.toHaveProperty(key)
  })

  it.each([
    [{ uid: 'someone-else' }, 'invalid_alert'],
    [{ email: 'someone-else@example.invalid' }, 'invalid_alert'],
    [{ channels: { email: false, push: false } }, 'invalid_alert'],
    [{ channels: { email: 'true', push: false } }, 'invalid_alert'],
    [{ filters: { keys: 'fixed-property' } }, 'unsupported_filter'],
  ])('rejects unsafe body %j', async (patch, code) => {
    await expect(createRentalAlertSubscription(user, { ...request, ...patch })).rejects.toThrow(
      code
    )
    expect(mocks.baseline).not.toHaveBeenCalled()
    expect(mocks.create).not.toHaveBeenCalled()
  })

  it.each([
    [{ emailVerified: false }, request.channels, 'email_unverified'],
    [{ accountEligible: false }, request.channels, 'account_required'],
    [{ emailAvailable: false }, request.channels, 'email_unavailable'],
    [{ pushRegistered: false }, { email: false, push: true }, 'push_not_registered'],
    [{ pushAvailable: false }, { email: false, push: true }, 'push_unavailable'],
  ])('enforces server channel readiness %j', async (caps, channels, code) => {
    await expect(
      createRentalAlertSubscription(
        { ...user, capabilities: { ...user.capabilities, ...caps } },
        { ...request, channels }
      )
    ).rejects.toThrow(code)
    expect(mocks.create).not.toHaveBeenCalled()
  })

  it('returns a duplicate without reactivating or reseeding it', async () => {
    mocks.findOne.mockReturnValue({ lean: async () => row({ active: false }) })
    const result = await createRentalAlertSubscription(user, request)
    expect(result.alreadyExists).toBe(true)
    expect(result.item.active).toBe(false)
    expect(mocks.baseline).not.toHaveBeenCalled()
    expect(mocks.create).not.toHaveBeenCalled()
  })

  it('accepts the optional blank name from the dialog', async () => {
    const result = await createRentalAlertSubscription(user, { ...request, name: '' })
    expect(result.item.name).toBe('Nuevos alquileres')
  })

  it('allows opt-out when the remaining channel is unavailable without losing its pending work', async () => {
    mocks.findOne.mockReturnValue({
      lean: async () => row({ channels: { email: true, push: true } }),
    })
    mocks.update.mockReturnValue({
      lean: async () => row({ channels: { email: false, push: true } }),
    })
    await updateRentalAlertSubscription(
      { ...user, capabilities: { ...user.capabilities, pushRegistered: false } },
      id,
      { channels: { email: false, push: true } }
    )
    const patch = mocks.update.mock.calls[0][1].$set
    expect(patch).toMatchObject({
      active: true,
      channels: { email: false, push: true },
      emailAddress: null,
    })
    expect(patch).not.toHaveProperty('revision')
    expect(patch).not.toHaveProperty('unsubscribeToken')
    expect(mocks.baseline).not.toHaveBeenCalled()
  })

  it('enforces both the per-account limit and the creation rate before expensive indexing', async () => {
    mocks.count.mockResolvedValueOnce(RENTAL_ALERT_LIMIT)
    await expect(createRentalAlertSubscription(user, request)).rejects.toThrow('limit_reached')
    mocks.quota.mockReturnValueOnce({ lean: async () => ({ attempts: 11 }) })
    await expect(createRentalAlertSubscription(user, request)).rejects.toThrow('too_many_requests')
    expect(mocks.baseline).not.toHaveBeenCalled()
  })

  describe('«Avisarme si se vende» (listing-watch)', () => {
    const watchRequest = {
      ...request,
      kind: 'listing-watch',
      frequency: 'daily',
      priceDrops: true,
      filters: { item: '1234567890123456', feed: 'motos', title: 'Honda CG 150' },
    }
    const counts = (watches: number, searches: number) =>
      mocks.count.mockImplementation(async (filter: { kind?: unknown }) =>
        filter.kind === 'listing-watch' ? watches : searches
      )

    it('counts watches apart from searches: the 61st watch fails, a 20th search does not', async () => {
      counts(LISTING_WATCH_LIMIT, RENTAL_ALERT_LIMIT - 1)
      await expect(createRentalAlertSubscription(user, watchRequest)).rejects.toThrow(
        'limit_reached'
      )
      await expect(createRentalAlertSubscription(user, request)).resolves.toMatchObject({
        alreadyExists: false,
      })
      expect(mocks.count).toHaveBeenCalledWith({ uid: user.uid, kind: 'listing-watch' })
      expect(mocks.count).toHaveBeenCalledWith({
        uid: user.uid,
        kind: { $nin: ['listing-watch', 'lead-search'] },
      })
      counts(LISTING_WATCH_LIMIT - 1, RENTAL_ALERT_LIMIT)
      await expect(createRentalAlertSubscription(user, request)).rejects.toThrow('limit_reached')
      await expect(createRentalAlertSubscription(user, watchRequest)).resolves.toMatchObject({
        alreadyExists: false,
      })
    })

    it('is hourly, never about price drops, and its item stays a digit string', async () => {
      const result = await createRentalAlertSubscription(user, watchRequest)
      expect(mocks.baseline).toHaveBeenCalledWith('listing-watch')
      expect(mocks.create).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'listing-watch',
          frequency: 'hourly',
          priceDrops: false,
          name: 'Aviso que seguís',
          filters: {
            item: '1234567890123456',
            feed: 'motos',
            title: 'Honda CG 150',
            amount: '',
            currency: '',
            picture: '',
          },
        })
      )
      expect(result.item.searchUrl).toBe('/motos-usadas-uruguay')
    })

    it('one watch per item: a new title for the same item is the same subscription', async () => {
      await createRentalAlertSubscription(user, watchRequest)
      await createRentalAlertSubscription(user, {
        ...watchRequest,
        filters: { ...watchRequest.filters, title: 'Otro título', amount: '1500' },
      })
      const [first, second] = mocks.findOne.mock.calls.map(call => call[0].fingerprint)
      expect(first).toBe(second)
    })

    it('stays hourly when edited', async () => {
      mocks.findOne.mockReturnValue({
        lean: async () => row({ kind: 'listing-watch', filters: watchRequest.filters }),
      })
      mocks.update.mockReturnValue({ lean: async () => row({ kind: 'listing-watch' }) })
      await updateRentalAlertSubscription(user, id, { frequency: 'daily' })
      expect(mocks.update.mock.calls[0]![1].$set.frequency).toBe('hourly')
    })

    it('lists watches and searches together', async () => {
      const limit = vi.fn(() => ({ lean: async () => [] }))
      mocks.find.mockReturnValue({ select: () => ({ sort: () => ({ limit }) }) })
      const listed = await listRentalAlertSubscriptions(user)
      expect(limit).toHaveBeenCalledWith(
        RENTAL_ALERT_LIMIT + LISTING_WATCH_LIMIT + LEAD_ALERT_LIMITS.empresa
      )
      expect(listed.limit).toBe(RENTAL_ALERT_LIMIT)
    })
  })

  describe('contactos nuevos de una mesa (lead-search)', () => {
    const leadRequest = {
      ...request,
      kind: 'lead-search',
      frequency: 'hourly',
      priceDrops: true,
      filters: { vertical: 'viviendas', operation: 'rent', department: 'Montevideo', page: '3' },
    }

    it('needs the donation, and asks with the verified address', async () => {
      mocks.leadTier.mockResolvedValue('none')
      await expect(createRentalAlertSubscription(user, leadRequest)).rejects.toThrow(
        'donation_required'
      )
      expect(mocks.leadTier).toHaveBeenCalledWith(user.uid, {
        email: 'verified@example.invalid',
        emailVerified: true,
      })
      expect(mocks.baseline).not.toHaveBeenCalled()
    })

    it('needs Completo: the Lector plan only removes ads', async () => {
      mocks.leadTier.mockResolvedValue('aporte')
      await expect(createRentalAlertSubscription(user, leadRequest)).rejects.toThrow(
        'donation_required'
      )
    })

    it('is daily, without price drops, and drops the paging', async () => {
      mocks.leadTier.mockResolvedValue('completo')
      await createRentalAlertSubscription(user, leadRequest)
      expect(mocks.create).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'lead-search',
          frequency: 'daily',
          priceDrops: false,
          name: 'Contactos nuevos',
          filters: { department: 'Montevideo', operation: 'rent', vertical: 'viviendas' },
        })
      )
      expect(mocks.baseline).toHaveBeenCalledWith('lead-search')
    })

    it('counts apart, three with Completo and twenty with Empresa', async () => {
      mocks.count.mockResolvedValue(LEAD_ALERT_LIMITS.completo)
      mocks.leadTier.mockResolvedValue('completo')
      await expect(createRentalAlertSubscription(user, leadRequest)).rejects.toThrow(
        'limit_reached'
      )
      expect(mocks.count).toHaveBeenCalledWith({ uid: user.uid, kind: 'lead-search' })
      mocks.leadTier.mockResolvedValue('empresa')
      await expect(createRentalAlertSubscription(user, leadRequest)).resolves.toMatchObject({
        alreadyExists: false,
      })
    })

    it('never asks for the donation on other kinds', async () => {
      await createRentalAlertSubscription(user, request)
      expect(mocks.leadTier).not.toHaveBeenCalled()
    })
  })

  it('pauses even when a delivery channel is no longer available', async () => {
    mocks.findOne.mockReturnValue({ lean: async () => row() })
    mocks.update.mockReturnValue({ lean: async () => row({ active: false, revision: 2 }) })
    const result = await updateRentalAlertSubscription(
      { ...user, capabilities: { ...user.capabilities, emailAvailable: false } },
      id,
      { active: false }
    )
    expect(result.item.active).toBe(false)
    expect(mocks.update).toHaveBeenCalledWith(
      { _id: id, uid: user.uid, revision: 1 },
      { $set: expect.objectContaining({ active: false, revision: 2 }) },
      { returnDocument: 'after' }
    )
    expect(mocks.baseline).not.toHaveBeenCalled()
  })

  it('resumes with a fresh boundary and invalidates pending deliveries', async () => {
    mocks.findOne.mockReturnValue({ lean: async () => row({ active: false }) })
    mocks.update.mockReturnValue({ lean: async () => row({ active: true, revision: 2 }) })
    await updateRentalAlertSubscription(user, id, { active: true })
    expect(mocks.baseline).toHaveBeenCalled()
    expect(mocks.update).toHaveBeenCalledWith(
      expect.anything(),
      {
        $set: expect.objectContaining({
          startsAt: at,
          cursorAt: null,
          cursorId: '',
          revision: 2,
        }),
      },
      expect.anything()
    )
  })

  it('never updates another owner and keeps deletion idempotent', async () => {
    await expect(updateRentalAlertSubscription(user, id, { active: false })).rejects.toThrow(
      'not_found'
    )
    expect(mocks.findOne).toHaveBeenCalledWith({ _id: id, uid: user.uid })
    await deleteRentalAlertSubscription(user, id)
    expect(mocks.remove).toHaveBeenCalledWith({ _id: id, uid: user.uid })
    await expect(deleteRentalAlertSubscription(user, '../all')).rejects.toThrow('not_found')
  })

  it('creates a used-car search with price drops and a default name in its language', async () => {
    const result = await createRentalAlertSubscription(user, {
      ...request,
      kind: 'car-search',
      filters: { brand: 'citroen', q: 'Xsara', yearMin: '2010', sort: 'price_asc' },
      priceDrops: true,
    })
    expect(mocks.baseline).toHaveBeenCalledWith('car-search')
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'car-search',
        name: 'Autos usados',
        priceDrops: true,
        filters: { brand: 'citroen', q: 'Xsara', yearMin: '2010' },
      })
    )
    expect(result.item).toMatchObject({
      kind: 'car-search',
      priceDrops: true,
      searchUrl: '/autos-usados-uruguay?brand=citroen&q=Xsara&yearMin=2010',
    })
  })

  it('never stores price drops for rental opportunities and defaults them off', async () => {
    await createRentalAlertSubscription(user, {
      ...request,
      kind: 'rental-opportunity',
      filters: {},
      priceDrops: true,
    })
    expect(mocks.create).toHaveBeenLastCalledWith(expect.objectContaining({ priceDrops: false }))
    await createRentalAlertSubscription(user, {
      ...request,
      locale: 'en',
      kind: 'sale-search',
      filters: {},
    })
    expect(mocks.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ priceDrops: false, name: 'Homes for sale' })
    )
  })

  it('rejects a non-boolean price-drop choice', async () => {
    await expect(
      createRentalAlertSubscription(user, { ...request, priceDrops: 'yes' })
    ).rejects.toThrow('invalid_alert')
  })

  it('turning price drops on bounds only the drops, keeping unread new adverts', async () => {
    mocks.findOne.mockReturnValue({ lean: async () => row({ priceDrops: false }) })
    mocks.update.mockReturnValue({ lean: async () => row({ priceDrops: true }) })
    const result = await updateRentalAlertSubscription(user, id, { priceDrops: true })
    expect(mocks.baseline).toHaveBeenCalledWith('rental-search')
    const patch = mocks.update.mock.calls[0]![1].$set
    expect(patch).toMatchObject({ priceDrops: true, priceDropsFrom: at })
    for (const key of ['revision', 'startsAt', 'cursorAt', 'cursorId'])
      expect(patch).not.toHaveProperty(key)
    expect(result.item.priceDrops).toBe(true)
  })

  it('lists an alert whose filters no longer exist instead of failing the whole account', () => {
    const outdated = publicRentalAlert(row({ kind: 'car-search', filters: { fuel: 'vapor' } }))
    expect(outdated).toMatchObject({ filtersOutdated: true, filters: { fuel: 'vapor' } })
    expect(publicRentalAlert(row()).filtersOutdated).toBe(false)
  })

  it('lists an unfiltered alert whose empty filters were never stored', () => {
    expect(publicRentalAlert(row({ filters: undefined }))).toMatchObject({
      filters: {},
      filtersOutdated: false,
      searchUrl: '/alquileres-uruguay',
    })
  })

  it('reads a stored subscription without the field as drops off', () => {
    expect(publicRentalAlert(row()).priceDrops).toBe(false)
  })

  it('public projections do not gain new private fields from the stored document', () => {
    const publicRow = publicRentalAlert(row({ surpriseSecret: 'hidden' }))
    expect(publicRow).not.toHaveProperty('surpriseSecret')
    expect(rentalAlertPublicProjection).not.toHaveProperty('uid')
    expect(rentalAlertPublicProjection).not.toHaveProperty('unsubscribeToken')
  })
})
