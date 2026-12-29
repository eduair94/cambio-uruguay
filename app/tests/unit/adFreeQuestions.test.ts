import { beforeEach, describe, expect, it, vi } from 'vitest'

// The three doors that ask Mercado Pago or PayPal about an order share one ceiling per network, and
// they stop before reading the session, the database or the provider.
const mocks = vi.hoisted(() => ({ user: vi.fn(), guest: vi.fn() }))
vi.mock('../../server/utils/auth', () => ({ requireUser: mocks.user }))
vi.mock('../../server/utils/adFreeGuest', () => ({ guestOrderOr404: mocks.guest }))
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
vi.mock('../../server/utils/adFreeReconcile', () => ({ orderStatus: vi.fn() }))
vi.mock('../../server/utils/adFreeStore', () => ({}))
vi.mock('../../server/models/AdFreeOrder', () => ({ AdFreeOrderModel: {} }))
vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('setResponseHeader', vi.fn())
vi.stubGlobal('readBody', async () => ({}))
vi.stubGlobal('createError', (e: object) => Object.assign(new Error('http'), e))

const from = (ip: string) => ({ node: { req: { headers: { 'x-real-ip': ip }, socket: {} } } })

type Door = (event: unknown) => Promise<unknown>
let doors: Door[]
beforeEach(async () => {
  vi.resetModules()
  vi.clearAllMocks()
  mocks.user.mockRejectedValue(Object.assign(new Error('sin sesión'), { statusCode: 401 }))
  mocks.guest.mockRejectedValue(Object.assign(new Error('no está'), { statusCode: 404 }))
  const modules = await Promise.all([
    import('../../server/api/ad-free/guest-confirm.post'),
    import('../../server/api/me/ad-free/claim.post'),
    import('../../server/api/me/ad-free/confirm.post'),
  ])
  doors = modules.map(module => module.default as unknown as Door)
})

const ask = (door: number, ip: string) =>
  doors[door]!(from(ip)).then(
    () => 200,
    (error: { statusCode: number }) => error.statusCode
  )

describe('preguntar por un pago', () => {
  it('tiene un tope por red, sumadas las tres puertas', async () => {
    for (let i = 0; i < 60; i++) expect(await ask(i % 3, '192.0.2.1')).not.toBe(429)
    const asked = mocks.user.mock.calls.length + mocks.guest.mock.calls.length
    for (const door of [0, 1, 2]) expect(await ask(door, '192.0.2.1')).toBe(429)
    expect(mocks.user.mock.calls.length + mocks.guest.mock.calls.length).toBe(asked)
  })

  it('no alcanza a quien pregunta desde otra red', async () => {
    for (let i = 0; i < 70; i++) await ask(0, '192.0.2.1')
    expect(await ask(0, '198.51.100.7')).toBe(404)
  })
})
