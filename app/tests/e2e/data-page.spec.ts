import { expect, test, type Page } from '@playwright/test'
import fixture from './fixtures/homeBrandPage.json' with { type: 'json' }

// A «página de datos» (docs/app/PAGINAS_DE_DATOS.md) with the answers of the API saved: the CI has no
// database, so it is reached with a client navigation. It checks that nothing scrolls sideways, that the
// brand is fixed and not a filter, and that a page without data gives way to its directory. With
// `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) every width is captured.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const DIRECTORY = '/equipar-casa-uruguay/productos/lavarropas'
const PATH = `${DIRECTORY}/james`

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

async function open(
  page: Page,
  theme: 'light' | 'dark' = 'light',
  answer: unknown = fixture.dataPage
) {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  const asked: string[] = []
  await page.route(
    url => url.pathname === '/api/data-pages',
    route => route.fulfill({ json: answer })
  )
  await page.route(
    url => url.pathname === '/api/data-pages/list',
    route => route.fulfill({ json: fixture.dataPage.groups[0]!.tiles })
  )
  await page.route(
    url => url.pathname === '/api/equipar/productos',
    route => {
      asked.push(new URL(route.request().url()).search)
      return route.fulfill({ json: fixture.directory })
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
    PATH
  )
  return asked
}

for (const theme of ['light', 'dark'] as const) {
  for (const width of [360, 740, 1440]) {
    test(`fits at ${width} px (${theme})`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 960 ? 800 : 900 })
      const asked = await open(page, theme)
      await expect(page.locator('h1')).toContainText('Lavarropas James', { timeout: 30_000 })
      await expect(page.locator('#comparar')).toBeVisible()
      await expect(page.locator('#equipar-resultados')).toBeVisible()
      expect(asked.some(search => search.includes('marca=james'))).toBe(true)
      // The brand is the page: a chip to take it off would lead nowhere.
      await expect(page.getByRole('button', { name: 'Quitar', exact: false })).toHaveCount(0)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      )
      expect(overflow).toBeLessThanOrEqual(1)
      if (SHOTS) {
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += 600) {
            window.scrollTo(0, y)
            await new Promise(done => setTimeout(done, 120))
          }
          window.scrollTo(0, 0)
        })
        await page.waitForTimeout(800)
        for (const fullPage of [false, true])
          await page.screenshot({
            path: `test-results/data-page/${width}-${theme}${fullPage ? '-completa' : ''}.png`,
            animations: 'disabled',
            fullPage,
          })
      }
    })
  }
}

test('a page that ran out of data gives way to its directory', async ({ page }) => {
  await open(page, 'light', { keys: fixture.dataPage.keys, page: null, groups: [] })
  await expect(page).toHaveURL(new RegExp(`${DIRECTORY}\\?marca=james`), { timeout: 30_000 })
  await expect(page.locator('h1')).toBeVisible()
  await expect(page.locator('h1')).not.toContainText('404')
})
