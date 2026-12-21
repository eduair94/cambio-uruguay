// El caché por proceso de lo que un job escribe una vez por día (resúmenes y logos de las marcas):
// una lectura compartida, el valor guardado mientras dura el TTL y, si la base falla, lo último
// que tenía en vez de un error.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ttlCached } from '../../server/utils/ttlCache'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('ttlCached', () => {
  it('dos pedidos a la vez comparten una lectura, y el TTL la guarda', async () => {
    vi.useFakeTimers()
    const load = vi.fn(async () => 'a')
    const get = ttlCached('test', load, () => '', { ttlMs: 1000 })
    expect(await Promise.all([get(), get()])).toEqual(['a', 'a'])
    expect(await get()).toBe('a')
    expect(load).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1001)
    await get()
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('si la lectura falla devuelve lo último que tenía, o el vacío', async () => {
    vi.useFakeTimers()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    let fail = true
    const get = ttlCached(
      'test',
      async () => {
        if (fail) throw new Error('sin base')
        return 'b'
      },
      () => 'vacío',
      { ttlMs: 1000, failureTtlMs: 10 }
    )
    expect(await get()).toBe('vacío')
    fail = false
    vi.advanceTimersByTime(11)
    expect(await get()).toBe('b')
    fail = true
    vi.advanceTimersByTime(1001)
    expect(await get()).toBe('b')
  })
})
