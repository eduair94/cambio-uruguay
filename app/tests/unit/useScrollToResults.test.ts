// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import { useScrollToResults } from '~/composables/useScrollToResults'
import { scrollToPageTop } from '~/utils/paginationScroll'

// Filtering a list that was scrolled far down has to bring the reader to the first result
// (composables/useScrollToResults.ts). jsdom has no layout: positions are set by hand.

const html = document.documentElement
const BLOCKED = 'v-overlay-scroll-blocked'
let headingTop = 0
let scrolled = 0

function at(el: Element, top: () => number, height = 40) {
  el.getBoundingClientRect = () =>
    ({ top: top(), bottom: top() + height, height, width: 300 }) as DOMRect
}

function mountList(options: { enabled?: () => boolean } = {}) {
  const key = ref('a')
  const app = createApp(
    defineComponent({
      setup() {
        useScrollToResults(() => key.value, 'results', options.enabled)
        return () => h('h2', { id: 'results' }, 'Results')
      },
    })
  )
  const host = document.body.appendChild(document.createElement('div'))
  app.mount(host)
  const heading = document.getElementById('results')!
  at(heading, () => headingTop)
  heading.scrollIntoView = () => {
    scrolled++
    headingTop = 84
  }
  return { key, app }
}
const settle = async () => {
  await nextTick()
  await nextTick()
  await new Promise(resolve => requestAnimationFrame(() => resolve(null)))
  await new Promise(resolve => setTimeout(resolve, 0))
}

describe('useScrollToResults', () => {
  beforeEach(() => {
    headingTop = -7800
    scrolled = 0
    window.history.replaceState(null, '', '/autos?page=3')
  })
  afterEach(() => {
    html.classList.remove(BLOCKED)
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('goes up to the results when the search changes', async () => {
    const { key, app } = mountList()
    window.history.replaceState(null, '', '/autos?yearMax=2015')
    key.value = 'b'
    await settle()
    expect(scrolled).toBe(1)
    app.unmount()
  })

  it('leaves the page alone when the start of the list is on screen', async () => {
    headingTop = 300
    const { key, app } = mountList()
    key.value = 'b'
    await settle()
    expect(scrolled).toBe(0)
    app.unmount()
  })

  it('waits for the popup to give the scroll back', async () => {
    const { key, app } = mountList()
    html.classList.add(BLOCKED)
    key.value = 'b'
    await settle()
    expect(scrolled).toBe(0)
    html.classList.remove(BLOCKED)
    await settle()
    expect(scrolled).toBe(1)
    app.unmount()
  })

  it('does not touch a search restored by Back', async () => {
    const { key, app } = mountList()
    window.history.replaceState(null, '', '/autos?brand=fiat')
    window.dispatchEvent(new PopStateEvent('popstate'))
    key.value = 'b'
    await settle()
    expect(scrolled).toBe(0)
    app.unmount()
  })

  it('still goes up when closing the filters popup was a popstate to the old address', async () => {
    const { key, app } = mountList()
    window.dispatchEvent(new PopStateEvent('popstate'))
    window.history.replaceState(null, '', '/autos?yearMax=2015')
    key.value = 'b'
    await settle()
    expect(scrolled).toBe(1)
    app.unmount()
  })

  it('does nothing when the reader is leaving the page or the list is not shown', async () => {
    const leaving = mountList()
    window.history.replaceState(null, '', '/motos')
    leaving.key.value = 'b'
    await settle()
    leaving.app.unmount()
    window.history.replaceState(null, '', '/autos')
    const map = mountList({ enabled: () => false })
    map.key.value = 'b'
    await settle()
    map.app.unmount()
    expect(scrolled).toBe(0)
  })
})

describe('scrollToPageTop under the sticky filters bar', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  function page(barInside: boolean, barTop = 64) {
    document.body.innerHTML = barInside
      ? '<section id="results"><div data-results-bar></div></section>'
      : '<div data-results-bar></div><h2 id="results"></h2>'
    const anchor = document.getElementById('results')!
    anchor.scrollIntoView = () => {}
    at(anchor, () => 84)
    at(document.querySelector('[data-results-bar]')!, () => barTop, 61)
    return vi.spyOn(window, 'scrollBy').mockImplementation(() => {})
  }

  it('leaves the heading below the bar, not behind it', () => {
    const scrollBy = page(false)
    scrollToPageTop('results')
    expect(scrollBy).toHaveBeenCalledWith({ top: -53, behavior: 'auto' })
  })

  it('leaves room for the site bar while it is hidden on a phone: it comes back on the way up', () => {
    const scrollBy = page(false, 0)
    scrollToPageTop('results')
    expect(scrollBy).toHaveBeenCalledWith({ top: -53, behavior: 'auto' })
  })

  it('discounts nothing when the anchor holds the bar', () => {
    const scrollBy = page(true)
    scrollToPageTop('results')
    expect(scrollBy).not.toHaveBeenCalled()
  })
})
