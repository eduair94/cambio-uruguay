import { expect, test, type Page } from '@playwright/test'

// A directory opened at one of its search pages (docs/app/PAGINAS_DE_BUSQUEDA.md): the same filters,
// with a model search, and an address that follows them. The CI has no database, so each page is
// opened from another one and the browser reads the published catalogue. With `TABLE_AUDIT_SHOTS=1`
// (the `shots` input of the e2e workflow) every page is captured.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const LIVE = process.env.E2E_CATALOGUE_ORIGIN || 'https://cambio-uruguay.com'
const AGENT =
  'cambio-uruguay-e2e/1.0 (+https://github.com/eduair94/cambio-uruguay; playwright public catalogue)'

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const PAGES = [
  { path: '/celulares-uruguay/celulares-samsung', h1: 'Celulares Samsung', card: '.phone-card' },
  {
    path: '/motos-usadas-uruguay/motos-honda',
    h1: 'Motos Honda usadas',
    card: '.cu-listing-grid a',
  },
  {
    path: '/cortadoras-de-cesped-uruguay/tractores',
    h1: 'Tractores cortacésped',
    card: '.cu-listing-grid a',
  },
] as const

async function open(page: Page, path: string, theme: 'light' | 'dark') {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route(
    url => /^\/api\/(?:phones|motos|cortacesped)$/.test(url.pathname),
    async route => {
      const { pathname, search } = new URL(route.request().url())
      const response = await route.fetch({
        url: `${LIVE}${pathname}${search}`,
        headers: { 'user-agent': AGENT },
        timeout: 45_000,
        maxRetries: 2,
      })
      await route.fulfill({ response })
    }
  )
  await page.goto('/acerca', { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await expect(async () => {
    const ready = await page.evaluate(() =>
      Boolean(
        (document.querySelector('#__nuxt') as unknown as { __vue_app__?: unknown })?.__vue_app__
      )
    )
    expect(ready).toBe(true)
  }).toPass({ timeout: 60_000 })
  await page.evaluate(
    to =>
      (
        document.querySelector('#__nuxt') as unknown as {
          __vue_app__: { config: { globalProperties: { $router: { push(to: string): unknown } } } }
        }
      ).__vue_app__.config.globalProperties.$router.push(to),
    path
  )
}

for (const { path, h1, card } of PAGES)
  for (const [width, theme] of [
    [360, 'dark'],
    [1440, 'light'],
  ] as const)
    test(`${path} is its directory with the filter set, ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 860 })
      await open(page, path, theme)
      await expect(page.getByRole('heading', { level: 1, name: h1 })).toBeVisible({
        timeout: 30_000,
      })
      await expect(page.locator(card).first()).toBeVisible({ timeout: 45_000 })
      await expect(page.getByTestId('active-filters')).toBeVisible()
      if (width < 960) await page.getByTestId('car-filters-trigger').click()
      await expect(page.locator('form.car-panel')).toBeVisible()
      if (SHOTS) await page.screenshot({ path: test.info().outputPath('filtros.png') })
      if (width < 960) await page.getByTestId('car-filters-close').click()
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        )
      ).toBeLessThanOrEqual(1)
      if (SHOTS)
        await page.screenshot({ path: test.info().outputPath('pagina.png'), fullPage: true })
    })

test('a model is found by typing it, and the page keeps its address', async ({ page }) => {
  const path = '/celulares-uruguay/celulares-samsung'
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, path, 'light')
  const cards = page.locator('.phone-card')
  await expect(cards.first()).toBeVisible({ timeout: 45_000 })
  const all = await cards.count()
  const model = page.getByTestId('filtro-modelo')
  await model.locator('input').fill('s26 ultra')
  await page.getByRole('option', { name: /S26 Ultra/ }).click()
  await expect(page).toHaveURL(new RegExp(`${path}\\?modelo=samsung-galaxy-s26-ultra$`))
  await expect.poll(() => cards.count()).toBeLessThan(all)
  for (const name of await cards.locator('.phone-card__name').allInnerTexts())
    expect(name).toContain('S26 Ultra')

  // Without its own filter it is no longer this page: the directory opens with the rest chosen.
  await page
    .getByTestId('active-filters')
    .getByRole('button', { name: 'Quitar Samsung', exact: true })
    .click()
  await expect(page).toHaveURL(/\/celulares-uruguay\?modelo=samsung-galaxy-s26-ultra$/)
})
