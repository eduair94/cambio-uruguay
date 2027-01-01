import { beforeEach, describe, expect, it, vi } from 'vitest'
import { installNitroGlobals } from './helpers/nitro'

// POST /api/arrepentimiento and the retry task: the request is stored before any email, a mail
// failure never loses it, and the answer is the same whoever's address it is.
interface Row {
  _id: string
  reference: string
  email: string
  payment: string
  comment: string
  locale: string
  copySentAt: Date | null
  noticeSentAt: Date | null
  tries: number
  nextTryAt: Date | null
  createdAt: Date
}
const rows: Row[] = []
const log: string[] = []

const create = vi.fn(async (doc: Partial<Row>) => {
  const row = {
    copySentAt: null,
    noticeSentAt: null,
    tries: 0,
    createdAt: new Date(),
    ...doc,
    _id: String(rows.length + 1),
  } as Row
  rows.push(row)
  log.push('stored')
  return { ...row }
})
const updateOne = vi.fn(
  async (
    filter: { _id: string; nextTryAt?: Date },
    update: { $set: Partial<Row>; $inc?: { tries: number } }
  ) => {
    const row = rows.find(
      item => item._id === filter._id && (!filter.nextTryAt || item.nextTryAt === filter.nextTryAt)
    )
    if (!row) return { modifiedCount: 0 }
    Object.assign(row, update.$set)
    row.tries += update.$inc?.tries ?? 0
    return { modifiedCount: 1 }
  }
)
/** The day's receipts: the counter changes in one step, as in the database. */
const quotas = new Map<string, number>()
let quotaRace = false
const WithdrawalCopyQuotaModel = {
  findOneAndUpdate: ({ _id }: { _id: string }, update: { $inc: { attempts: number } }) => ({
    lean: async () => {
      if (quotaRace) {
        quotaRace = false
        throw Object.assign(new Error('dup'), { code: 11000 })
      }
      const attempts = (quotas.get(_id) ?? 0) + update.$inc.attempts
      quotas.set(_id, attempts)
      return { _id, attempts }
    },
  }),
  updateMany: async (
    { _id }: { _id: { $in: string[] } },
    update: { $inc: { attempts: number } }
  ) => {
    for (const id of _id.$in) quotas.set(id, quotas.get(id)! + update.$inc.attempts)
  },
}
const find = vi.fn((filter: { nextTryAt: { $lte: Date } }) => {
  const due = rows.filter(row => row.nextTryAt && row.nextTryAt <= filter.nextTryAt.$lte)
  const query = {
    select: () => query,
    sort: () => query,
    limit: () => query,
    lean: async () => due.map(row => ({ ...row })),
  }
  return query
})
const spendPow = vi.fn()
const verifySolution = vi.fn()
const sendMail = vi.fn()
const sendTelegram = vi.fn()
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
vi.mock('../../server/models/PowSpend', () => ({ spendPow }))
vi.mock('../../server/utils/ipRateLimit', () => ({
  visitorIp: (event: { ip: string }) => event.ip,
}))
vi.mock('../../server/utils/proofOfWork', () => ({
  powKey: () => 'key',
  powSecretFrom: () => 'secret',
  verifySolution,
}))
vi.mock('../../server/utils/mailer', () => ({ isMailerConfigured: () => true, sendMail }))
vi.mock('../../server/utils/telegram', () => ({
  sendTelegram,
  escapeTelegramMarkdown: (text: string) => text,
}))
vi.mock('../../server/models/WithdrawalRequest', () => ({
  WithdrawalRequestModel: { create, updateOne, find },
  WithdrawalCopyQuotaModel,
}))
const { readBody } = installNitroGlobals()
vi.stubGlobal('setResponseHeaders', vi.fn())
vi.stubGlobal('useRuntimeConfig', () => ({
  feedback: { to: 'owner@example.com' },
  telegram: { adminChatId: '1' },
  public: { siteUrl: 'https://cambio-uruguay.com' },
}))
const handler = (await import('../../server/api/arrepentimiento.post')).default as unknown as (
  event: unknown
) => Promise<Record<string, unknown>>
const { retryWithdrawals, withdrawalReference } =
  await import('../../server/utils/withdrawalDelivery')

const sent = {
  email: 'Ana@Example.com',
  payment: '98765',
  comment: '<b>hola</b>',
  locale: 'es',
  pow: { signature: 'one' },
}
let visitor = 0
const post = (body: unknown = sent, ip = `10.0.0.${++visitor}`) => {
  readBody.mockResolvedValue(body)
  return handler({ ip })
}
const mailTo = (address: string) =>
  sendMail.mock.calls.map(([mail]) => mail).filter(mail => mail.to === address)
const later = (minutes: number) => new Date(Date.now() + minutes * 60_000)

