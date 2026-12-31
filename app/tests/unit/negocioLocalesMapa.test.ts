// CAMBIO-URUGUAY-BACKEND-4J: mientras `currency-negocios-nichos` no publicó su primera foto, el mapa
// contestaba 503 y cada pedido abría un error. La lista ya contestaba vacía.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const readPremises = vi.fn()
vi.mock('../../server/utils/negocioLocales', () => ({ readPremises }))
vi.mock('../../server/utils/negocios', () => ({
  negociosCacheControl: (found: boolean) => (found ? 'public' : 'no-store'),
}))
const headers: Record<string, string> = {}
vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('getQuery', () => ({}))
vi.stubGlobal('setResponseHeader', (_event: unknown, name: string, value: string) => {
  headers[name] = value
})
const map = (await import('../../server/api/negocio-locales/mapa.get')).default as unknown as (
  event: object
) => Promise<{ items: unknown[]; total: number }>

beforeEach(() => {
  readPremises.mockReset()
})

describe('/api/negocio-locales/mapa', () => {
  it('sin foto todavía contesta un mapa vacío que no se guarda', async () => {
    readPremises.mockResolvedValue(null)
    expect(await map({})).toEqual({ items: [], total: 0 })
    expect(headers['cache-control']).toContain('no-store')
  })

  it('una base que no contesta sigue siendo un error', async () => {
    readPremises.mockRejectedValue(new Error('mongo'))
    await expect(map({})).rejects.toThrow('mongo')
  })
})
