import { beforeEach, describe, expect, it, vi } from 'vitest'
import { installNitroGlobals } from './helpers/nitro'

const loadRentalInsight = vi.fn()
const loadPropertySaleInsight = vi.fn()
vi.mock('../../server/utils/propertyInsight', () => ({
  loadRentalInsight,
  loadPropertySaleInsight,
}))
const { getRouterParam } = installNitroGlobals()
vi.stubGlobal('setResponseHeader', vi.fn())
const handler = (await import('../../server/api/property-insight/[operation]/[key].get')).default
const { cachedPropertyInsight, resetPropertyInsightCache } =
  await import('../../server/utils/propertyInsightCache')

const route = (operation: string, key: string) =>
  getRouterParam.mockImplementation((_event: unknown, name: string) =>
    name === 'operation' ? operation : key
  )

describe('/api/property-insight', () => {
  beforeEach(() => {
    resetPropertyInsightCache()
    loadRentalInsight.mockReset()
    loadPropertySaleInsight.mockReset()
  })

  it('404s an unknown operation or a malformed key without touching the database', async () => {
    route('compra', 'infocasas-1')
    await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 404 })
    route('venta', 'not a key; drop')
    await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 404 })
    expect(loadRentalInsight).not.toHaveBeenCalled()
    expect(loadPropertySaleInsight).not.toHaveBeenCalled()
  })

  it('routes each operation to its own loader', async () => {
    loadPropertySaleInsight.mockResolvedValue({ unit: 'USD' })
    route('venta', 'infocasas-123')
    expect(await handler({} as never)).toEqual({ insight: { unit: 'USD' } })
    expect(loadPropertySaleInsight).toHaveBeenCalledWith('infocasas-123')
  })

  it('answers null when there is nothing to compare, and 503 when the read fails', async () => {
    loadPropertySaleInsight.mockResolvedValue(null)
    route('venta', 'infocasas-123')
    expect(await handler({} as never)).toEqual({ insight: null })
    resetPropertyInsightCache()
    loadPropertySaleInsight.mockRejectedValue(new Error('down'))
    await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 503 })
  })

  // Sentry CAMBIO-URUGUAY-BACKEND-C: the neighbours aggregation hit its maxTimeMS while the local
  // mongod stalled for a few seconds; the same read a minute later took ~200 ms.
  const mongoError = (name: string, code?: number) =>
    Object.assign(new Error('operation exceeded time limit'), { name, code })

  it('retries a read that timed out on the server once, and answers its result', async () => {
    loadRentalInsight
      .mockRejectedValueOnce(mongoError('MongoServerError', 50))
      .mockResolvedValueOnce({ unit: 'UYU' })
    route('alquiler', 'montevideo-centro-1abc')
    expect(await handler({} as never)).toEqual({ insight: { unit: 'UYU' } })
    expect(loadRentalInsight).toHaveBeenCalledTimes(2)
  })

  it('retries a dropped connection once as well', async () => {
    loadPropertySaleInsight
      .mockRejectedValueOnce(mongoError('MongoNetworkError'))
      .mockResolvedValueOnce(null)
    route('venta', 'infocasas-123')
    expect(await handler({} as never)).toEqual({ insight: null })
    expect(loadPropertySaleInsight).toHaveBeenCalledTimes(2)
  })

  it('answers 503 with the original cause when the retry also fails, and caches nothing', async () => {
    const second = mongoError('MongoServerError', 50)
    loadRentalInsight
      .mockRejectedValueOnce(mongoError('MongoServerError', 50))
      .mockRejectedValueOnce(second)
    route('alquiler', 'montevideo-centro-1abc')
    await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 503, cause: second })
    expect(loadRentalInsight).toHaveBeenCalledTimes(2)
    loadRentalInsight.mockResolvedValueOnce({ unit: 'UYU' })
    expect(await handler({} as never)).toEqual({ insight: { unit: 'UYU' } })
  })

  it('does not retry a failure that a second identical read would repeat', async () => {
    for (const error of [mongoError('MongoServerError', 2), new TypeError('bad row')]) {
      resetPropertyInsightCache()
      loadPropertySaleInsight.mockReset().mockRejectedValue(error)
      route('venta', 'infocasas-123')
      await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 503 })
      expect(loadPropertySaleInsight).toHaveBeenCalledTimes(1)
    }
  })

  it('shares one read and one retry between concurrent requests for the same advert', async () => {
    loadRentalInsight
      .mockRejectedValueOnce(mongoError('MongoServerError', 50))
      .mockResolvedValueOnce({ unit: 'UYU' })
    route('alquiler', 'montevideo-centro-1abc')
    const answers = await Promise.all([handler({} as never), handler({} as never)])
    expect(answers).toEqual([{ insight: { unit: 'UYU' } }, { insight: { unit: 'UYU' } }])
    expect(loadRentalInsight).toHaveBeenCalledTimes(2)
  })

  it('reads each advert once while the cache is fresh, even with concurrent requests', async () => {
    loadPropertySaleInsight.mockResolvedValue({ unit: 'USD' })
    route('venta', 'infocasas-777')
    await Promise.all([handler({} as never), handler({} as never)])
    await handler({} as never)
    expect(loadPropertySaleInsight).toHaveBeenCalledTimes(1)
  })

  it('evicts only the oldest comparison when the cache fills, and still expires on time', async () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(0)
    try {
      const load = vi.fn(async () => null)
      const read = (id: number) => cachedPropertyInsight(`venta:${id}`, load)
      for (let id = 1; id <= 2_001; id++) await read(id)
      await read(2)
      await read(2_000)
      expect(load).toHaveBeenCalledTimes(2_001)
      await read(1)
      expect(load).toHaveBeenCalledTimes(2_002)
      clock.mockReturnValue(10 * 60_000)
      await read(2_000)
      expect(load).toHaveBeenCalledTimes(2_003)
    } finally {
      clock.mockRestore()
    }
  })
})
