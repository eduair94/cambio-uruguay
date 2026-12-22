import { expect, test, type Page } from '@playwright/test'

// The home is one column with one H2 size, measured in a real browser (DESIGN.md, "The Home Is One
// Column Rule"). `tests/unit/homeSections.test.ts` watches the source; this looks at the drawn
// boxes, where a third width or a sixth title size comes from CSS the source test cannot follow.
// CI has no database: with `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) the API is
// read from production, so the full-page captures show the home people see.
test.use({ extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' }, serviceWorkers: 'block' })

const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const SITE = 'https://cambio-uruguay.com'

async function openHome(page: Page, width: number, theme: 'dark' | 'light') {
  await page.addInitScript(mode => localStorage.setItem('cu_theme', mode), theme)
  if (SHOTS) {
    await page.route('**/api/**', async (route, request) => {
      const url = new URL(request.url())
      if (request.method() !== 'GET' || url.hostname !== 'localhost') return route.continue()
      try {
        await route.fulfill({
          response: await route.fetch({ url: SITE + url.pathname + url.search }),
        })
      } catch {
        await route.abort()
      }
    })
  }
  await page.setViewportSize({ width, height: 1000 })
  const response = await page.goto('/', { waitUntil: 'domcontentloaded' })
  expect(response?.status()).toBe(200)
  await page.waitForFunction(() => {
    const root = document.querySelector('#__nuxt') as (Element & { __vue_app__?: unknown }) | null
    return Boolean(root?.__vue_app__ && document.querySelector('.home-container'))
  })
  // Sections mount as they come near the screen.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 700) {
      scrollTo(0, y)
      await new Promise(done => setTimeout(done, 120))
    }
    scrollTo(0, 0)
  })
  await page.waitForTimeout(SHOTS ? 3000 : 500)
}

/** Where the content of each block starts and ends, and the size of every title. */
function measure(page: Page) {
  return page.evaluate(() => {
    const inner = (el: Element) => {
      const box = el.getBoundingClientRect()
      const css = getComputedStyle(el)
      return [
        Math.round(box.left + parseFloat(css.paddingLeft)),
        Math.round(box.right - parseFloat(css.paddingRight)),
      ].join('-')
    }
    const size = (el: Element) => parseFloat(getComputedStyle(el).fontSize)
    const home = document.querySelector('.home-container')!
    const shown = [...home.children].filter(el => el.getBoundingClientRect().height > 0)
    return {
      column: inner(document.querySelector('.layout-tail')!),
      blocks: shown.map(el => {
        const name = String(el.className).split(' ').slice(0, 2).join('.')
        // The closing slab is the one painted box: its own edges are the column's.
        if (el.matches('.cta-section')) {
          const box = el.getBoundingClientRect()
          return `${name} ${Math.round(box.left)}-${Math.round(box.right)}`
        }
        return `${name} ${inner(el.querySelector(':scope > .v-container') ?? el)}`
      }),
      h1: size(home.querySelector('h1')!),
      h2: [...new Set([...home.querySelectorAll('h2')].map(size))].sort((a, b) => a - b),
      overflow: document.documentElement.scrollWidth - innerWidth,
    }
  })
}

test.setTimeout(120_000)

for (const { width, theme } of [
  { width: 1920, theme: 'dark' },
  { width: 1366, theme: 'light' },
  { width: 960, theme: 'dark' },
  { width: 390, theme: 'light' },
  { width: 360, theme: 'dark' },
] as const) {
  test(`one column and one title scale at ${width} px (${theme})`, async ({ page }) => {
    await openHome(page, width, theme)
    if (SHOTS) {
      await page.screenshot({ path: `test-results/home-${width}-${theme}.png`, fullPage: true })
    }
    const found = await measure(page)
    if (SHOTS) console.warn(JSON.stringify(found))
    expect(found.overflow).toBeLessThanOrEqual(0)
    expect(found.blocks.filter(block => !block.endsWith(` ${found.column}`))).toEqual([])
    // Section titles share one size; blocks inside a section use the smaller block title.
    expect(found.h2.length).toBeLessThanOrEqual(2)
    expect(found.h1).toBeGreaterThan(Math.max(...found.h2))
    // The savings card shows its four presets whole, also as half of a 960 px row.
    const clipped = await page
      .locator('.savings__presets .v-slide-group__container')
      .evaluate(el => el.scrollWidth - el.clientWidth)
    expect(clipped).toBeLessThanOrEqual(1)
    // The slab is navy in both themes; in light its title once came out dark on dark.
    await expect(page.locator('.cta-section h2')).toHaveCSS('color', 'rgb(255, 255, 255)')
  })
}
