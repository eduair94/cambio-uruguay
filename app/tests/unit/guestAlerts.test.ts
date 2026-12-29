import { createHash } from 'node:crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { installNitroGlobals } from './helpers/nitro'

const mocks = vi.hoisted(() => ({
  find: vi.fn(),
  create: vi.fn(),
  updateOne: vi.fn(),
  countDocuments: vi.fn(),
  sendMail: vi.fn(),
  spendPow: vi.fn(),
}))
// Whose request it is: tests/unit/visitorIp.test.ts.
vi.mock('../../server/utils/ipRateLimit', async importOriginal => ({
  ...(await importOriginal<typeof import('../../server/utils/ipRateLimit')>()),
  visitorIp: () => `203.0.113.${++ip}`,
}))
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
vi.mock('../../server/models/Alert', () => ({
  AlertModel: {
    find: mocks.find,
    create: mocks.create,
    updateOne: mocks.updateOne,
    countDocuments: mocks.countDocuments,
  },
}))
vi.mock('../../server/models/PowSpend', () => ({ spendPow: mocks.spendPow }))
vi.mock('../../server/utils/mailer', () => ({
  isMailerConfigured: () => true,
  sendMail: mocks.sendMail,
}))

const { readBody, useRuntimeConfig } = installNitroGlobals()
vi.stubGlobal('setResponseHeader', vi.fn())

const { createChallenge, powKey } = await import('../../server/utils/proofOfWork')
const guest = {
  ...(await import('../../server/utils/guestAlerts')),
  ...(await import('../../server/utils/guestAlertPage')),
}
const subscribe = (await import('../../server/api/alerts/subscribe.post')).default

const SECRET = 'secreto'
function solvedPow(issuedAgoMs = 10_000) {
  const c = createChallenge(powKey(SECRET)!, Date.now() - issuedAgoMs, 500)
  for (let number = 0; number <= 500; number++)
    if (
      createHash('sha256')
        .update(c.salt + number)
        .digest('hex') === c.challenge
    )
      return { challenge: c.challenge, salt: c.salt, signature: c.signature, number }
  throw new Error('sin solución')
}

const valid = () => ({
  email: 'Ana@Example.com',
  currency: 'USD',
  intent: 'sell',
  target: 41.5,
  locale: 'es',
  pow: solvedPow(),
})

function mineReturns(rows: unknown[]) {
  mocks.find.mockReturnValue({ select: () => ({ lean: () => Promise.resolve(rows) }) })
}

let ip = 0
beforeEach(() => {
  Object.values(mocks).forEach(m => m.mockReset())
  readBody.mockReset()
  useRuntimeConfig.mockReturnValue({
    botCheckSecret: SECRET,
    public: { siteUrl: 'https://cambio-uruguay.com' },
  })
  // Una IP distinta por test: el límite por IP es estado del módulo.
  mocks.spendPow.mockResolvedValue(true)
  mocks.countDocuments.mockResolvedValue(0)
  mineReturns([])
})

describe('reglas de la alerta sin cuenta', () => {
  it('vender = mejor compra ≥ X; comprar = mejor venta ≤ X', () => {
    expect(guest.guestAlertRule('sell')).toEqual({ kind: 'bestBuy', op: '>=' })
    expect(guest.guestAlertRule('buy')).toEqual({ kind: 'bestSell', op: '<=' })
  })

  it('el uid no puede chocar con uno de Firebase y no lleva el correo', () => {
    const uid = guest.guestUid('ana@example.com')
    expect(uid).toMatch(/^email:[a-f\d]{40}$/)
    expect(uid).not.toContain('ana')
  })

  it('valida moneda, intención y precio', () => {
    expect(guest.parseGuestAlert({ currency: 'USD', intent: 'buy', target: '40.25' })).toEqual({
      currency: 'USD',
      intent: 'buy',
      target: 40.25,
    })
    expect(guest.parseGuestAlert({ currency: 'XXX', intent: 'buy', target: 40 })).toBeNull()
    expect(guest.parseGuestAlert({ currency: 'USD', intent: 'hold', target: 40 })).toBeNull()
    expect(guest.parseGuestAlert({ currency: 'USD', intent: 'buy', target: -1 })).toBeNull()
    expect(guest.parseGuestAlert({ currency: 'USD', intent: 'buy', target: 'x' })).toBeNull()
  })

  it('la página del enlace sólo ofrece el botón cuando hay algo que confirmar', () => {
    const token = 'ab'.repeat(24)
    const ask = guest.guestConfirmHtml('es', 'confirm', token, 'x')
    expect(ask).toContain(`<form method="post" action="/api/alerts/confirm?token=${token}">`)
    expect(ask).not.toContain('<script')
    expect(guest.guestConfirmHtml('es', 'done', token, 'x')).not.toContain('<form')
    expect(guest.guestConfirmHtml('es', 'missing', token, 'x')).not.toContain('<form')
  })

  it('el correo de confirmación nombra la alerta y lleva el enlace', () => {
    const mail = guest.buildGuestAlertConfirmEmail(
      'es',
      'https://cambio-uruguay.com/api/alerts/confirm?token=abc',
      guest.guestAlertWhat({ currency: 'USD', kind: 'bestBuy', target: 41.5 }, 'es')
    )
    expect(mail.text).toContain('te paguen al menos $ 41,5 por cada USD')
    expect(mail.html).toContain('href="https://cambio-uruguay.com/api/alerts/confirm?token=abc"')
  })
})