describe('POST /api/arrepentimiento', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    rows.length = 0
    quotas.clear()
    log.length = 0
    vi.spyOn(console, 'error').mockImplementation(() => {})
    spendPow.mockResolvedValue(true)
    verifySolution.mockReturnValue('ok')
    sendTelegram.mockResolvedValue(true)
    sendMail.mockImplementation(async () => void log.push('mail'))
  })

  it('stores the request first, then sends the receipt and the notice', async () => {
    const answer = await post()
    expect(log).toEqual(['stored', 'mail', 'mail'])
    expect(rows[0]).toMatchObject({
      email: 'ana@example.com',
      payment: '98765',
      nextTryAt: null,
      tries: 1,
    })
    expect(answer).toEqual({
      ok: true,
      reference: rows[0]!.reference,
      receivedAt: rows[0]!.createdAt.toISOString(),
      copySent: true,
    })
    expect(answer.reference).toMatch(/^BA-\d{8}-[2-9A-HJ-NP-Z]{6}$/)

    const [copy] = mailTo('ana@example.com')
    expect(copy.text).toContain(answer.reference)
    const [notice] = mailTo('owner@example.com')
    expect(notice.replyTo).toBe('ana@example.com')
    expect(notice.text).toContain('98765')
    expect(notice.html).toContain('&lt;b&gt;hola&lt;/b&gt;')
    expect(notice.html).not.toContain('<b>hola</b>')
  })

  it('never sends what a stranger wrote to the address they typed', async () => {
    await post({ ...sent, payment: 'REF-RARA', comment: 'visitá mi sitio' })
    const [copy] = mailTo('ana@example.com')
    for (const part of [copy.subject, copy.text, copy.html]) {
      expect(part).not.toContain('REF-RARA')
      expect(part).not.toContain('visitá mi sitio')
    }
  })

  it('keeps the personal data out of Telegram', async () => {
    await post()
    expect(sendTelegram).toHaveBeenCalledTimes(1)
    const text = sendTelegram.mock.calls[0]![1]
    expect(text).toContain(rows[0]!.reference)
    expect(text).not.toMatch(/ana@|98765|hola/)
  })

  it.each([
    ['no email', { ...sent, email: '' }],
    ['an address without a domain', { ...sent, email: 'ana@' }],
    ['two addresses', { ...sent, email: 'a@b.com,c@d.com' }],
    ['an address hidden in a name', { ...sent, email: 'x<ana@example.com>' }],
    ['a query', { ...sent, email: { $gt: '' } }],
    ['an endless address', { ...sent, email: `${'a'.repeat(200)}@example.com` }],
  ])('refuses %s and stores nothing', async (_, body) => {
    await expect(post(body)).rejects.toMatchObject({ statusCode: 400 })
    expect(create).not.toHaveBeenCalled()
    expect(sendMail).not.toHaveBeenCalled()
  })

  it('keeps nothing from a bot, a bad proof or a used one', async () => {
    await expect(post({ ...sent, website: 'x' })).resolves.toEqual({ ok: true })
    verifySolution.mockReturnValueOnce('expired')
    await expect(post()).rejects.toMatchObject({ statusCode: 403 })
    spendPow.mockResolvedValueOnce(false)
    await expect(post()).rejects.toMatchObject({ statusCode: 403 })
    expect(create).not.toHaveBeenCalled()
  })

  it('limits the requests of one visitor', async () => {
    for (let i = 0; i < 3; i++) await post(sent, 'same')
    await expect(post(sent, 'same')).rejects.toMatchObject({ statusCode: 429 })
    expect(create).toHaveBeenCalledTimes(3)
  })

  it('draws another number when one repeats', async () => {
    create.mockRejectedValueOnce(Object.assign(new Error('dup'), { code: 11000 }))
    await expect(post()).resolves.toMatchObject({ ok: true, copySent: true })
    expect(create).toHaveBeenCalledTimes(2)
  })

  it('fails out loud when the request cannot be stored', async () => {
    create.mockRejectedValueOnce(new Error('mongo down'))
    await expect(post()).rejects.toThrow('mongo down')
    expect(sendMail).not.toHaveBeenCalled()
  })

  it('answers with the number when the mail server fails, and the task sends both later', async () => {
    sendMail.mockRejectedValue(Object.assign(new Error('smtp ana@example.com'), { code: 'EAUTH' }))
    const answer = await post()
    expect(answer).toMatchObject({ ok: true, reference: rows[0]!.reference, copySent: false })
    expect(rows[0]).toMatchObject({ copySentAt: null, noticeSentAt: null })
    expect(rows[0]!.nextTryAt).toBeInstanceOf(Date)
    expect(sendTelegram.mock.calls[0]![1]).toContain('El correo no salió')
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('ana@')

    // Not due yet.
    expect(await retryWithdrawals(later(5))).toBe(0)
    // Still down: no second Telegram with the same news.
    expect(await retryWithdrawals(later(31))).toBe(1)
    expect(sendTelegram).toHaveBeenCalledTimes(1)

    sendMail.mockReset().mockResolvedValue(undefined)
    expect(await retryWithdrawals(later(62))).toBe(1)
    expect(mailTo('ana@example.com')).toHaveLength(1)
    expect(mailTo('owner@example.com')).toHaveLength(1)
    expect(rows[0]!.nextTryAt).toBeNull()
    expect(await retryWithdrawals(later(200))).toBe(0)
  })

  it('does not send again what already went out', async () => {
    sendMail.mockImplementation(async ({ to }) => {
      if (to === 'owner@example.com') throw new Error('smtp')
    })
    await expect(post()).resolves.toMatchObject({ copySent: true })
    sendMail.mockReset().mockResolvedValue(undefined)
    await retryWithdrawals(later(31))
    expect(sendMail).toHaveBeenCalledTimes(1)
    expect(mailTo('owner@example.com')).toHaveLength(1)
  })

  it('lets one worker only take a retry', async () => {
    sendMail.mockRejectedValue(new Error('smtp'))
    await post()
    sendMail.mockReset().mockResolvedValue(undefined)
    const both = await Promise.all([retryWithdrawals(later(31)), retryWithdrawals(later(31))])
    expect(both.reduce((sum, n) => sum + n)).toBe(1)
    expect(sendMail).toHaveBeenCalledTimes(2)
  })

  it('stops the receipt after a day, and keeps trying the notice', async () => {
    sendMail.mockRejectedValue(new Error('smtp'))
    await post()
    sendMail.mockReset().mockResolvedValue(undefined)
    await retryWithdrawals(later(25 * 60))
    expect(mailTo('ana@example.com')).toHaveLength(0)
    expect(mailTo('owner@example.com')).toHaveLength(1)
    expect(rows[0]!.nextTryAt).toBeNull()
  })

  it('sends three receipts a day to one address, and stores every request', async () => {
    for (let i = 0; i < 5; i++) await post()
    expect(rows).toHaveLength(5)
    expect(mailTo('ana@example.com')).toHaveLength(3)
    expect(mailTo('owner@example.com')).toHaveLength(5)
  })

  it('takes the place again when another request creates the counter first', async () => {
    quotaRace = true
    await expect(post()).resolves.toMatchObject({ copySent: true })
    expect([...quotas.values()]).toEqual([1, 1])
  })

  it('sends 200 receipts a day at most, and a failed one does not count', async () => {
    sendMail.mockImplementation(async ({ to }) => {
      if (to === 'ana@example.com') throw new Error('smtp')
    })
    await post()
    expect([...quotas.values()]).toEqual([0, 0])
    const all = [...quotas.keys()].find(id => id.endsWith(':all'))!
    quotas.set(all, 199)
    await expect(post({ ...sent, email: 'b@example.com' })).resolves.toMatchObject({
      copySent: true,
    })
    await expect(post({ ...sent, email: 'c@example.com' })).resolves.toMatchObject({
      copySent: false,
    })
    expect(mailTo('c@example.com')).toHaveLength(0)
  })

  it('says that the receipt left without waiting for the notice, and writes it down then', async () => {
    let noticeLeaves = () => {}
    sendMail.mockImplementation(({ to }) =>
      to === 'owner@example.com'
        ? new Promise<void>(resolve => (noticeLeaves = resolve))
        : Promise.resolve()
    )
    await expect(post()).resolves.toMatchObject({ copySent: true })
    expect(rows[0]).toMatchObject({ copySentAt: expect.any(Date), noticeSentAt: null })
    noticeLeaves()
    await vi.waitFor(() => expect(rows[0]!.nextTryAt).toBeNull())
    expect(rows[0]!.noticeSentAt).toBeInstanceOf(Date)
  })

  // Last: these requests use up the owner's 30 notices of the hour.
  it('keeps that limit when the requests arrive together', async () => {
    sendMail.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 20)))
    await Promise.all(Array.from({ length: 20 }, () => post()))
    expect(rows).toHaveLength(20)
    expect(mailTo('ana@example.com')).toHaveLength(3)
  })
})

describe('the reference', () => {
  it('carries the day of Uruguay', () => {
    // 01:30 UTC of 1 January is still 31 December there.
    expect(withdrawalReference(new Date('2027-01-01T01:30:00Z'))).toMatch(/^BA-20261231-/)
    expect(withdrawalReference(new Date('2027-01-01T03:30:00Z'))).toMatch(/^BA-20270101-/)
  })
})
