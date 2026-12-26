import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { installNitroGlobals } from './helpers/nitro'

const lean = vi.fn()
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn(async () => {}) }))
vi.mock('../../server/models/MarketSeries', () => ({
  MarketSeriesModel: { find: () => ({ select: () => ({ maxTimeMS: () => ({ lean }) }) }) },
}))

const POCITOS = 'venta|USD|casa|any|b:montevideo:pocitos'
let handler: (event: unknown) => Promise<{ values: unknown[] }>
const headers: Record<string, string> = {}

beforeAll(async () => {
  installNitroGlobals()
  vi.stubGlobal('getQuery', (event: { query: Record<string, string> }) => event.query)
  vi.stubGlobal('setResponseHeader', (_: unknown, name: string, value: string) => {
    headers[name] = value
  })
  vi.stubGlobal('createError', (input: { statusCode: number }) =>
    Object.assign(new Error('http'), input)
  )
  handler = (await import('../../server/api/market-series/latest.get')).default as typeof handler
})
beforeEach(() => {
  lean.mockReset()
})

const read = (keys: string) => handler({ query: { keys } })

describe('GET /api/market-series/latest', () => {
  it('answers one small row per cohort with a price', async () => {
    const latest = { d: '2026-12-25', n: 63, p25: 1, med: 2, p75: 3, m2: { med: 4 }, extra: 'x' }
    lean.mockResolvedValue([
      { key: POCITOS, latest },
      { key: 'without-price', latest: { ...latest, med: null } },
      { key: 'never-measured' },
    ])
    expect(await read(POCITOS)).toEqual({
      values: [{ key: POCITOS, day: '2026-12-25', n: 63, p25: 1, med: 2, p75: 3, m2: 4 }],
    })
    expect(headers['cache-control']).toContain('s-maxage=600')
  })

  it('refuses anything that is not a short list of cohorts, without reading the base', async () => {
    for (const keys of ['', 'x', `${POCITOS},$where`, Array(31).fill(POCITOS).join(',')])
      await expect(read(keys), keys.slice(0, 60)).rejects.toMatchObject({ statusCode: 400 })
    expect(lean).not.toHaveBeenCalled()
  })

  it('answers empty and uncached when the base fails', async () => {
    lean.mockImplementation(async () => {
      throw new Error('down')
    })
    expect(await read(POCITOS)).toEqual({ values: [] })
    expect(headers['cache-control']).toBe('no-store')
  })
})
