import { createHash } from 'node:crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { installNitroGlobals } from './helpers/nitro'
import { createChallenge, powKey } from '../../server/utils/proofOfWork'

// POST /api/site-review (/opinion-detallada): the proof of work of the guest alerts, screenshots
// validated by their bytes, the review stored before the owner is told, and an email or Telegram
// failure never failing the request. Models, mail and Telegram are in-memory fakes.

const reviews: Record<string, unknown>[] = []
const shotRows: Record<string, unknown>[] = []
const spent = new Set<string>()
let failCreate = false
let storedToday = 0

vi.mock('../../server/models/SiteReview', () => ({
  SiteReviewModel: {
    create: vi.fn(async (doc: Record<string, unknown>) => {
      if (failCreate) throw new Error('mongo down')
      const row = { ...doc, createdAt: new Date() }
      reviews.push(row)
      return row
    }),
    updateOne: vi.fn(async () => ({})),
  },
}))
vi.mock('../../server/models/SiteReviewShot', () => ({
  SiteReviewShotModel: {
    insertMany: vi.fn(async (docs: Record<string, unknown>[]) => shotRows.push(...docs)),
    aggregate: vi.fn(async () => (storedToday ? [{ bytes: storedToday }] : [])),
    deleteMany: vi.fn(async () => {
      shotRows.length = 0
    }),
  },
}))
vi.mock('../../server/models/PowSpend', () => ({
  spendPow: vi.fn(async (signature: string) => {
    if (spent.has(signature)) return false
    spent.add(signature)
    return true
  }),
}))
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn(async () => {}) }))
const sendMail = vi.fn(async (_mail: Record<string, unknown>) => {})
vi.mock('../../server/utils/mailer', () => ({
  isMailerConfigured: () => true,
  sendMail: (mail: Record<string, unknown>) => sendMail(mail),
}))
const sendTelegram = vi.fn(async () => true)
vi.mock('../../server/utils/telegram', () => ({
  sendTelegram,
  escapeTelegramMarkdown: (text: string) => text,
}))
let body: unknown = null
let bodyGate: Promise<void> | null = null
const readBody = vi.fn(async () => {
  if (bodyGate) await bodyGate
  return body
})
vi.mock('../../server/utils/boundedJsonBody', () => ({
  readBoundedJsonBody: () => readBody(),
}))

vi.stubGlobal('useRuntimeConfig', () => ({
  botCheckSecret: 'secreto',
  feedback: { to: 'owner@example.com' },
  telegram: { adminChatId: '42' },
}))
installNitroGlobals()
let ip = '203.0.113.1'
let cfIp = ''
vi.stubGlobal('setResponseHeaders', vi.fn())
vi.stubGlobal('getRequestIP', () => ip)
vi.stubGlobal('getRequestHeader', (_event: unknown, name: string) =>
  name === 'cf-connecting-ip' ? cfIp : name === 'user-agent' ? 'Mozilla/5.0 (iPhone)' : undefined
)

const handler = (await import('../../server/api/site-review/index.post')).default as (
  event: unknown
) => Promise<{ ok: boolean; shotsDropped?: boolean }>

const key = powKey('secreto')!
function solved() {
  const c = createChallenge(key, Date.now() - 10_000, 2_000)
  for (let number = 0; number <= c.maxnumber; number++)
    if (
      createHash('sha256')
        .update(c.salt + number)
        .digest('hex') === c.challenge
    )
      return { challenge: c.challenge, salt: c.salt, signature: c.signature, number }
  throw new Error('sin solución')
}

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  ...[
    ['IHDR', Buffer.from([0, 0, 4, 176, 0, 0, 3, 132, 8, 6, 0, 0, 0])], // 1200 × 900
    ['tEXt', Buffer.from('Author-Fulano', 'latin1')],
    ['IDAT', Buffer.from([1, 2, 3])],
    ['IEND', Buffer.alloc(0)],
  ].map(([type, data]) => {
    const length = Buffer.alloc(4)
    length.writeUInt32BE((data as Buffer).length)
    return Buffer.concat([
      length,
      Buffer.from(type as string, 'latin1'),
      data as Buffer,
      Buffer.alloc(4),
    ])
  }),
])
const pngUrl = `data:image/webp;base64,${png.toString('base64')}`

let counter = 0
beforeEach(() => {
  reviews.length = 0
  shotRows.length = 0
  failCreate = false
  storedToday = 0
  cfIp = ''
  bodyGate = null
  readBody.mockClear()
  sendMail.mockClear()
  sendTelegram.mockClear()
  ip = `203.0.113.${++counter}`
})

const send = (payload: Record<string, unknown>) => {
  body = payload
  return handler({})
}