describe('POST /api/alerts/subscribe', () => {
  it('crea una alerta pendiente, sólo por correo, y manda la confirmación', async () => {
    readBody.mockResolvedValueOnce(valid())
    await expect(subscribe({} as any)).resolves.toEqual({ ok: true })
    const doc = mocks.create.mock.calls[0]![0]
    expect(doc).toMatchObject({
      uid: guest.guestUid('ana@example.com'),
      guestEmail: 'ana@example.com',
      currency: 'USD',
      kind: 'bestBuy',
      op: '>=',
      target: 41.5,
      active: false,
      channels: { push: false, email: true, telegram: false },
    })
    expect(doc.confirmToken).toMatch(/^[a-f\d]{48}$/)
    expect(doc.pendingExpiresAt).toBeInstanceOf(Date)
    const sent = mocks.sendMail.mock.calls[0]![0]
    expect(sent.to).toBe('ana@example.com')
    expect(sent.text).toContain(`/api/alerts/confirm?token=${doc.confirmToken}`)
  })

  it('campo trampa: finge éxito y no hace nada', async () => {
    readBody.mockResolvedValueOnce({ ...valid(), website: 'https://spam.example' })
    await expect(subscribe({} as any)).resolves.toEqual({ ok: true })
    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.sendMail).not.toHaveBeenCalled()
  })

  it('sin prueba de trabajo, o con una recién emitida, no manda nada', async () => {
    readBody.mockResolvedValueOnce({ ...valid(), pow: undefined })
    await expect(subscribe({} as any)).rejects.toMatchObject({
      statusCode: 403,
      statusMessage: 'bot-check:malformed',
    })
    readBody.mockResolvedValueOnce({ ...valid(), pow: solvedPow(100) })
    await expect(subscribe({} as any)).rejects.toMatchObject({
      statusMessage: 'bot-check:too-fast',
    })
    expect(mocks.sendMail).not.toHaveBeenCalled()
  })

  it('una prueba ya usada no sirve dos veces', async () => {
    mocks.spendPow.mockResolvedValueOnce(false)
    readBody.mockResolvedValueOnce(valid())
    await expect(subscribe({} as any)).rejects.toMatchObject({
      statusMessage: 'bot-check:reused',
    })
    expect(mocks.sendMail).not.toHaveBeenCalled()
  })

  it('no vuelve a escribirle a una dirección antes de dos minutos', async () => {
    mineReturns([
      { currency: 'EUR', kind: 'bestBuy', op: '>=', target: 1, confirmSentAt: new Date() },
    ])
    readBody.mockResolvedValueOnce(valid())
    await expect(subscribe({} as any)).resolves.toEqual({ ok: true })
    expect(mocks.sendMail).not.toHaveBeenCalled()
  })

  it('tope por dirección: la sexta alerta no se crea', async () => {
    const old = new Date(Date.now() - 60 * 60_000)
    mineReturns(
      Array.from({ length: 5 }, (_, i) => ({
        currency: 'USD',
        kind: 'bestSell',
        op: '<=',
        target: 30 + i,
        confirmSentAt: old,
      }))
    )
    readBody.mockResolvedValueOnce(valid())
    await expect(subscribe({} as any)).resolves.toEqual({ ok: true })
    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.sendMail).not.toHaveBeenCalled()
  })

  it('tope diario global: con 300 confirmaciones en el día, 503', async () => {
    mocks.countDocuments.mockResolvedValueOnce(300)
    readBody.mockResolvedValueOnce(valid())
    await expect(subscribe({} as any)).rejects.toMatchObject({ statusCode: 503 })
    expect(mocks.sendMail).not.toHaveBeenCalled()
  })

  it('la misma alerta ya activa no manda otra confirmación', async () => {
    mineReturns([{ currency: 'USD', kind: 'bestBuy', op: '>=', target: 41.5, active: true }])
    readBody.mockResolvedValueOnce(valid())
    await expect(subscribe({} as any)).resolves.toEqual({ ok: true })
    expect(mocks.sendMail).not.toHaveBeenCalled()
  })

  it('el enlace sale de la URL configurada, nunca del pedido', async () => {
    readBody.mockResolvedValueOnce(valid())
    await subscribe({} as any)
    expect(mocks.sendMail.mock.calls[0]![0].text).toContain('https://cambio-uruguay.com/api/')
  })
})
