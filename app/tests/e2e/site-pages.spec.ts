import { expect, test, type Page } from '@playwright/test'

// The pages of each topic (/paginas/<tema>) and their index (/paginas), where «Ver las N páginas»
// of the «Más» menu lands since 2026-12-09: cards ordered by visits, with search, attention level
// and sort in the URL. Without the analytics document (CI has no database) the pages sort A–Z and
// say so; the cards, the search and the empty state must work the same.
//
// With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) it also saves screenshots.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'

test.use({
  locale: 'es-UY',
  extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' },
  serviceWorkers: 'block',
})

test.beforeEach(async ({ context }) => {
  // Read-only: no reports, subscriptions, analytics or auth.
  await context.route('**/*', route =>
    ['GET', 'HEAD', 'OPTIONS'].includes(route.request().method())
      ? route.continue()
      : route.abort('blockedbyclient')
  )
})

async function visit(page: Page, path: string, theme: 'light' | 'dark' = 'light') {
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.goto(path)
  // The search answers once Vue is up: text typed into the server-rendered field before
  // hydration reaches no handler (that was the first-attempt failure of 2026-12-09).
  await expect
    .poll(() =>
      page.evaluate(() => {
        const root = document.getElementById('__nuxt') as HTMLElement & {
          __vue_app__?: { config: { globalProperties: { $nuxt?: { isHydrating: boolean } } } }
        }
        return root?.__vue_app__?.config.globalProperties.$nuxt?.isHydrating === false
      })
    )
    .toBe(true)
}

async function shot(page: Page, name: string, fullPage = false) {
  if (!SHOTS) return
  await page.waitForTimeout(400)
  await page.screenshot({ path: `test-results/site-pages/${name}.png`, fullPage })
}

const cards = (page: Page) =>
  page.locator('[data-testid="site-pages-podium-card"], [data-testid="site-pages-card"]')

async function noSideScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  )
  expect(overflow).toBeLessThanOrEqual(1)
}

test.describe('/paginas/<tema>', () => {
  test('lists the pages of the topic as cards', async ({ page }) => {
    await visit(page, '/paginas/vivienda')
    await expect(page.locator('h1')).toHaveText('Vivienda')
    await expect(cards(page).first()).toBeVisible()
    expect(await cards(page).count()).toBeGreaterThan(5)
    await expect(
      page.locator('[data-testid="site-pages"] a[href="/alquileres-uruguay"]')
    ).toBeVisible()
    await shot(page, 'tema-desktop-light', true)
  })

  test('the search filters the cards, lives in the URL and says when nothing matches', async ({
    page,
  }) => {
    await visit(page, '/paginas/vivienda')
    const total = await cards(page).count()
    const search = page.getByTestId('site-pages-search').locator('input')
    await search.fill('alquiler')
    await expect(page).toHaveURL(/[?&]q=alquiler/)
    await expect.poll(() => cards(page).count()).toBeLessThan(total)
    expect(await cards(page).count()).toBeGreaterThan(0)

    await search.fill('zzqqxx')
    await expect(page.getByText('Ninguna página con «zzqqxx»')).toBeVisible()
    await shot(page, 'tema-vacio')
  })

  test('an unknown topic is a 404', async ({ page }) => {
    const response = await page.goto('/paginas/no-existe')
    expect(response?.status()).toBe(404)
  })

  test('dark theme', async ({ page }) => {
    await visit(page, '/paginas/vivienda', 'dark')
    await expect(cards(page).first()).toBeVisible()
    await shot(page, 'tema-desktop-dark', true)
  })

  test('on a phone: one column, a topic select, no side scroll', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await visit(page, '/paginas/autos-y-transporte')
    await expect(cards(page).first()).toBeVisible()
    await noSideScroll(page)
    await shot(page, 'tema-phone-light', true)
  })
})

test.describe('/paginas', () => {
  test('a tile per topic and every page below', async ({ page }) => {
    await visit(page, '/paginas')
    await expect(page.locator('h1')).toContainText('Todas las páginas')
    await expect(page.getByTestId('site-pages-topic-tile')).toHaveCount(17)
    expect(await cards(page).count()).toBeGreaterThan(200)
    await shot(page, 'indice-desktop-light')
  })

  test('a tile opens its topic', async ({ page }) => {
    await visit(page, '/paginas')
    await page.locator('[data-testid="site-pages-topic-tile"][href="/paginas/vivienda"]').click()
    await expect(page).toHaveURL(/\/paginas\/vivienda$/)
    await expect(page.locator('h1')).toHaveText('Vivienda')
  })

  test('on a phone, dark', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await visit(page, '/paginas', 'dark')
    await expect(page.getByTestId('site-pages-topic-tile').first()).toBeVisible()
    await noSideScroll(page)
    await shot(page, 'indice-phone-dark')
  })
})
