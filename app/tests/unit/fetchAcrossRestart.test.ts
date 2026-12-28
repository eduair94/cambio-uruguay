import { describe, expect, it, vi } from 'vitest'
import {
  fetchAcrossRestart,
  fetchBackend,
  isRestartGap,
} from '../../server/utils/fetchAcrossRestart'

const refused = Object.assign(new Error('fetch failed'), {
  name: 'FetchError',
  cause: Object.assign(new TypeError('fetch failed'), { code: 'ECONNREFUSED' }),
})
const timedOut = Object.assign(new Error('aborted'), {
  name: 'FetchError',
  cause: new DOMException('The operation was aborted due to timeout', 'TimeoutError'),
})
const http = (statusCode: number) => Object.assign(new Error(`HTTP ${statusCode}`), { statusCode })

describe('fetchAcrossRestart (CAMBIO-URUGUAY-BACKEND-3G/3N)', () => {
  it('waits out a backend reload: refused, 503, then the answer', async () => {
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(refused)
      .mockRejectedValueOnce(http(503))
      .mockResolvedValueOnce({ ok: true })
    await expect(fetchAcrossRestart(fetcher, { pauseMs: 1 })).resolves.toEqual({ ok: true })
    expect(fetcher).toHaveBeenCalledTimes(3)
  })

  it('gives up after the last attempt with the last failure', async () => {
    const fetcher = vi.fn().mockRejectedValue(http(502))
    await expect(fetchAcrossRestart(fetcher, { attempts: 2, pauseMs: 1 })).rejects.toMatchObject({
      statusCode: 502,
    })
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('does not repeat a timeout, a 404 or a 500', async () => {
    for (const failure of [timedOut, http(404), http(500)]) {
      const fetcher = vi.fn().mockRejectedValue(failure)
      await expect(fetchAcrossRestart(fetcher, { pauseMs: 1 })).rejects.toBe(failure)
      expect(fetcher).toHaveBeenCalledTimes(1)
    }
  })

  it('classifies failures', () => {
    expect(isRestartGap(refused)).toBe(true)
    expect(isRestartGap(http(503))).toBe(true)
    expect(isRestartGap(timedOut)).toBe(false)
    expect(isRestartGap(http(400))).toBe(false)
  })
})

describe('fetchBackend (CAMBIO-URUGUAY-BACKEND-3G/Y, 28/12/2026)', () => {
  const timeoutsMs = [4_000, 8_000] as const

  it('asks once more after a lone timeout, with the longer limit', async () => {
    const fetcher = vi.fn().mockRejectedValueOnce(timedOut).mockResolvedValueOnce({ ok: true })
    await expect(fetchBackend(fetcher, { timeoutsMs })).resolves.toEqual({ ok: true })
    expect(fetcher.mock.calls).toEqual([[4_000], [8_000]])
  })

  it('gives up when every limit ran out', async () => {
    const fetcher = vi.fn().mockRejectedValue(timedOut)
    await expect(fetchBackend(fetcher, { timeoutsMs })).rejects.toBe(timedOut)
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('takes a 404 or a 500 as the answer, and still waits out a reload', async () => {
    for (const failure of [http(404), http(500)]) {
      const fetcher = vi.fn().mockRejectedValue(failure)
      await expect(fetchBackend(fetcher, { timeoutsMs })).rejects.toBe(failure)
      expect(fetcher).toHaveBeenCalledTimes(1)
    }
    const reload = vi.fn().mockRejectedValueOnce(refused).mockResolvedValueOnce('up')
    await expect(fetchBackend(reload, { timeoutsMs, pauseMs: 1 })).resolves.toBe('up')
    expect(reload.mock.calls).toEqual([[4_000], [4_000]])
  })
})
