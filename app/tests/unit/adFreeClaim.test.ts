// Guest orders (2026-12-09): a donation paid without an account, moved to the account the buyer
// signs in with afterwards — by the claim token the browser kept, or by the payer's verified address.
import { beforeEach, describe, expect, it, vi } from 'vitest'

interface Donation {
  _id: string
  orderId: string
  uid: string | null
  status: string
  amount: number
  currency: 'UYU' | 'USD'
  provider: 'mercadopago' | 'paypal'
  approvedAt: Date | null
  payerEmail?: string | null
}

const orders = new Map<string, { uid: string | null; claimedAt?: Date }>()
let donations: Donation[] = []
const users = new Map<string, { adFreeUntil?: Date | null; email?: string }>()
const sendMail = vi.fn(async () => undefined)
const syncApiKeyPlans = vi.fn(async () => undefined)

function matches(doc: Record<string, unknown>, filter: Record<string, unknown>): boolean {
  return Object.entries(filter).every(([k, v]) => {
    if (v && typeof v === 'object' && '$in' in v)
      return (v as { $in: unknown[] }).$in.includes(doc[k])
    if (v && typeof v === 'object' && '$ne' in v) return doc[k] !== (v as { $ne: unknown }).$ne
    return (doc[k] ?? null) === v
  })
}

const query = <T>(rows: () => T[]) => ({
  lean: async () => rows(),
  limit: (n: number) => ({ lean: async () => rows().slice(0, n) }),
})

vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn().mockResolvedValue(null) }))
vi.mock('../../server/utils/apiKeyPlanSync', () => ({ syncApiKeyPlans }))
vi.mock('../../server/utils/telegram', () => ({ sendTelegram: vi.fn() }))
vi.mock('../../server/utils/mailer', () => ({ isMailerConfigured: () => true, sendMail }))
vi.mock('../../server/models/AdFreeOrder', () => ({
  AdFreeOrderModel: {
    updateOne: async (filter: { _id: string; uid: null }, update: { $set: { uid: string } }) => {
      const order = orders.get(filter._id)
      if (!order || order.uid !== filter.uid) return { modifiedCount: 0 }
      Object.assign(order, update.$set)
      return { modifiedCount: 1 }
    },
    findById: (id: string) => query(() => orders.get(id) ?? null) as any,
  },
}))
vi.mock('../../server/models/AdFreeDonation', () => ({
  AdFreeDonationModel: {
    find: (filter: Record<string, unknown>) =>
      query(() => donations.filter(d => matches(d as any, filter))),
    exists: async (filter: Record<string, unknown>) =>
      donations.some(d => matches(d as any, filter)) ? { _id: 'x' } : null,
    updateMany: async (filter: Record<string, unknown>, update: { $set: Partial<Donation> }) => {
      const hit = donations.filter(d => matches(d as any, filter))
      for (const d of hit) Object.assign(d, update.$set)
      return { modifiedCount: hit.length }
    },
  },
}))
vi.mock('../../server/models/User', () => ({
  UserModel: {
    updateOne: async (filter: { _id: string }, update: { $set: object }) => {
      users.set(filter._id, { ...users.get(filter._id), ...update.$set })
    },
    findById: (id: string) => query(() => users.get(id) ?? null) as any,
  },
}))
vi.stubGlobal('useRuntimeConfig', () => ({ public: { siteUrl: 'https://example.invalid' } }))

const {
  claimByPayerEmail,
  claimHashOf,
  claimOrderByPayer,
  claimOrderForUser,
  claimTokenMatches,
  newClaimToken,
} = await import('../../server/utils/adFreeStore')
const { parseGuestOrderRequest } = await import('../../server/utils/adFreeGuest')
const {
  AD_FREE_CARD_TRY_KEY,
  CLAIM_MAX_AGE_MS,
  forgetCardTry,
  parseClaims,
  readCardTry,
  rememberCardTry,
} = await import('../../utils/adFreeClaim')