describe('POST /api/site-review', () => {
  it('stores the review and its screenshots, then emails them to the owner', async () => {
    await expect(
      send({
        source: 'whatsapp',
        answers: { seccion: 'alquileres', fallo: ['login-google'], paso: 'Se queda en blanco' },
        shots: [pngUrl],
        email: 'persona@example.com',
        contactOk: true,
        pow: solved(),
      })
    ).resolves.toEqual({ ok: true })

    expect(reviews).toHaveLength(1)
    const review = reviews[0]!
    expect(review).toMatchObject({
      source: 'whatsapp',
      section: 'alquileres',
      texts: { paso: 'Se queda en blanco' },
      contactOk: true,
      technical: true,
      userAgent: 'Mozilla/5.0 (iPhone)',
    })
    expect(shotRows).toHaveLength(1)
    // Stored as what the bytes are (PNG), not what the data URL said (WebP), without its text.
    expect(shotRows[0]).toMatchObject({ mime: 'image/png', reviewId: review._id })
    expect((shotRows[0]!.data as Buffer).toString('latin1')).not.toContain('Fulano')
    expect((review.shotIds as unknown[]).map(String)).toEqual([String(shotRows[0]!._id)])

    expect(sendMail).toHaveBeenCalledOnce()
    const mail = sendMail.mock.calls[0]![0]
    expect(mail).toMatchObject({ to: 'owner@example.com', replyTo: 'persona@example.com' })
    expect(mail.attachments).toEqual([
      expect.objectContaining({ filename: 'captura-1.png', contentType: 'image/png' }),
    ])
    expect(sendTelegram).toHaveBeenCalledOnce()
  })

  it('answers ok to a bot that fills the honeypot, and stores nothing', async () => {
    await expect(send({ website: 'x', answers: { falto: 'x' } })).resolves.toEqual({ ok: true })
    expect(reviews).toHaveLength(0)
  })

  it('refuses a request without a valid proof of work', async () => {
    await expect(send({ answers: { falto: 'x' } })).rejects.toMatchObject({
      statusCode: 403,
      statusMessage: 'bot-check:malformed',
    })
    expect(reviews).toHaveLength(0)
  })

  it('refuses a proof used twice', async () => {
    const pow = solved()
    await send({ answers: { falto: 'una vez' }, pow })
    await expect(send({ answers: { falto: 'otra vez' }, pow })).rejects.toMatchObject({
      statusCode: 403,
      statusMessage: 'bot-check:reused',
    })
    expect(reviews).toHaveLength(1)
  })

  it('names the screenshot it refuses, and keeps the proof for the retry', async () => {
    const pow = solved()
    const fake = `data:image/png;base64,${Buffer.from('<svg/>').toString('base64')}`
    await expect(
      send({ answers: { falto: 'x' }, shots: [pngUrl, fake], pow })
    ).rejects.toMatchObject({ statusCode: 400, statusMessage: 'shot:type:1' })
    expect(reviews).toHaveLength(0)
    expect(shotRows).toHaveLength(0)
    await expect(send({ answers: { falto: 'x' }, shots: [pngUrl], pow })).resolves.toEqual({
      ok: true,
    })
  })

  it('refuses a review that says nothing', async () => {
    await expect(
      send({ answers: { seccion: 'autos', dispositivo: 'android' }, pow: solved() })
    ).rejects.toMatchObject({ statusCode: 400, statusMessage: 'Invalid review: empty' })
  })

  it('a failed email does not fail the request', async () => {
    sendMail.mockRejectedValueOnce(new Error('smtp down'))
    await expect(send({ answers: { falto: 'x' }, pow: solved() })).resolves.toEqual({ ok: true })
    expect(reviews).toHaveLength(1)
    // Not technical: no user agent kept.
    expect(reviews[0]!.userAgent).toBeNull()
  })

  it('limits by address before reading the body, and prefers the address Cloudflare saw', async () => {
    cfIp = '198.51.100.7'
    for (let attempt = 0; attempt < 3; attempt++) {
      ip = `192.0.2.${attempt}` // a forged X-Forwarded-For changes nothing
      await send({ answers: { falto: `intento ${attempt}` }, pow: solved() })
    }
    readBody.mockClear()
    await expect(send({ answers: { falto: 'cuarto' }, pow: solved() })).rejects.toMatchObject({
      statusCode: 429,
    })
    expect(readBody).not.toHaveBeenCalled()
  })

  it('reads only a few bodies at once', async () => {
    let open!: () => void
    bodyGate = new Promise(resolve => (open = resolve))
    body = { answers: { falto: 'x' }, pow: solved() }
    const pending = Array.from({ length: 6 }, (_, index) => {
      ip = `198.18.0.${index}`
      return handler({}).catch(error => error)
    })
    ip = '198.18.1.1'
    await expect(handler({})).rejects.toMatchObject({ statusCode: 503 })
    open()
    await Promise.all(pending)
    bodyGate = null
    ip = '198.18.1.2'
    await expect(send({ answers: { falto: 'después' }, pow: solved() })).resolves.toEqual({
      ok: true,
    })
  })

  it('over the daily budget keeps the review without its screenshots, and says so', async () => {
    storedToday = 50_000_000
    await expect(
      send({ answers: { falto: 'x' }, shots: [pngUrl], pow: solved() })
    ).resolves.toEqual({ ok: true, shotsDropped: true })
    expect(shotRows).toHaveLength(0)
    expect(reviews[0]).toMatchObject({ shotIds: [], shotsDropped: 1 })
    expect(sendMail.mock.calls[0]![0].attachments).toEqual([])
  })

  it('leaves no screenshot behind when the review cannot be stored', async () => {
    failCreate = true
    await expect(send({ answers: { falto: 'x' }, shots: [pngUrl], pow: solved() })).rejects.toThrow(
      'mongo down'
    )
    expect(shotRows).toHaveLength(0)
  })
})
