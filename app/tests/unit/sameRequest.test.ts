import { describe, expect, it, vi } from 'vitest'
import { sameRequest } from '~/utils/sameRequest'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('sameRequest', () => {
  it('dos pedidos iguales seguidos comparten uno', async () => {
    const pending = deferred<string>()
    const fetcher = vi.fn(() => pending.promise)
    const get = sameRequest(fetcher)
    const first = get('itau_credit')
    const second = get('itau_credit')
    expect(fetcher).toHaveBeenCalledTimes(1)
    pending.resolve('ok')
    await expect(first).resolves.toBe('ok')
    await expect(second).resolves.toBe('ok')
  })

  it('otro argumento abre otro pedido', () => {
    const fetcher = vi.fn(() => new Promise<string>(() => {}))
    const get = sameRequest(fetcher)
    get('itau_credit')
    get('brou_credit')
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('lo que ya contestó no se guarda', async () => {
    const fetcher = vi.fn(async (key: string) => key)
    const get = sameRequest(fetcher)
    await get('itau_credit')
    await get('itau_credit')
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('un pedido que falló no queda pegado', async () => {
    const fetcher = vi
      .fn<(key: string) => Promise<string>>()
      .mockRejectedValueOnce(new Error('caído'))
      .mockResolvedValueOnce('ok')
    const get = sameRequest(fetcher)
    await expect(get('itau_credit')).rejects.toThrow('caído')
    await expect(get('itau_credit')).resolves.toBe('ok')
  })

  it('volver a las tarjetas de antes mientras contesta otro no reusa el viejo', async () => {
    const a = deferred<string>()
    const b = deferred<string>()
    const fetcher = vi.fn().mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise)
    const get = sameRequest<string>(fetcher)
    get('a')
    get('b')
    a.resolve('a')
    await a.promise
    // `b` sigue en curso: pedir `b` de nuevo lo comparte.
    expect(get('b')).toBe(get('b'))
    expect(fetcher).toHaveBeenCalledTimes(2)
  })
})
