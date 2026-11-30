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