const ORDER = 'a'.repeat(24)
const OTHER = 'b'.repeat(24)
const recent = new Date(Date.now() - 86_400_000)

const donation = (over: Partial<Donation> = {}): Donation => ({
  _id: `mp:${Math.random()}`,
  orderId: ORDER,
  uid: null,
  status: 'approved',
  amount: 590,
  currency: 'UYU',
  provider: 'mercadopago',
  approvedAt: recent,
  payerEmail: 'ana@example.com',
  ...over,
})

beforeEach(() => {
  orders.clear()
  users.clear()
  donations = []
  sendMail.mockClear()
  syncApiKeyPlans.mockClear()
})

describe('claim token', () => {
  it('is random, kept only as its hash, and checked against that hash', () => {
    const a = newClaimToken()
    const b = newClaimToken()
    expect(a.token).toMatch(/^[a-f0-9]{48}$/)
    expect(a.token).not.toBe(b.token)
    expect(a.hash).toBe(claimHashOf(a.token))
    expect(a.hash).not.toContain(a.token)
    expect(claimTokenMatches(a.hash, a.token)).toBe(true)
    expect(claimTokenMatches(a.hash, b.token)).toBe(false)
  })

  it('never opens an order without a hash (a signed-in order) or with a malformed token', () => {
    const { token, hash } = newClaimToken()
    expect(claimTokenMatches(null, token)).toBe(false)
    expect(claimTokenMatches(hash, token.toUpperCase())).toBe(false)
    expect(claimTokenMatches(hash, 42)).toBe(false)
  })
})

describe('parseGuestOrderRequest', () => {
  it('takes an order id and a token of the exact shapes, and nothing else', () => {
    const token = 'c'.repeat(48)
    expect(parseGuestOrderRequest({ orderId: ORDER, token })).toEqual({ orderId: ORDER, token })
    expect(parseGuestOrderRequest({ orderId: ORDER })).toBeNull()
    expect(parseGuestOrderRequest({ orderId: { $ne: null }, token })).toBeNull()
    expect(parseGuestOrderRequest({ orderId: ORDER, token: 'short' })).toBeNull()
    expect(parseGuestOrderRequest(null)).toBeNull()
  })
})

describe('parseClaims', () => {
  const now = 10_000_000_000
  const claim = (orderId: string, at: number) => ({ orderId, token: 'd'.repeat(48), at })

  it('keeps valid claims, newest first, and drops old, future or malformed ones', () => {
    const raw = JSON.stringify([
      claim(ORDER, now - 1000),
      claim(OTHER, now - 10),
      claim('c'.repeat(24), now - CLAIM_MAX_AGE_MS),
      claim('e'.repeat(24), now + 1000),
      { orderId: ORDER, token: 'nope', at: now },
    ])
    expect(parseClaims(raw, now).map(c => c.orderId)).toEqual([OTHER, ORDER])
    expect(parseClaims('not json', now)).toEqual([])
    expect(parseClaims(null, now)).toEqual([])
  })
})

