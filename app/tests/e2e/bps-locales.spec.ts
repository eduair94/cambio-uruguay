import { expect, test, type Page } from '@playwright/test'

// The list of payment places is a file of the repo, so the CI server answers it without a database.
test.setTimeout(120_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(
    () => (document.getElementById('__nuxt') as any)?.__vue_app__?.$nuxt?.isHydrating === false,
    undefined,
    { timeout: 90_000 }
  )
}

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

for (const width of [360, 1280]) {
  test(`finds the places where the BPS pays in two towns (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await open(page, '/fecha-de-cobro-bps-uruguay')
    const finder = page.getByTestId('bps-locales')
    await expect(finder).toContainText('1.043 locales')
    await expect(finder.locator('tbody tr')).toHaveCount(0)

    const input = finder.getByTestId('bps-locales-lugar').locator('input[type="text"]')
    await finder.scrollIntoViewIfNeeded()
    await input.click()
    // With the space a phone keyboard leaves.
    for (const town of ['pando ', 'rosario ']) {
      await input.fill(town)
      await page
        .getByRole('option', { name: new RegExp(town.trim(), 'i') })
        .first()
        .click()
    }
    await page.keyboard.press('Escape')

    const rows = finder.locator('tbody tr')
    await expect(rows.filter({ hasText: 'Pando, Canelones' }).first()).toBeVisible()
    await expect(rows.filter({ hasText: 'Rosario, Colonia' }).first()).toBeVisible()
    await expect(rows.first().getByRole('link')).toHaveAttribute('href', /google\.com\/maps/)
    expect(await overflow(page)).toBeLessThanOrEqual(0)
  })
}

test('the term deposit answer is on the first screen of a phone, cookie banner included', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page, '/herramientas/calculadora-plazo-fijo')
  const answer = page.getByTestId('plazo-respuesta')
  await expect(answer).toContainText('netos en 12 meses')
  const bottom = await answer.evaluate(node => node.getBoundingClientRect().bottom + window.scrollY)
  expect(bottom).toBeLessThan(800)
  const before = await answer.textContent()
  await page.getByLabel('Plazo (meses)').fill('1')
  await expect(answer).toContainText('netos en 1 mes.')
  expect(await answer.textContent()).not.toBe(before)
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})
