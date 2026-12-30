import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useAfterPaint } from '../../composables/useAfterPaint'

let frames: Array<() => void> = []
const paint = () => {
  const queued = frames
  frames = []
  queued.forEach(run => run())
}

describe('useAfterPaint', () => {
  beforeEach(() => {
    frames = []
    vi.useFakeTimers()
    vi.stubGlobal('requestAnimationFrame', (run: () => void) => frames.push(run))
    vi.stubGlobal('cancelAnimationFrame', () => {})
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('keeps the old value until the browser has drawn the change', async () => {
    const chosen = ref('clasica')
    const applied = useAfterPaint(() => chosen.value)
    chosen.value = 'platinum'
    await nextTick()
    expect(applied.value).toBe('clasica')
    paint()
    expect(applied.value).toBe('clasica')
    vi.advanceTimersByTime(1)
    expect(applied.value).toBe('platinum')
  })

  it('several quick taps end in the last one, once', async () => {
    const chosen = ref('a')
    const applied = useAfterPaint(() => chosen.value)
    for (const next of ['b', 'c']) {
      chosen.value = next
      await nextTick()
    }
    paint()
    vi.advanceTimersByTime(1)
    expect(applied.value).toBe('c')
  })

  it('a background tab draws no frames and still applies the change', async () => {
    const chosen = ref('a')
    const applied = useAfterPaint(() => chosen.value)
    chosen.value = 'b'
    await nextTick()
    vi.advanceTimersByTime(250)
    expect(applied.value).toBe('b')
  })

  it('does nothing after the page is gone', async () => {
    const chosen = ref('a')
    const scope = effectScope()
    const applied = scope.run(() => useAfterPaint(() => chosen.value))!
    chosen.value = 'b'
    await nextTick()
    scope.stop()
    paint()
    vi.advanceTimersByTime(500)
    expect(applied.value).toBe('a')
  })
})
