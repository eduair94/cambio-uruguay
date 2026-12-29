// Las tres rutas de las piezas por modelo: qué contestan, y qué cuando la base no contesta.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PC_FIXTURE_DAY, PC_FIXTURE_OFFERS } from '../fixtures/pcParts'
import { installNitroGlobals } from './helpers/nitro'

const pcData = vi.fn()
vi.mock('../../server/utils/pcData', () => ({ pcData, PC_CACHE_CONTROL: 'public, max-age=300' }))
vi.mock('../../server/utils/facebookCovers', () => ({
  withFacebookCovers: (rows: unknown[]) => Promise.resolve(rows),
}))
type Input = { params?: Record<string, string>; query?: Record<string, string> }
const nitro = installNitroGlobals()
nitro.getRouterParam.mockImplementation((event: Input, name: string) => event.params?.[name])
nitro.getQuery.mockImplementation((event: Input) => event.query ?? {})
const headers: Record<string, string> = {}
vi.stubGlobal('setResponseHeader', (_event: unknown, name: string, value: string) => {
  headers[name] = value
})
const pieceRoute = (await import('../../server/api/computadoras/piezas/[pieza]/index.get')).default
const modelRoute = (await import('../../server/api/computadoras/piezas/[pieza]/[modelo].get'))
  .default
const betterRoute = (await import('../../server/api/computadoras/mejor.get')).default
const offersRoute = (await import('../../server/api/computadoras/ofertas.get')).default

const call = async (route: unknown, input: Input): Promise<any> =>
  (route as (event: Input) => Promise<unknown>)(input)
const failsWith = (route: unknown, input: Input, statusCode: number) =>
  expect(call(route, input)).rejects.toMatchObject({ statusCode })

beforeEach(() => {
  pcData.mockReset()
  pcData.mockResolvedValue({ offers: PC_FIXTURE_OFFERS, generatedAt: PC_FIXTURE_DAY })
})

describe('GET /api/computadoras/piezas/<pieza>', () => {
  it('cuenta todos los avisos de la pieza, y no dice de qué aviso es la foto', async () => {
    const view = await call(pieceRoute, { params: { pieza: 'placas-de-video' } })
    const gpus = PC_FIXTURE_OFFERS.filter(offer => offer.role === 'gpu')
    expect(view.total).toBe(gpus.length)
    expect(view.models.reduce((sum: number, row: { total: number }) => sum + row.total, 0)).toBe(
      gpus.length
    )
    expect(view.models.every((row: { total: number }) => row.photoUrl === null)).toBe(true)
    expect(view.usdUyu).toBe(42)
    expect(view.example.key).toMatch(/^gpu:/)
    expect(JSON.stringify(view)).not.toContain('99887766')
  })
  it('una pieza que no existe es 404; la base caída, 503; sin ofertas todavía, «preparando»', async () => {
    await failsWith(pieceRoute, { params: { pieza: 'gabinetes' } }, 404)
    pcData.mockRejectedValue(new Error('mongo'))
    await failsWith(pieceRoute, { params: { pieza: 'discos' } }, 503)
    pcData.mockResolvedValue({ offers: [], generatedAt: '' })
    const view = await call(pieceRoute, { params: { pieza: 'discos' } })
    expect(view).toMatchObject({ status: 'preparing', models: [], example: null })
  })
})

describe('GET /api/computadoras/piezas/<pieza>/<modelo>', () => {
  it('el modelo, sus avisos y sin quién vende', async () => {
    const view = await call(modelRoute, {
      params: { pieza: 'placas-de-video', modelo: 'rtx-3060' },
    })
    expect(view.model.key).toBe('gpu:rtx-3060')
    expect(view.offers.length).toBe(view.model.total)
    expect(view.indexable).toBe(false)
    expect(JSON.stringify(view)).not.toContain('99887766')
  })
  it('404 si no hay avisos o es de otra pieza; 503 si la base no contesta', async () => {
    await failsWith(modelRoute, { params: { pieza: 'discos', modelo: 'rtx-3060' } }, 404)
    await failsWith(modelRoute, { params: { pieza: 'placas-de-video', modelo: '__proto__' } }, 404)
    await failsWith(modelRoute, { params: { pieza: 'no', modelo: 'rtx-3060' } }, 404)
    pcData.mockRejectedValue(new Error('mongo'))
    await failsWith(modelRoute, { params: { pieza: 'discos', modelo: 'nvme-1tb' } }, 503)
    pcData.mockResolvedValue({ offers: [], generatedAt: '' })
    await failsWith(modelRoute, { params: { pieza: 'discos', modelo: 'nvme-1tb' } }, 503)
  })
})

describe('GET /api/computadoras/mejor', () => {
  it('contesta por el modelo, el estado y el precio pedidos', async () => {
    const view = await call(betterRoute, {
      query: { modelo: 'gpu:rtx-3060', estado: 'usado', precio: '500' },
    })
    expect(view.status).toBe('ok')
    expect(view.answer.base).toMatchObject({ condition: 'used', priceUsd: 500 })
  })
  it('lo que no se entiende es 400', async () => {
    for (const query of [
      {},
      { modelo: 'case:mid' },
      { modelo: 'gpu:$ne' },
      { modelo: 'gpu:rtx-3060', precio: '0' },
      { modelo: 'gpu:rtx-3060', precio: '-5' },
      { modelo: 'gpu:rtx-3060', precio: 'abc' },
      { modelo: 'gpu:rtx-3060', precio: 'Infinity' },
      { modelo: 'gpu:rtx-3060', precio: '50001' },
    ])
      await failsWith(betterRoute, { query: query as Record<string, string> }, 400)
  })
  it('un modelo sin avisos no es un error, y la base caída no se guarda en caché', async () => {
    const none = await call(betterRoute, { query: { modelo: 'gpu:rtx-9999' } })
    expect(none).toEqual({ status: 'ok', answer: null })
    pcData.mockRejectedValue(new Error('mongo'))
    const down = await call(betterRoute, { query: { modelo: 'gpu:rtx-3060' } })
    expect(down).toEqual({ status: 'unavailable', answer: null })
    expect(headers['cache-control']).toBe('no-store')
  })
})

describe('GET /api/computadoras/ofertas', () => {
  it('cada aviso del directorio lleva su «mejor»; los del armador no', async () => {
    const list = await call(offersRoute, { query: { pieza: 'gpu' } })
    expect(list.items.every((item: object) => 'better' in item)).toBe(true)
    const swap = await call(offersRoute, {
      query: { pieza: 'gpu', para: 'zonic-cpu-5600' },
    })
    expect(swap.items.some((item: object) => 'better' in item)).toBe(false)
  })
  it('lleva la foto de producto de esa pieza, aparte de la del aviso', async () => {
    const [first] = PC_FIXTURE_OFFERS.filter(offer => offer.role === 'gpu')
    const photos = { [first!.slug]: 'https://ml/p.jpg' }
    pcData.mockResolvedValue({
      offers: PC_FIXTURE_OFFERS.slice(),
      generatedAt: PC_FIXTURE_DAY,
      photos,
    })
    const list = await call(offersRoute, { query: { pieza: 'gpu' } })
    for (const item of list.items as { slug: string; image: string | null; stock?: string }[])
      expect(item.stock).toBe(photos[item.slug])
    expect(list.items.some((item: { stock?: string }) => item.stock)).toBe(true)
  })
})
