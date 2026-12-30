import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ACTIVATE_MIN_AGE_MS } from '../../utils/adFreeReminders'

// A guest who paid and closed the tab: one email saying how to activate it, and the order opens from
// another browser once the payer's own address signs in.
const mocks = vi.hoisted(() => ({
  donations: vi.fn(),
  claimMail: vi.fn(),
  mail: vi.fn(),
  findOrder: vi.fn(),
  claimByEmail: vi.fn(),
  status: vi.fn(),
}))
const list = (rows: () => unknown) => {
  const chain = { sort: () => chain, limit: () => chain, lean: async () => rows() }
  return chain
}
vi.mock('../../server/models/AdFreeDonation', () => ({
  AdFreeDonationModel: { find: (filter: unknown) => list(() => mocks.donations(filter)) },
}))
vi.mock('../../server/models/AdFreeOrder', () => ({
  AdFreeOrderModel: {
    find: () => list(() => []),
    updateOne: mocks.claimMail,
    findById: () => ({ lean: mocks.findOrder }),
  },
}))
vi.mock('../../server/models/AdFreeSubscription', () => ({
  AdFreeSubscriptionModel: { distinct: async () => [] },
}))
vi.mock('../../server/models/User', () => ({ UserModel: { find: () => list(() => []) } }))
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
vi.mock('../../server/utils/mailer', () => ({
  isMailerConfigured: () => true,
  sendMail: mocks.mail,
}))
vi.mock('../../server/utils/auth', () => ({
  requireUser: async () => ({ uid: 'ana', email: 'ana@example.org', emailVerified: true }),
}))
vi.mock('../../server/utils/adFreeStore', () => ({
  dateEs: String,
  adFreeSummary: async () => ({ active: true }),
  claimOrderByPayer: mocks.claimByEmail,
  sessionIsComplimentary: () => false,
}))
vi.mock('../../server/utils/adFreeReconcile', () => ({ orderStatus: mocks.status }))

const orderId = 'a'.repeat(24)
// The limit itself: tests/unit/adFreeQuestions.test.ts.
vi.mock('../../server/utils/adFreeQuestions', () => ({ limitOrderQuestions: vi.fn() }))
vi.stubGlobal('defineTask', (task: unknown) => task)
vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('setResponseHeader', vi.fn())
vi.stubGlobal('readBody', async () => ({ orderId }))
vi.stubGlobal('useRuntimeConfig', () => ({ public: { siteUrl: 'https://x.uy' } }))
vi.stubGlobal('createError', (e: object) => Object.assign(new Error('http'), e))

const task = (await import('../../server/tasks/adfree/reminders')).default as unknown as {
  run: () => Promise<{ result: { activate: number } }>
}
const confirm = (await import('../../server/api/me/ad-free/confirm.post')).default as unknown as (
  event: unknown
) => Promise<{ status: string }>
const order = {
  _id: orderId,
  uid: null as string | null,
  provider: 'mercadopago',
  amount: 199,
  currency: 'UYU',
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.status.mockResolvedValue('approved')
  mocks.donations.mockReturnValue([{ ...order, orderId, payerEmail: 'ana@example.org' }])
  mocks.claimMail.mockResolvedValue({ modifiedCount: 1 })
})

describe('a guest payment nobody activated', () => {
  it('writes once to the payer, an hour later at the earliest', async () => {
    expect((await task.run()).result.activate).toBe(1)
    const filter = mocks.donations.mock.calls[0]![0]
    expect(filter).toMatchObject({ uid: null, status: 'approved' })
    expect(Date.now() - filter.approvedAt.$lte.getTime()).toBeGreaterThanOrEqual(
      ACTIVATE_MIN_AGE_MS
    )
    expect(mocks.claimMail.mock.calls[0]![0]).toEqual({
      _id: orderId,
      uid: null,
      unpaidRemindedAt: null,
    })
    expect(mocks.mail.mock.calls[0]![0].to).toBe('ana@example.org')
    expect(mocks.mail.mock.calls[0]![0].text).toContain('No tenés que pagar nada más')
    // The address was typed by hand: it may be somebody else's.
    expect(mocks.mail.mock.calls[0]![0].text).toContain('Si no hiciste este pago')
    // Without the order the page would offer to pay again.
    expect(mocks.mail.mock.calls[0]![0].html).toContain(`/cuenta/sin-publicidad?orden=${orderId}`)
  })

  it('writes one email to somebody who paid twice, with both workers at it', async () => {
    const row = { ...order, payerEmail: 'ana@example.org' }
    mocks.donations.mockReturnValue([
      { ...row, orderId },
      { ...row, orderId: 'b'.repeat(24) },
    ])
    const taken = new Set<string>()
    mocks.claimMail.mockImplementation(async ({ _id }: { _id: string }) => {
      const modifiedCount = taken.has(_id) ? 0 : 1
      taken.add(_id)
      return { modifiedCount }
    })
    await Promise.all([task.run(), task.run()])
    expect(mocks.mail).toHaveBeenCalledTimes(1)
  })

  it('stays silent when it was activated or somebody already wrote', async () => {
    mocks.claimMail.mockResolvedValue({ modifiedCount: 0 })
    expect((await task.run()).result.activate).toBe(0)
    expect(mocks.mail).not.toHaveBeenCalled()
  })

  it('gives the claim back when the email fails, so tomorrow tries again', async () => {
    mocks.mail.mockRejectedValueOnce(new Error('smtp'))
    expect((await task.run()).result.activate).toBe(0)
    expect(mocks.claimMail.mock.calls.at(-1)![1]).toEqual({ $set: { unpaidRemindedAt: null } })
  })
})

describe('the order opened from another browser', () => {
  it('activates with the verified address of the payer', async () => {
    mocks.findOrder.mockResolvedValueOnce(order).mockResolvedValueOnce({ ...order, uid: 'ana' })
    mocks.claimByEmail.mockResolvedValue(true)
    expect((await confirm({})).status).toBe('approved')
    expect(mocks.claimByEmail).toHaveBeenCalledWith(
      orderId,
      expect.objectContaining({ uid: 'ana' })
    )
    // The provider first: its notification may not have arrived yet.
    expect(mocks.status.mock.invocationCallOrder[0]!).toBeLessThan(
      mocks.claimByEmail.mock.invocationCallOrder[0]!
    )
  })

  it('stays a 404 for anybody else, and never tries an order with an owner', async () => {
    mocks.findOrder.mockResolvedValue(order)
    mocks.claimByEmail.mockResolvedValue(false)
    await expect(confirm({})).rejects.toMatchObject({ statusCode: 404 })
    mocks.claimByEmail.mockClear()
    mocks.findOrder.mockResolvedValue({ ...order, uid: 'otra' })
    await expect(confirm({})).rejects.toMatchObject({ statusCode: 404 })
    expect(mocks.claimByEmail).not.toHaveBeenCalled()
  })
})
