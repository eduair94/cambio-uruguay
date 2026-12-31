import { afterEach, describe, expect, it, vi } from 'vitest'
import { patientFetch } from '../../server/utils/patientFetch'

afterEach(() => vi.unstubAllGlobals())

const hang = (_input: unknown, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(init.signal!.reason))
  })

describe('patientFetch', () => {
  it('gives a connection that never opens a second chance (issue 34)', async () => {
    const fetch = vi.fn(hang).mockImplementationOnce(hang)
    fetch.mockImplementationOnce(async () => new Response('iframe'))
    vi.stubGlobal('fetch', fetch)
    const response = await patientFetch(
      'https://x.firebaseapp.com/__/auth/iframe',
      {},
      { headersMs: [5, 50] }
    )
    expect(await response.text()).toBe('iframe')
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('repeats, once, an attempt cut by the ten seconds of an older socket (issue 34, 31/12/2026)', async () => {
    const refused = async () => {
      throw Object.assign(new TypeError('fetch failed'), {
        cause: { code: 'UND_ERR_CONNECT_TIMEOUT' },
      })
    }
    const fetch = vi.fn(hang)
    fetch.mockImplementationOnce(hang).mockImplementationOnce(refused)
    fetch.mockImplementationOnce(async () => new Response('iframe'))
    vi.stubGlobal('fetch', fetch)
    const response = await patientFetch('https://x/', {}, { headersMs: [5, 50] })
    expect(await response.text()).toBe('iframe')

    const down = vi.fn(refused)
    vi.stubGlobal('fetch', down)
    await expect(patientFetch('https://x/', {}, { headersMs: [5, 5] })).rejects.toThrow(
      'fetch failed'
    )
    expect(down).toHaveBeenCalledTimes(3)
  })

  it('returns an HTTP error as an answer and throws the last failure', async () => {
    const fetch = vi.fn(async () => new Response('', { status: 404 }))
    vi.stubGlobal('fetch', fetch)
    expect((await patientFetch('https://x/')).status).toBe(404)
    expect(fetch).toHaveBeenCalledTimes(1)
    vi.stubGlobal('fetch', vi.fn(hang))
    await expect(patientFetch('https://x/', {}, { headersMs: [5, 5] })).rejects.toMatchObject({
      name: 'TimeoutError',
    })
  })

  it('stops the clock once the headers arrive: a slow body is not cut', async () => {
    let signal: AbortSignal | null | undefined
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: unknown, init?: RequestInit) => {
        signal = init?.signal
        return new Response('ok')
      })
    )
    await patientFetch('https://x/', {}, { headersMs: [10] })
    await new Promise(resolve => setTimeout(resolve, 30))
    expect(signal?.aborted).toBe(false)
  })
})
