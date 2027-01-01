import { expect, test, type Page } from '@playwright/test'

// Official car workshops, one page per brand. The registry is a file of the app, so the pages render on the
// server of the CI without a database. With `TABLE_AUDIT_SHOTS=1` every width is captured.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const WIDTHS = [375, 1280] as const
/** Written out: utils/officialServices.ts imports a JSON that Playwright's own loader refuses. */
const HUB = '/services-oficiales-de-autos-uruguay'

test.setTimeout(120_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const ready = (page: Page) =>
  page.waitForFunction(() => {
    const root = document.querySelector('#__nuxt') as (Element & { __vue_app__?: unknown }) | null
    return !!root?.__vue_app__
  })
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
async function shot(page: Page, name: string) {
  if (!SHOTS) return
  await page.screenshot({ path: `test-results/services-oficiales/${name}.png`, fullPage: true })
}

for (const width of WIDTHS) {
  test(`front page at ${width}px: brand and department lead to the brand's workshops`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(HUB)
    await ready(page)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Services oficiales de autos en Uruguay'
    )
    expect(await overflow(page)).toBeLessThanOrEqual(0)
    await shot(page, `portada-${width}`)

    const brand = page.getByTestId('official-brand').getByRole('combobox')
    await brand.click()
    await brand.fill('fiat')
    await page.getByRole('option', { name: 'Fiat' }).click()
    // Vuetify covers the input of a select with its own field: that is what a person presses. Its
    // list draws only the rows in sight, so the department is one near the top.
    await page.getByTestId('official-department').locator('.v-field').click()
    await page.getByRole('option', { name: 'Florida' }).click()
    await page.getByRole('button', { name: 'Ver talleres' }).click()
    await expect(page).toHaveURL(new RegExp(`${HUB}/fiat\\?departamento=florida$`))
    await expect(page.getByTestId('official-count')).toContainText('en Florida')
  })

  test(`brand page at ${width}px: the cards, the phone and the department filter`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(`${HUB}/suzuki`)
    await ready(page)
    const cards = page.getByTestId('official-service')
    const all = await cards.count()
    expect(all).toBeGreaterThan(40)
    await expect(page.getByRole('heading', { name: 'Sólo chapa y pintura' })).toBeVisible()
    await expect(
      cards
        .first()
        .getByRole('link', { name: /^Llamar a/ })
        .first()
    ).toHaveAttribute('href', /^tel:\+598\d{8}$/)
    expect(await overflow(page)).toBeLessThanOrEqual(0)
    await shot(page, `marca-${width}`)

    await page.goto(`${HUB}/suzuki?departamento=salto,rivera`)
    await ready(page)
    const some = await cards.count()
    expect(some).toBeGreaterThan(0)
    expect(some).toBeLessThan(all)
    await expect(page.getByTestId('official-count')).toContainText('Salto')
  })
}

test('a brand without a page answers 404 and offers the others', async ({ page }) => {
  const response = await page.goto(`${HUB}/nadie`)
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('link', { name: 'Ver las demás marcas' })).toBeVisible()
})
