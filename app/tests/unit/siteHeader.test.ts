// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import { useSiteHeader, useSiteHeaderAutoHide } from '~/composables/useSiteHeader'
import {
  headerAtRest,
  HIDE_AFTER,
  nextHeaderScroll,
  SHOW_AFTER,
  SITE_HEADER_HEIGHT,
  type HeaderScroll,
} from '~/utils/siteHeader'

// The site bar on a phone: gone while reading down, back on the way up (utils/siteHeader.ts,
// composables/useSiteHeader.ts), and every bar that sticks under it moves with it.

const VIEWPORT = 640
const PAGE = 12_000

/** The state after the reader goes through these positions, one per frame. */
function through(positions: number[], from: HeaderScroll = headerAtRest(), page = PAGE) {
  return positions.reduce((state, y) => nextHeaderScroll(state, { y, page, viewport: VIEWPORT }), {
    ...from,
    page: from.page || page,
  })
}
const steps = (from: number, to: number, by = 20) => {
  const out: number[] = []
  const sign = Math.sign(to - from)
  for (let y = from + sign * by; sign * (to - y) > 0; y += sign * by) out.push(y)
  return [...out, to]
}
const readingDown = () => through(steps(0, 900))

describe('nextHeaderScroll', () => {
  it('stays while the reader is at the top', () => {
    expect(through(steps(0, SITE_HEADER_HEIGHT)).hidden).toBe(false)
  })

  it('hides on the way down and comes back on the way up, from anywhere', () => {
    const down = readingDown()
    expect(down.hidden).toBe(true)
    expect(through([900 - SHOW_AFTER + 1], down).hidden).toBe(true)
    expect(through([900 - SHOW_AFTER], down).hidden).toBe(false)
  })

  it('counts a slow scroll by its distance, not by its speed', () => {
    const down = readingDown()
    expect(through(steps(900, 900 - SHOW_AFTER, 1), down).hidden).toBe(false)
    const up = through([800], down)
    expect(up.hidden).toBe(false)
    expect(through(steps(800, 800 + HIDE_AFTER - 1, 1), up).hidden).toBe(false)
    expect(through(steps(800, 800 + HIDE_AFTER, 1), up).hidden).toBe(true)
  })

  it('ignores a trembling finger', () => {
    const tremble = [895, 902, 894, 901, 896, 900]
    expect(through(tremble, readingDown()).hidden).toBe(true)
    const shown = through([800], readingDown())
    expect(through([806, 798, 805, 800, 807], shown).hidden).toBe(false)
  })

  it('ignores the iOS bounce at both ends', () => {
    const bottom = PAGE - VIEWPORT
    const end = through(steps(0, bottom, 200))
    expect(end.hidden).toBe(true)
    expect(through([bottom + 80, bottom + 40, bottom], end).hidden).toBe(true)
    expect(through([-60, -20, 0]).hidden).toBe(false)
  })

  it('keeps the bar as it was across a jump, up or down', () => {
    expect(through([5000]).hidden).toBe(false)
    expect(through([5000, 5010]).hidden).toBe(false)
    const deep = through(steps(0, 6000, 100))
    expect(through([1000], deep).hidden).toBe(true)
    expect(through([1000, 1000 - SHOW_AFTER], deep).hidden).toBe(false)
  })

  it('does not take content that appeared above for a scroll', () => {
    const shown = through([800], readingDown())
    // An ad of 300 px loads above and the browser moves the page to keep the reader in place.
    expect(through([1100 - 5], shown, PAGE + 300).hidden).toBe(false)
    // The next page of a list loads below: the reader's own scroll still counts.
    expect(through([800 + HIDE_AFTER], shown, PAGE + 5000).hidden).toBe(true)
  })
})

