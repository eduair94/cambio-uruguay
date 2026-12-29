import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  take: vi.fn(),
  release: vi.fn(),
  reconcile: vi.fn(),
  founder: vi.fn(),
  charge: vi.fn(),
  apply: vi.fn(),
  user: vi.fn(),
  findById: vi.fn(),
  guest: vi.fn(),
  body: null as unknown,
  site: 'same-origin' as string | undefined,
}))
vi.mock('../../server/utils/adFreeCard', async original => ({
  ...(await original<typeof import('../../server/utils/adFreeCard')>()),
  takeCardAttempt: mocks.take,
  releaseCardAttempt: mocks.release,
}))
vi.mock('../../server/utils/mercadoPago', async original => ({
  ...(await original<typeof import('../../server/utils/mercadoPago')>()),
  createMpCardPayment: mocks.charge,
  mpConfigured: () => true,
}))
vi.mock('../../server/models/AdFreeOrder', () => ({
  AdFreeOrderModel: { findById: mocks.findById },
}))
vi.mock('../../server/utils/adFreeReconcile', () => ({ chargedStatus: mocks.reconcile }))
vi.mock('../../server/utils/adFreeFounders', () => ({ founderStatus: mocks.founder }))
vi.mock('../../server/utils/adFreeStore', () => ({ applyProviderPayment: mocks.apply }))
vi.mock('../../server/utils/adFreeGuest', () => ({ guestOrderOr404: mocks.guest }))
vi.mock('../../server/utils/auth', () => ({ optionalUser: mocks.user }))
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
vi.mock('../../server/utils/boundedJsonBody', () => ({ readBoundedJsonBody: () => mocks.body }))
vi.mock('../../server/utils/ipRateLimit', () => ({
  createIpRateLimit: () => () => true,
  visitorIp: () => '192.0.2.1',
}))

vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('setResponseHeader', vi.fn())
vi.stubGlobal('getRequestHeader', () => mocks.site)
vi.stubGlobal('useRuntimeConfig', () => ({ public: { siteUrl: 'https://x.uy' } }))
vi.stubGlobal('createError', (e: object) => Object.assign(new Error('http'), e))

const route = (await import('../../server/api/me/ad-free/card.post')).default as unknown as (
  event: unknown
) => Promise<{ status: string; message?: string }>

const orderId = 'a'.repeat(24)
const order = {
  _id: orderId,
  uid: null as string | null,
  provider: 'mercadopago',
  method: 'card',
  period: 'once',
  amount: 199,
  currency: 'UYU',
  founder: true,
  plan: null,
  oneTimeChoice: 'lector',
}
const card = {
  token: 'b'.repeat(32),
  payment_method_id: 'visa',
  payer: { email: 'persona@example.org' },
}
const paid = (status: string, status_detail = '') => ({
  id: 77,
  status,
  status_detail,
  external_reference: orderId,
  transaction_amount: 199,
  currency_id: 'UYU',
})

beforeEach(() => {
  vi.clearAllMocks()
  mocks.site = 'same-origin'
  mocks.body = { orderId, token: 'c'.repeat(48), card }
  mocks.guest.mockResolvedValue(order)
  mocks.take.mockResolvedValue({ ok: true, attempt: 1 })
  mocks.founder.mockResolvedValue({ open: true })
  mocks.apply.mockResolvedValue({ matched: true })
  mocks.charge.mockResolvedValue(paid('approved', 'accredited'))
})

describe('POST /api/me/ad-free/card', () => {
  it('cobra y pasa la respuesta por el mismo libro que los demás pagos', async () => {
    expect(await route({})).toMatchObject({ status: 'approved' })
    expect(mocks.charge).toHaveBeenCalledTimes(1)
    expect(mocks.apply.mock.calls[0]![0]).toMatchObject({ orderId, status: 'approved' })
    expect(mocks.release).toHaveBeenCalledWith(orderId, 1)
    expect(mocks.reconcile).not.toHaveBeenCalled()
  })

  it('un segundo intento pregunta antes: lo ya pagado no se cobra otra vez', async () => {
    mocks.take.mockResolvedValue({ ok: true, attempt: 2 })
    mocks.reconcile.mockResolvedValue('approved')
    expect(await route({})).toMatchObject({ status: 'approved' })
    expect(mocks.charge).not.toHaveBeenCalled()
  })

  it('si no puede preguntar, no cobra', async () => {
    mocks.take.mockResolvedValue({ ok: true, attempt: 2 })
    mocks.reconcile.mockRejectedValue(new Error('timeout'))
    await expect(route({})).rejects.toMatchObject({ statusCode: 502 })
    expect(mocks.charge).not.toHaveBeenCalled()
  })

  it('sin respuesta del proveedor contesta «no se sabe» y deja la orden tomada', async () => {
    mocks.charge.mockRejectedValue(new Error('timeout'))
    expect(await route({})).toMatchObject({ status: 'unknown' })
    expect(mocks.release).not.toHaveBeenCalled()
  })

  it('un rechazo trae el motivo y suelta la orden', async () => {
    mocks.charge.mockResolvedValue(paid('rejected', 'cc_rejected_insufficient_amount'))
    const res = await route({})
    expect(res.status).toBe('rejected')
    expect(res.message).toContain('saldo')
    expect(mocks.release).toHaveBeenCalledWith(orderId, 1)
  })

  it('una credencial vencida no culpa a la tarjeta', async () => {
    mocks.charge.mockRejectedValue({ statusCode: 401 })
    await expect(route({})).rejects.toMatchObject({ statusCode: 502 })
  })

  it('la oferta cerrada no cobra', async () => {
    mocks.founder.mockResolvedValue({ open: false })
    await expect(route({})).rejects.toMatchObject({ statusCode: 409 })
    expect(mocks.charge).not.toHaveBeenCalled()
    expect(mocks.release).toHaveBeenCalledWith(orderId, 1)
  })

  it('si no puede leer la oferta no cobra y suelta la orden', async () => {
    mocks.founder.mockRejectedValue(new Error('db'))
    await expect(route({})).rejects.toMatchObject({ statusCode: 502 })
    expect(mocks.charge).not.toHaveBeenCalled()
    expect(mocks.release).toHaveBeenCalledWith(orderId, 1)
  })

  it('otro cobro en curso no se pisa', async () => {
    mocks.take.mockResolvedValue({ ok: false, reason: 'busy' })
    expect(await route({})).toMatchObject({ status: 'unknown' })
    expect(mocks.charge).not.toHaveBeenCalled()
  })

  it('la orden tiene que ser de la cuenta, y hecha para el formulario', async () => {
    mocks.body = { orderId, card }
    mocks.user.mockResolvedValue({ uid: 'yo', anonymous: false })
    mocks.findById.mockReturnValue({ lean: async () => ({ ...order, uid: 'otra' }) })
    await expect(route({})).rejects.toMatchObject({ statusCode: 404 })
    mocks.findById.mockReturnValue({
      lean: async () => ({ ...order, uid: 'yo', method: 'hosted' }),
    })
    await expect(route({})).rejects.toMatchObject({ statusCode: 404 })
    mocks.user.mockResolvedValue(null)
    await expect(route({})).rejects.toMatchObject({ statusCode: 404 })
    expect(mocks.take).not.toHaveBeenCalled()
  })

  it('otro sitio no puede mandar el pedido', async () => {
    mocks.site = 'cross-site'
    await expect(route({})).rejects.toMatchObject({ statusCode: 403 })
  })
})
