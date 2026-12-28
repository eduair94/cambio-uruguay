import { expect, test, type Page } from '@playwright/test'
import type { EvLive } from '../../utils/electricCarCompare'

// The electric car comparison with a mocked price API: the CI has no database. It checks that every
// control answers (cars, version, priorities, table), that the choice travels in the address and that
// nothing scrolls sideways. With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) every
// width is captured in both themes, with the photos the adverts carry today.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const PATH = '/comparar-autos-electricos-uruguay'

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const SEEN = { since: '2026-12-28T05:47:00.000Z', readAt: '2027-01-04T05:47:00.000Z' }
const offers: EvLive = {
  readAt: '2026-12-27T06:11:00.000Z',
  models: {
    'byd-yuan-plus': {
      photo: 'https://byd.com.uy/wp-content/uploads/2024/01/yuanplus_dest.jpg',
      adverts: 20,
      versions: { gl: { usd: 30_990, adverts: 3 }, luxury: { usd: 31_990, adverts: 15 } },
    },
    'gac-aion-v': {
      photo:
        'https://www.gacmotor.uy/admin/imagenes/vehiculos/10/optimizadas/fb8cf4a2d4684f42b7a55f7b8db43b6e.webp',
      adverts: 24,
      versions: { plus: { usd: 28_990, adverts: 12 }, max: { usd: 31_990, adverts: 9 } },
    },
    'gwm-5': {
      photo: 'https://autostore.com.uy/assets/autos/gwm-ora-05/studio.webp',
      adverts: 6,
      // Not the importer's price: this one can only come from the adverts.
      versions: { high: { usd: 27_390, adverts: 2 } },
    },
    'geely-ex5': {
      photo: 'https://geely.com.uy/wp-content/uploads/2025/08/ex5_600x400-removebg-preview.png',
      adverts: 40,
      versions: {},
    },
  },
  // Another month than the one written in the page: these figures can only come from the job.
  sales: {
    month: '2026-12',
    floor: 121,
    units: { 'byd-yuan-plus': 301, 'gwm-5': 164, 'gac-aion-v': null, 'geely-ex5': 142 },
    mixed: ['geely-ex5'],
  },
  sheets: {
    'byd-yuan-plus': { ...SEEN, changedAt: null },
    'gac-aion-v': { ...SEEN, changedAt: '2027-01-03T08:47:00.000Z' },
    'gwm-5': { ...SEEN, changedAt: null },
    'geely-ex5': { ...SEEN, changedAt: null },
  },
}

async function open(page: Page, path = PATH, theme: 'light' | 'dark' = 'light') {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  if (!SHOTS)
    await page.route(
      url => Object.values(offers.models).some(model => model.photo === url.href),
      route =>
        route.fulfill({
          contentType: 'image/svg+xml',
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"/>',
        })
    )
  await page.route(
    url => url.pathname === '/api/cars/electricos-0km',
    route => route.fulfill({ json: offers })
  )
  // A client navigation makes the mock apply to useFetch.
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
  await expect(page.getByTestId('ev-answer')).toBeVisible({ timeout: 30_000 })
}

async function expectNoSideScroll(page: Page) {
  const wide = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    return (
      [...document.querySelectorAll('main *')]
        // Off the screen on purpose: the feedback form's trap and the header of a table shown as cards.
        .filter(node => !node.closest('.cu-honeypot, .cu-mobile-cards thead'))
        .filter(node => {
          const box = node.getBoundingClientRect()
          return box.width > 0 && box.height > 0 && (box.right > width + 1 || box.left < -1)
        })
        .map(node => node.getAttribute('class') || node.tagName)
        .slice(0, 8)
    )
  })
  expect(wide).toEqual([])
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return
  // Lazy photos and icons load as they come into view.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 500) {
      window.scrollTo(0, y)
      await new Promise(done => setTimeout(done, 60))
    }
    window.scrollTo(0, 0)
  })
  await page.waitForTimeout(500)
  await page.screenshot({
    path: `test-results/comparar-electricos/${name}.png`,
    animations: 'disabled',
    fullPage: true,
  })
}

for (const theme of ['light', 'dark'] as const) {
  for (const width of [360, 740, 1440]) {
    test(`everything fits at ${width} px, table included (${theme})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await open(page, PATH, theme)
      await expectNoSideScroll(page)
      await page.getByText('Ver la tabla completa').click()
      const tabla = page.locator('#tabla')
      await expect(tabla.getByText('Garantía de la batería').first()).toBeVisible()
      await expectNoSideScroll(page)
      await shot(page, `${width}-${theme}`)
    })
  }
}

test('it shows the month and the changed page that the job read', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page)
  const byd = page.locator('#byd-vale-la-pena')
  await expect(byd).toContainText('diciembre de 2026')
  await expect(byd).toContainText('301')
  await expect(byd).toContainText('121 o menos')
  await expect(page.locator('#tabla')).toContainText('cambió la página del Aion V')
})

test('the controls change the answer, the figures and the address', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page)
  const answer = page.getByTestId('ev-answer')
  const cars = page.locator('.ev-car')
  await expect(cars).toHaveCount(3)
  await expect(cars.nth(2)).toContainText('27.390')
  await expect(answer).toContainText('Depende')
  await expect(answer).toContainText('Aion V Plus')

  // A third priority breaks the tie.
  await page.getByTestId('ev-priorities').getByText('Cargar rápido en viaje').click()
  await expect(answer).not.toContainText('Depende')
  await expect(answer.locator('li').first()).toContainText('Aion V Plus')
  await expect(page).toHaveURL(/importa=precio,ruta,carga|importa=precio%2Cruta%2Ccarga/)

  // The version changes its price and its range.
  await cars.nth(1).getByRole('button', { name: 'Max' }).click()
  await expect(cars.nth(1)).toContainText('31.990')
  await expect(page.locator('#diferencias')).toContainText('482')

  // With three there is no room for a fourth; one out, another in. Never fewer than two.
  const models = page.getByTestId('ev-models')
  await expect(models.getByRole('button', { pressed: true })).toHaveCount(3)
  await models.getByText('BYD Yuan Plus').click()
  await expect(cars).toHaveCount(2)
  await models.getByText('GAC Aion V').click({ force: true })
  await expect(cars).toHaveCount(2)
  await models.getByText('Geely EX5').click()
  await expect(cars).toHaveCount(3)
  await expect(cars.nth(2)).toContainText('Geely EX5')
  const versionRows = await cars
    .nth(2)
    .getByRole('button')
    .evaluateAll(all => new Set(all.map(one => Math.round(one.getBoundingClientRect().top))).size)
  expect(versionRows).toBe(1)
  await expect(page.locator('#a-favor-y-en-contra')).toContainText('461 litros')
  await expect(page).toHaveURL(/modelos=gac-aion-v\.max.*geely-ex5\.pro/)
  await expectNoSideScroll(page)
  await shot(page, 'elegido-360')
})

test('a shared address opens the same comparison', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, `${PATH}?modelos=geely-ex5.max,gwm-5.middle&importa=baul`)
  await expect(page.locator('.ev-car')).toHaveCount(2)
  await expect(page.getByTestId('ev-answer').locator('li')).toHaveCount(1)
  await expect(page.getByTestId('ev-answer')).toContainText('EX5 Max')
  await expect(page.locator('#a-favor-y-en-contra')).toContainText('La Middle no frena sola')
})
