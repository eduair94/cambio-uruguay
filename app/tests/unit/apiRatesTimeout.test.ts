import { afterEach, describe, expect, it, vi } from 'vitest'
import { createFetch } from 'ofetch'
import { useApiService } from '../../composables/useApiService'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('rate requests during an API outage', () => {
  it('aborts both stalled dependencies and returns errors without retrying', async () => {
    vi.useFakeTimers()
    const fetch = vi.fn(
      (_url, options) =>
        new Promise<Response>((_resolve, reject) => {
          options.signal.addEventListener('abort', () => reject(options.signal.reason), {
            once: true,
          })
        })
    )
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { apiBase: 'https://rates.invalid' } }))
    vi.stubGlobal('$fetch', createFetch({ fetch }))

    const result = useApiService().getExchangeDataWithLocal('')
    await vi.advanceTimersByTimeAsync(2500)
    expect(await result).toEqual({
      exchangeData: { error: 'Ha ocurrido un error' },
      localData: { error: 'Ha ocurrido un error' },
    })
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('reports a failed house directory even when the rates arrived', async () => {
    const fetch: typeof globalThis.fetch = async input =>
      new Request(input).url.includes('/localData')
        ? Response.json({ error: 'Directory unavailable' }, { status: 503 })
        : Response.json([{ origin: 'brou', buy: 40, sell: 42 }])
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { apiBase: 'https://rates.invalid' } }))
    vi.stubGlobal('$fetch', createFetch({ fetch }))

    const result = await useApiService().getProcessedExchangeData('')
    expect(result.error).toBe('Directory unavailable')
    expect(result.exchangeData).toEqual([])
  })

  it.each(['/', '/localData'])('keeps a gateway error at %s out of the quote data', async path => {
    const fetch: typeof globalThis.fetch = async input => {
      const endpoint = new URL(new Request(input).url).pathname
      if (endpoint === path) return new Response('Bad gateway', { status: 502 })
      return Response.json(
        endpoint === '/localData'
          ? { brou: { name: 'BROU' } }
          : [{ origin: 'brou', buy: 40, sell: 42 }]
      )
    }
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { apiBase: 'https://rates.invalid' } }))
    vi.stubGlobal('$fetch', createFetch({ fetch }))

    const result = await useApiService().getProcessedExchangeData('')
    expect(result.error).toBe('Ha ocurrido un error')
    expect(result.exchangeData).toEqual([])
  })

  it('preserves successful responses', async () => {
    const rates = [{ buy: 40, sell: 42 }]
    const houses = { example: { name: 'Example' } }
    const fetch = vi.fn(async (url: string) =>
      Response.json(url.includes('/localData') ? houses : rates)
    )
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { apiBase: 'https://rates.invalid' } }))
    vi.stubGlobal('$fetch', createFetch({ fetch }))

    expect(await useApiService().getExchangeDataWithLocal('')).toEqual({
      exchangeData: rates,
      localData: houses,
    })
  })
})

it.each([null, {}, [], 'Bad gateway'].map(body => ({ body })))(
  'rejects an unusable directory with HTTP 200 (%j)',
  async ({ body }) => {
    const fetch: typeof globalThis.fetch = async input =>
      new Request(input).url.includes('/localData')
        ? Response.json(body)
        : Response.json([{ origin: 'brou', buy: 40, sell: 42 }])
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { apiBase: 'https://rates.invalid' } }))
    vi.stubGlobal('$fetch', createFetch({ fetch }))

    const result = await useApiService().getProcessedExchangeData('')
    expect(result.error).toBe('Ha ocurrido un error')
    expect(result.exchangeData).toEqual([])
  }
)
