// Sentry CAMBIO-URUGUAY-BACKEND-12: con el disco del servidor trabado, el conteo o las filas de
// /api/cars se pasaban de su maxTimeMS y el directorio entero salía como 503.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createLastGood } from '../../server/utils/lastGood'

const timeout = () => Object.assign(new Error('x'), { name: 'MongoServerError', code: 50 })

afterEach(() => vi.useRealTimers())

describe('createLastGood', () => {
  it('con la base trabada devuelve la última respuesta buena, marcada', async () => {
    const lastGood = createLastGood<number>()
    expect(await lastGood('a', async () => 7)).toEqual({ value: 7, stale: false })
    const load = vi.fn().mockRejectedValue(timeout())
    expect(await lastGood('a', load)).toEqual({ value: 7, stale: true })
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('sin copia intenta una vez más; si tampoco contesta, la falla sale', async () => {
    const lastGood = createLastGood<number>()
    const recovers = vi.fn().mockRejectedValueOnce(timeout()).mockResolvedValue(3)
    expect(await lastGood('a', recovers)).toEqual({ value: 3, stale: false })
    const down = vi.fn().mockRejectedValue(timeout())
    await expect(lastGood('otra', down)).rejects.toMatchObject({ code: 50 })
    expect(down).toHaveBeenCalledTimes(2)
  })

  it('un error de la consulta misma no se tapa con la copia', async () => {
    const lastGood = createLastGood<number>()
    await lastGood('a', async () => 7)
    await expect(lastGood('a', () => Promise.reject(new TypeError('bug')))).rejects.toThrow('bug')
  })

  it('una copia vieja no se sirve y el tope saca la menos pedida', async () => {
    vi.useFakeTimers()
    const lastGood = createLastGood<number>({ maxAgeMs: 1000, maxEntries: 2 })
    await lastGood('a', async () => 1)
    vi.advanceTimersByTime(1001)
    await expect(lastGood('a', () => Promise.reject(timeout()))).rejects.toMatchObject({ code: 50 })
    await lastGood('b', async () => 2)
    await lastGood('c', async () => 3)
    await lastGood('d', async () => 4)
    await expect(lastGood('b', () => Promise.reject(timeout()))).rejects.toMatchObject({ code: 50 })
    expect((await lastGood('d', () => Promise.reject(timeout()))).value).toBe(4)
  })
})

describe('/api/cars', () => {
  it('guarda la página y no deja la copia en la caché', () => {
    const route = readFileSync(join(__dirname, '../../server/api/cars/index.get.ts'), 'utf8')
    expect(route).toMatch(/lastGoodPage\(JSON\.stringify\(query\), \(\) => searchCars\(/)
    expect(route).toMatch(/page\.stale \|\| panel\.degraded\(\) \? 'no-store'/)
  })
})
