import { beforeEach, describe, expect, it, vi } from 'vitest'
import { parseCheckoutRequest } from '../../server/utils/adFreeCheckout'

const model = vi.hoisted(() => ({
  findOneAndUpdate: vi.fn(),
  findById: vi.fn(),
  updateOne: vi.fn(),
}))
vi.mock('../../server/models/AdFreeOrder', () => ({ AdFreeOrderModel: model }))
const payments = vi.hoisted(() => ({ find: vi.fn(), search: vi.fn(), apply: vi.fn() }))
vi.mock('../../server/models/AdFreeDonation', () => ({
  AdFreeDonationModel: { find: payments.find },
}))
vi.mock('../../server/utils/adFreeStore', () => ({ applyProviderPayment: payments.apply }))
vi.mock('../../server/utils/adFreeSubscriptions', () => ({ reconcileSubscriptionOrder: vi.fn() }))
vi.mock('../../server/utils/mercadoPago', async original => ({
  ...(await original<typeof import('../../server/utils/mercadoPago')>()),
  mpConfigured: () => true,
  searchMpPayments: payments.search,
}))

const {
  CARD_ATTEMPTS_PER_ORDER,
  cardRejectionText,
  isCardOrder,
  isPaidOrOnItsWay,
  parseCardPayment,
  releaseCardAttempt,
  takeCardAttempt,
} = await import('../../server/utils/adFreeCard')
const { createMpCardPayment, isMpRefusal } = await import('../../server/utils/mercadoPago')
const { chargedStatus, orderStatus } = await import('../../server/utils/adFreeReconcile')

const lean = (value: unknown) => ({ lean: async () => value })
const form = {
  token: 'a'.repeat(32),
  issuer_id: '1041',
  payment_method_id: 'visa',
  transaction_amount: 1,
  installments: 6,
  payer: { email: 'Persona@Example.org', identification: { type: 'CI', number: '12345672' } },
}

beforeEach(() => vi.clearAllMocks())

describe('parseCardPayment', () => {
  it('se queda sólo con lo que hace falta: ni el monto ni las cuotas del navegador', () => {
    expect(parseCardPayment(form)).toEqual({
      token: form.token,
      paymentMethodId: 'visa',
      issuerId: '1041',
      email: 'persona@example.org',
      identification: { type: 'CI', number: '12345672' },
    })
  })

  it('rechaza lo que el formulario no produce', () => {
    for (const bad of [
      null,
      {},
      { ...form, token: { $ne: null } },
      { ...form, token: '4509 9535 6623 3704' },
      { ...form, payment_method_id: '../x' },
      { ...form, payer: { email: 'no' } },
    ]) {
      expect(parseCardPayment(bad)).toBeNull()
    }
  })

  it('un documento raro no viaja', () => {
    const payer = { ...form.payer, identification: { type: 'CI', number: '<b>' } }
    expect(parseCardPayment({ ...form, payer })?.identification).toBeNull()
  })
})

describe('la orden de tarjeta', () => {
  const configured = { mercadopago: true, paypal: true }

  it('sólo existe para el pago único en pesos', () => {
    const card = (extra: Record<string, unknown>) =>
      parseCheckoutRequest(
        { provider: 'mercadopago', amount: 199, method: 'card', ...extra },
        configured
      )
    expect(card({})).toMatchObject({ ok: true, value: { method: 'card' } })
    expect(card({ provider: 'paypal', amount: 5 })).toMatchObject({ ok: false, status: 400 })
    expect(card({ period: 'month', amount: 49 })).toMatchObject({ ok: false, status: 400 })
  })

  it('guarda el brazo y el origen sólo si son los nuestros', () => {
    const body = { provider: 'mercadopago', amount: 199 }
    expect(
      parseCheckoutRequest({ ...body, arm: 'b', origin: 'bloqueador' }, configured)
    ).toMatchObject({ value: { arm: 'b', origin: 'bloqueador' } })
    expect(
      parseCheckoutRequest({ ...body, arm: 'c', origin: { $gt: '' } }, configured)
    ).toMatchObject({
      value: { arm: null, origin: null },
    })
  })

  it('una orden de la página alojada, mensual o de PayPal no se cobra con el formulario', () => {
    const order = { provider: 'mercadopago', period: 'once', method: 'card' } as const
    expect(isCardOrder(order)).toBe(true)
    expect(isCardOrder({ ...order, method: 'hosted' })).toBe(false)
    expect(isCardOrder({ ...order, period: 'month' })).toBe(false)
    expect(isCardOrder({ ...order, provider: 'paypal' })).toBe(false)
    expect(isCardOrder(null)).toBe(false)
  })
})

describe('takeCardAttempt', () => {
  it('toma la orden con una sola escritura condicional', async () => {
    model.findOneAndUpdate.mockReturnValue(lean({ cardAttempts: 1 }))
    const now = new Date('2027-01-15T12:00:00Z')
    expect(await takeCardAttempt('x', now)).toEqual({ ok: true, attempt: 1 })
    const [filter, update] = model.findOneAndUpdate.mock.calls[0]!
    expect(filter).toMatchObject({
      _id: 'x',
      method: 'card',
      cardAttempts: { $lt: CARD_ATTEMPTS_PER_ORDER },
      $or: [{ cardLockedUntil: null }, { cardLockedUntil: { $lte: now } }],
    })
    expect(update.$set.cardLockedUntil.getTime()).toBeGreaterThan(now.getTime())
  })

  it('distingue otro cobro en curso de los intentos agotados', async () => {
    model.findOneAndUpdate.mockReturnValue(lean(null))
    model.findById.mockReturnValueOnce(lean({ cardAttempts: 2 }))
    expect(await takeCardAttempt('x')).toEqual({ ok: false, reason: 'busy' })
    model.findById.mockReturnValueOnce(lean({ cardAttempts: CARD_ATTEMPTS_PER_ORDER }))
    expect(await takeCardAttempt('x')).toEqual({ ok: false, reason: 'exhausted' })
  })
})

