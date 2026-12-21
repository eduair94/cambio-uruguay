import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, reactive, ref, watch } from 'vue'
import { LIVE_FILTERS_DELAY_MS, useLiveFilters } from '~/composables/useLiveFilters'

// The desktop filter column applies by itself (composables/useLiveFilters.ts). What has to hold:
// a burst of changes is ONE search, nothing is searched while the drawer is the form, and what
// came from the URL is never searched again (or each search would trigger itself).

function setup(enabled = ref(true)) {
  const scope = effectScope()
  const query = ref({ brand: '', yearMin: '' })
  const draft = reactive({ ...query.value })
  const apply = vi.fn()
  scope.run(() => {
    const live = useLiveFilters(() => draft, apply, enabled)
    watch(query, next => {
      Object.assign(draft, next)
      live.synced()
    })
  })
  return { scope, query, draft, apply, enabled }
}

describe('useLiveFilters', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('applies once after the reader stops typing', async () => {
    const { draft, apply, scope } = setup()
    for (const text of ['2', '20', '201', '2015']) {
      draft.yearMin = text
      await nextTick()
      vi.advanceTimersByTime(LIVE_FILTERS_DELAY_MS - 100)
    }
    expect(apply).not.toHaveBeenCalled()
    vi.advanceTimersByTime(100)
    expect(apply).toHaveBeenCalledTimes(1)
    scope.stop()
  })

  it('does not search what the URL brought in', async () => {
    const { query, apply, scope } = setup()
    query.value = { brand: 'toyota', yearMin: '2015' }
    await nextTick()
    vi.advanceTimersByTime(LIVE_FILTERS_DELAY_MS * 2)
    expect(apply).not.toHaveBeenCalled()
    scope.stop()
  })

  it('drops a pending search when the URL catches up with it', async () => {
    const { draft, query, apply, scope } = setup()
    draft.brand = 'fiat'
    await nextTick()
    query.value = { brand: 'fiat', yearMin: '' }
    await nextTick()
    vi.advanceTimersByTime(LIVE_FILTERS_DELAY_MS * 2)
    expect(apply).not.toHaveBeenCalled()
    scope.stop()
  })

  it('does nothing while the form is the phone drawer', async () => {
    const { draft, apply, enabled, scope } = setup(ref(false))
    draft.brand = 'fiat'
    await nextTick()
    vi.advanceTimersByTime(LIVE_FILTERS_DELAY_MS * 2)
    expect(apply).not.toHaveBeenCalled()
    enabled.value = true
    scope.stop()
  })

  it('does not search a change that was undone', async () => {
    const { draft, apply, scope } = setup()
    draft.brand = 'fiat'
    await nextTick()
    draft.brand = ''
    await nextTick()
    vi.advanceTimersByTime(LIVE_FILTERS_DELAY_MS * 2)
    expect(apply).not.toHaveBeenCalled()
    scope.stop()
  })

  it('forgets its timer when the panel unmounts', async () => {
    const { draft, apply, scope } = setup()
    draft.brand = 'fiat'
    await nextTick()
    scope.stop()
    vi.advanceTimersByTime(LIVE_FILTERS_DELAY_MS * 2)
    expect(apply).not.toHaveBeenCalled()
  })
})
