import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STAY_MS, watchStay } from '../../utils/visitStay'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('watchStay', () => {
  it('tells once, at fifteen seconds', () => {
    const told = vi.fn()
    const watch = watchStay(true, told)
    vi.advanceTimersByTime(STAY_MS - 1)
    expect(told).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    watch.setVisible(false)
    watch.setVisible(true)
    vi.advanceTimersByTime(STAY_MS * 3)
    expect(told).toHaveBeenCalledTimes(1)
  })

  it('does not count time in the background', () => {
    const told = vi.fn()
    const watch = watchStay(false, told)
    vi.advanceTimersByTime(STAY_MS * 2)
    watch.setVisible(true)
    vi.advanceTimersByTime(6_000)
    watch.setVisible(false)
    vi.advanceTimersByTime(STAY_MS * 2)
    watch.setVisible(true)
    vi.advanceTimersByTime(8_999)
    expect(told).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(told).toHaveBeenCalledTimes(1)
  })

  it('stops for good', () => {
    const told = vi.fn()
    const watch = watchStay(true, told)
    watch.stop()
    watch.setVisible(true)
    vi.advanceTimersByTime(STAY_MS * 2)
    expect(told).not.toHaveBeenCalled()
  })
})

const PRIVATE = { path: '/cuenta', matched: [{ path: '/cuenta' }] }
const MEASURED = { path: '/mapa', matched: [{ path: '/mapa' }] }

describe('track-stay plugin', () => {
  it('waits for a measured page when the time ends on a private one, and sends once', async () => {
    const gtag = vi.fn()
    const currentRoute = { value: PRIVATE }
    const hooks: (() => void)[] = []
    const stored = new Map<string, string>()
    vi.stubGlobal('defineNuxtPlugin', (setup: unknown) => setup)
    vi.stubGlobal('useGtag', () => ({ gtag }))
    vi.stubGlobal('useRouter', () => ({
      currentRoute,
      afterEach: (hook: () => void) => {
        hooks.push(hook)
        return () => hooks.splice(hooks.indexOf(hook), 1)
      },
    }))
    vi.stubGlobal('location', { origin: 'https://cambio-uruguay.com' })
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    })
    vi.stubGlobal('document', {
      visibilityState: 'visible',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })
    const plugin = (await import('../../plugins/track-stay.client'))
      .default as unknown as () => void
    plugin()
    vi.advanceTimersByTime(STAY_MS)
    expect(gtag).not.toHaveBeenCalled()
    currentRoute.value = MEASURED
    hooks[0]!()
    expect(gtag).toHaveBeenCalledTimes(1)
    expect(gtag.mock.calls[0]!.slice(0, 2)).toEqual(['event', 'visit_stay'])
    expect(hooks).toEqual([])
    plugin()
    vi.advanceTimersByTime(STAY_MS)
    expect(gtag).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })
})