describe('claimOrderForUser', () => {
  it('moves the order and its payments to the account, and thanks for the approved one', async () => {
    orders.set(ORDER, { uid: null })
    users.set('u1', { email: 'ana@example.com' })
    donations = [donation(), donation({ status: 'pending', approvedAt: null })]
    expect(await claimOrderForUser(ORDER, 'u1')).toBe('ok')
    expect(orders.get(ORDER)?.uid).toBe('u1')
    expect(donations.every(d => d.uid === 'u1')).toBe(true)
    expect(users.get('u1')?.adFreeUntil).toBeInstanceOf(Date)
    expect(syncApiKeyPlans).toHaveBeenCalledWith('u1')
    await vi.waitFor(() => expect(sendMail).toHaveBeenCalledTimes(1))
  })

  it('changes nothing the second time', async () => {
    orders.set(ORDER, { uid: null })
    donations = [donation()]
    await claimOrderForUser(ORDER, 'u1')
    sendMail.mockClear()
    expect(await claimOrderForUser(ORDER, 'u1')).toBe('ok')
    expect(sendMail).not.toHaveBeenCalled()
  })

  it('brings over a payment a webhook wrote after the claim', async () => {
    orders.set(ORDER, { uid: 'u1' })
    donations = [donation()]
    expect(await claimOrderForUser(ORDER, 'u1')).toBe('ok')
    expect(donations[0]!.uid).toBe('u1')
  })

  it('answers not_found for an order of another account or one that does not exist', async () => {
    orders.set(ORDER, { uid: 'someone-else' })
    donations = [donation({ uid: 'someone-else' })]
    expect(await claimOrderForUser(ORDER, 'u1')).toBe('not_found')
    expect(await claimOrderForUser(OTHER, 'u1')).toBe('not_found')
    expect(donations[0]!.uid).toBe('someone-else')
  })
})

describe('claimByPayerEmail', () => {
  it('claims approved guest payments of the verified address only', async () => {
    orders.set(ORDER, { uid: null })
    orders.set(OTHER, { uid: null })
    donations = [
      donation(),
      donation({ orderId: OTHER, status: 'pending', approvedAt: null }),
      donation({ orderId: OTHER, payerEmail: 'other@example.com' }),
    ]
    expect(await claimByPayerEmail('u1', 'Ana@Example.com', false)).toBe(0)
    expect(await claimByPayerEmail('u1', null, true)).toBe(0)
    expect(orders.get(ORDER)?.uid).toBeNull()

    expect(await claimByPayerEmail('u1', ' Ana@Example.com ', true)).toBe(1)
    expect(orders.get(ORDER)?.uid).toBe('u1')
    expect(orders.get(OTHER)?.uid).toBeNull()
  })
})

describe('claimOrderByPayer', () => {
  const ana = { uid: 'u1', email: 'Ana@Example.com', emailVerified: true }

  it('moves the order with a pending cash payment too, and nobody else opens it', async () => {
    orders.set(ORDER, { uid: null })
    donations = [donation({ status: 'pending', approvedAt: null })]
    expect(await claimOrderByPayer(ORDER, { ...ana, emailVerified: false })).toBe(false)
    expect(await claimOrderByPayer(ORDER, { ...ana, email: 'otra@example.com' })).toBe(false)
    expect(orders.get(ORDER)?.uid).toBeNull()
    expect(await claimOrderByPayer(ORDER, ana)).toBe(true)
    expect(orders.get(ORDER)?.uid).toBe('u1')
  })

  it('a refunded or rejected payment gives no right to the order', async () => {
    orders.set(ORDER, { uid: null })
    donations = [donation({ status: 'refunded' })]
    expect(await claimOrderByPayer(ORDER, ana)).toBe(false)
  })
})

describe('la tarjeta enviada sin respuesta', () => {
  const id = 'a'.repeat(24)
  const now = Date.parse('2027-01-10T12:00:00Z')

  it('se recuerda un día y sólo la olvida su propia respuesta', () => {
    const kept = new Map<string, string>()
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => kept.get(key) ?? null,
        setItem: (key: string, value: string) => kept.set(key, value),
        removeItem: (key: string) => kept.delete(key),
      },
    })
    expect(readCardTry(now)).toBeNull()
    rememberCardTry(id, now)
    expect(readCardTry(now + 3_600_000)).toBe(id)
    expect(readCardTry(now + 86_400_000)).toBeNull()
    forgetCardTry('b'.repeat(24), now)
    expect(readCardTry(now)).toBe(id)
    forgetCardTry(id, now)
    expect(readCardTry(now)).toBeNull()
    kept.set(AD_FREE_CARD_TRY_KEY, '{"orderId":"<x>"')
    expect(readCardTry(now)).toBeNull()
    vi.stubGlobal('window', undefined)
  })
})