describe('useSiteHeaderAutoHide', () => {
  const html = document.documentElement
  const enabled = ref(true)
  const held = ref(false)
  let unmount = () => {}
  let reveal = () => {}

  async function scrollThrough(positions: number[]) {
    for (const y of positions) {
      Object.defineProperty(window, 'scrollY', { value: y, configurable: true })
      window.dispatchEvent(new Event('scroll'))
      await new Promise(done => requestAnimationFrame(done))
    }
  }

  beforeEach(() => {
    enabled.value = true
    held.value = false
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
    Object.defineProperty(window, 'innerHeight', { value: VIEWPORT, configurable: true })
    Object.defineProperty(html, 'scrollHeight', { value: PAGE, configurable: true })
    // One callback per macrotask is enough: jsdom's 60 Hz clock only makes the test slow.
    vi.stubGlobal('requestAnimationFrame', (run: () => void) => Number(setTimeout(run, 0)))
    vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))
    const app = createApp(
      defineComponent({
        setup() {
          const header = ref<HTMLElement | null>(null)
          const bar = useSiteHeaderAutoHide({
            header: () => header.value,
            enabled: () => enabled.value,
            held: () => held.value,
          })
          reveal = bar.reveal
          return () => h('header', { ref: header }, [h('button', 'Menu')])
        },
      })
    )
    app.mount(document.body.appendChild(document.createElement('div')))
    unmount = () => app.unmount()
  })
  afterEach(() => {
    unmount()
    document.body.innerHTML = ''
    html.className = ''
    vi.unstubAllGlobals()
  })

  it('tells the rest of the page where the content starts', async () => {
    const { hidden, offset } = useSiteHeader()
    expect(offset.value).toBe(SITE_HEADER_HEIGHT)
    await scrollThrough(steps(0, 300, 50))
    expect(hidden.value).toBe(true)
    expect(offset.value).toBe(0)
    await scrollThrough([250])
    expect(hidden.value).toBe(false)
  })

  it('never hides on a wide screen, and returns when the screen becomes one', async () => {
    const { hidden } = useSiteHeader()
    await scrollThrough(steps(0, 300, 50))
    enabled.value = false
    await nextTick()
    expect(hidden.value).toBe(false)
    await scrollThrough(steps(300, 900, 50))
    expect(hidden.value).toBe(false)
  })

  it('stays while the drawer or a menu is open', async () => {
    const { hidden } = useSiteHeader()
    held.value = true
    await scrollThrough(steps(0, 300, 50))
    expect(hidden.value).toBe(false)
    held.value = false
    const menu = document.body.appendChild(document.createElement('div'))
    menu.className = 'v-overlay v-overlay--active v-menu'
    await scrollThrough(steps(300, 600, 50))
    expect(hidden.value).toBe(false)
    menu.remove()
    await scrollThrough(steps(600, 900, 50))
    expect(hidden.value).toBe(true)
  })

  it('does not move while a popup pins the document at 0', async () => {
    const { hidden } = useSiteHeader()
    await scrollThrough(steps(0, 900, 50))
    html.classList.add('v-overlay-scroll-blocked')
    await scrollThrough([0])
    expect(hidden.value).toBe(true)
    html.classList.remove('v-overlay-scroll-blocked')
    await scrollThrough([900])
    expect(hidden.value).toBe(true)
  })

  it('comes back when asked (focus inside it, another page) and hides again after', async () => {
    const { hidden } = useSiteHeader()
    await scrollThrough(steps(0, 300, 50))
    reveal()
    expect(hidden.value).toBe(false)
    await scrollThrough([300 + HIDE_AFTER])
    expect(hidden.value).toBe(true)
  })

  it('leaves no state behind', async () => {
    await scrollThrough(steps(0, 300, 50))
    unmount()
    expect(useSiteHeader().hidden.value).toBe(false)
  })
})

describe('bars that stick under the site bar', () => {
  const APP = resolve(__dirname, '../..')
  const files = ['assets/css', 'components', 'layouts', 'pages'].flatMap(dir =>
    (readdirSync(join(APP, dir), { recursive: true }) as string[])
      .filter(file => /\.(?:vue|css)$/.test(file))
      .map(file => join(dir, file).replace(/\\/g, '/'))
  )
  /** Innermost rules of a file's CSS, comments out. */
  const rules = files.flatMap(file => {
    const source = readFileSync(join(APP, file), 'utf8')
    const css = file.endsWith('.css')
      ? source
      : [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(match => match[1]).join('\n')
    return [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(
      ([, selector, body]) => ({ rule: `${file} ${selector!.trim()}`, body: body! })
    )
  })

  it('declares the height once, equal in CSS and in code', () => {
    const tokens = readFileSync(join(APP, 'assets/css/tokens.css'), 'utf8')
    expect(tokens).toContain(`--cu-header-height: ${SITE_HEADER_HEIGHT}px;`)
  })

  it('reads the offset from the token: a literal 64px leaves a gap when the bar hides', () => {
    const literal = rules.filter(({ body }) => /(?:^|[;\s])top:\s*64px/.test(body))
    expect(literal.map(({ rule }) => rule)).toEqual([])
    // The server renders Vuetify's own variable as 0, so a bar under it starts covered.
    const vuetify = rules.filter(({ body }) => body.includes('--v-layout-top'))
    expect(vuetify.map(({ rule }) => rule)).toEqual([])
  })

  it('moves with the site bar instead of snapping', () => {
    const under = rules.filter(({ body }) =>
      /(?:^|[;\s])top:[^;]*--(?:cu-header-offset|zone-pin|app-bar)\b/.test(body)
    )
    expect(under.length).toBeGreaterThan(10)
    // A rule may leave the motion to the one it refines (a table that only sticks on a desktop, the
    // zones toolbar inside its page), so it is asked of the file.
    const REFINES = ['pages/barrios-alquileres-uruguay.vue']
    const still = under
      .map(({ rule }) => rule.split(' ')[0]!)
      .filter(file => !REFINES.includes(file))
      .filter(
        file => !rules.some(r => r.rule.startsWith(file) && r.body.includes('--cu-header-motion'))
      )
    expect(still).toEqual([])
  })
})
