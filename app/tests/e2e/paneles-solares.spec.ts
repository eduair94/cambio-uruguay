import { expect, test, type Page } from '@playwright/test'

// The solar installers directory (/paneles-solares-uruguay). Its data ships with the app, so the
// page is opened directly: what the test reads is the server's HTML plus hydration. It checks that
// nothing scrolls sideways at phone, tablet and desktop widths, that the filters work and live in
// the URL, and that prices of kits never mix with installed systems. With `TABLE_AUDIT_SHOTS=1`
// (the `shots` input of the e2e workflow) every width is captured in both themes.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const PATH = '/paneles-solares-uruguay'

test.setTimeout(120_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

async function open(page: Page, query = '', theme: 'light' | 'dark' = 'light') {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.goto(`${PATH}${query}`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await expect(page.locator('h1')).toContainText('Paneles solares en Uruguay')
  await expect(async () => {
    const ready = await page.evaluate(() =>
      Boolean(
        (document.querySelector('#__nuxt') as unknown as { __vue_app__?: unknown })?.__vue_app__
      )
    )
    expect(ready).toBe(true)
  }).toPass({ timeout: 60_000 })
}

/** Nothing may be wider than the screen, and no table may slide inside its own box. */
async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const wide = [...document.querySelectorAll('.sol-row, .sol-page table, h1, h2')]
      .filter(node => node.getBoundingClientRect().right > width + 1)
      .map(node => node.className || node.tagName)
    const sliding = [...document.querySelectorAll('.sol-page .v-table__wrapper')].filter(
      node => node.scrollWidth > node.clientWidth + 1
    ).length
    return { page: document.documentElement.scrollWidth - width, wide, sliding }
  })
  expect(overflow.wide).toEqual([])
  expect(overflow.sliding).toBe(0)
  expect(overflow.page).toBeLessThanOrEqual(1)
}

async function shot(page: Page, name: string, fullPage = false) {
  if (!SHOTS) return
  await page.waitForTimeout(400)
  await page.screenshot({
    path: `test-results/paneles-solares/${name}.png`,
    animations: 'disabled',
    fullPage,
  })
}

for (const theme of ['light', 'dark'] as const) {
  for (const width of [360, 740, 1024, 1440]) {
    test(`fits at ${width} px (${theme})`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 960 ? 800 : 900 })
      await open(page, '', theme)
      await expect(page.getByTestId('solar-row')).toHaveCount(12)
      await expectNoSideScroll(page)
      await shot(page, `arriba-${width}-${theme}`)

      const first = page.getByTestId('solar-row').first()
      await first.getByRole('button', { name: 'Más datos y fuentes' }).click()
      await expect(first.getByText(/^Leído el/)).toBeVisible()
      await page.getByRole('button', { name: /^Otros sistemas con precio publicado/ }).click()
      await page.getByRole('button', { name: /^Kits sin instalación/ }).click()
      await expect(page.getByText(/^Precio de los equipos, leído el/)).toBeVisible()
      await expectNoSideScroll(page)
      await shot(page, `completa-${width}-${theme}`, true)
    })
  }
}

test('list filters take several values, live in the URL and say who was left out', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page)
  const total = Number(await page.getByTestId('solar-count').locator('strong').textContent())
  const service = page.locator('.sol-filters').getByTestId('solar-hace')
  await service.getByRole('combobox').click()
  await page.getByRole('option', { name: /^Bombeo de agua/ }).click()
  await page.getByRole('option', { name: /^Cargadores para autos/ }).click()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/hace=bombeo(,|%2C)cargadores/)
  await expect(async () => {
    const now = Number(await page.getByTestId('solar-count').locator('strong').textContent())
    expect(now).toBeGreaterThan(0)
    expect(now).toBeLessThan(total)
  }).toPass()

  await open(page, '?departamento=artigas')
  await expect(page.getByTestId('solar-count')).toContainText('para Artigas')
  await expect(page.getByTestId('solar-hidden')).toContainText('no publican')
  await shot(page, 'departamento-1440-light')
})

test('the phone filters are a drawer, and an empty search says so', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page)
  await page.getByTestId('car-filters-trigger').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByTestId('solar-departamento')).toBeVisible()
  await shot(page, 'filtros-360-light')
  await dialog.getByTestId('solar-q').getByRole('textbox').fill('nadaquever')
  await dialog.getByTestId('car-filters-apply').click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('Ninguna empresa con estos filtros')).toBeVisible()
  await expectNoSideScroll(page)
})