describe('releaseCardAttempt', () => {
  it('un intento no suelta el candado de otro posterior', async () => {
    await releaseCardAttempt('x', 2)
    expect(model.updateOne).toHaveBeenCalledWith(
      { _id: 'x', cardAttempts: 2 },
      { $set: { cardLockedUntil: null } }
    )
  })
})

describe('qué se contesta de una orden de tarjeta', () => {
  const order = {
    _id: 'd'.repeat(24),
    uid: null,
    provider: 'mercadopago',
    providerRef: null,
    amount: 199,
    currency: 'UYU',
    plan: null,
    period: 'once',
    createdAt: new Date(),
    method: 'card',
  } as Parameters<typeof orderStatus>[0]
  /** The order's lock and tries, and the ledger before and after asking the provider. */
  const given = (locked: boolean, cardAttempts: number, before: string[], after = before) => {
    const cardLockedUntil = locked ? new Date(Date.now() + 60_000) : null
    model.findById.mockReturnValue(lean({ cardLockedUntil, cardAttempts }))
    payments.search.mockResolvedValue([])
    payments.find
      .mockReset()
      .mockReturnValueOnce(lean(before.map(status => ({ status }))))
      .mockReturnValueOnce(lean(after.map(status => ({ status }))))
  }

  it('un cobro sin respuesta es «no se sabe», aunque el intento anterior se haya rechazado', async () => {
    given(true, 2, ['rejected'])
    expect(await orderStatus(order)).toBe('unknown')
    given(false, 2, ['rejected'])
    expect(await orderStatus(order)).toBe('rejected')
  })

  it('lo que ya está en el libro vale aunque la búsqueda del proveedor no lo liste', async () => {
    given(true, 1, ['approved'])
    expect(await orderStatus(order)).toBe('approved')
    given(false, 2, ['approved'])
    expect(await chargedStatus(order)).toBe('approved')
    expect(payments.search).not.toHaveBeenCalled()
    given(true, 1, [], ['pending'])
    expect(await orderStatus(order)).toBe('pending')
  })

  it('un pedido que Mercado Pago no aceptó es un rechazo; una tarjeta que no llegó, nada', async () => {
    given(false, 1, [])
    expect(await orderStatus(order)).toBe('rejected')
    given(false, 0, [])
    expect(await orderStatus(order)).toBe('none')
  })
})

describe('createMpCardPayment', () => {
  const order = {
    _id: 'b'.repeat(24),
    amount: 199,
    currency: 'UYU',
    period: 'once',
    founder: true,
  } as const
  const pay = () =>
    createMpCardPayment(order, parseCardPayment(form)!, { siteUrl: 'https://x.uy', attempt: 2 })

  beforeEach(() => {
    vi.stubGlobal('useRuntimeConfig', () => ({ adFree: { mercadopagoAccessToken: 'test' } }))
  })

  it('cobra lo que dice la orden, en un pago', async () => {
    const send = vi.fn().mockResolvedValue({ id: 1 })
    vi.stubGlobal('$fetch', send)
    await pay()
    const { headers, body } = send.mock.calls[0]![1]
    expect(headers['X-Idempotency-Key']).toBe(`adfree-card-${order._id}-2`)
    expect(body).toMatchObject({
      transaction_amount: 199,
      installments: 1,
      external_reference: order._id,
      description: 'Aporte a Cambio Uruguay: 24 meses sin anuncios',
    })
  })

  it('sin respuesta repite el MISMO pago una vez; un rechazo no se repite', async () => {
    const lost = vi.fn().mockRejectedValueOnce(new Error('timeout')).mockResolvedValue({ id: 1 })
    vi.stubGlobal('$fetch', lost)
    await pay()
    expect(lost).toHaveBeenCalledTimes(2)
    const keys = lost.mock.calls.map(c => c[1].headers['X-Idempotency-Key'])
    expect(keys[0]).toBe(keys[1])

    // The second answer may be about a token the first one already used: it proves nothing.
    const spent = vi
      .fn()
      .mockRejectedValueOnce(new Error('timeout'))
      .mockRejectedValue({ statusCode: 400 })
    vi.stubGlobal('$fetch', spent)
    expect(isMpRefusal(await pay().catch(error => error))).toBe(false)

    const refused = vi.fn().mockRejectedValue({ statusCode: 400 })
    vi.stubGlobal('$fetch', refused)
    await expect(pay()).rejects.toEqual({ statusCode: 400 })
    expect(refused).toHaveBeenCalledTimes(1)
  })

  it('un error del servidor o un corte no es un rechazo: el cobro puede existir', () => {
    for (const statusCode of [undefined, 408, 409, 429, 500, 503]) {
      expect(isMpRefusal({ statusCode })).toBe(false)
    }
    expect(isMpRefusal({ statusCode: 400 })).toBe(true)
  })
})

describe('respuestas', () => {
  it('aprobado o en camino no se vuelve a cobrar', () => {
    expect((['approved', 'pending'] as const).every(isPaidOrOnItsWay)).toBe(true)
    expect((['rejected', 'cancelled', 'none', 'refunded'] as const).some(isPaidOrOnItsWay)).toBe(
      false
    )
  })

  it('explica el rechazo sin mostrar el código del medio de pago', () => {
    expect(cardRejectionText('cc_rejected_insufficient_amount')).toContain('saldo')
    expect(cardRejectionText('cc_rejected_blacklist')).not.toContain('cc_')
    expect(cardRejectionText(undefined)).toContain('Probá con otra')
  })
})
