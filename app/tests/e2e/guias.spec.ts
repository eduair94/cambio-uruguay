import { mkdirSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

// e2e for the editorial guides hub/detail pages and the methodology page.
// Cold Nuxt dev start compiles each route on first hit, so allow generous time.

// With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) the hub is also captured, so
// a layout change can be looked at from the run's artifact without a local dev server.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  mkdirSync('test-results/guias', { recursive: true })
  await page.screenshot({ path: `test-results/guias/${name}.png` })
}

test.describe('guías y acerca', () => {
  test.setTimeout(120_000)

  test('the guides hub lists at least four guides', async ({ page }) => {
    await page.goto('/guias')

    const h1 = page.locator('h1')
    await expect(h1).toBeVisible({ timeout: 90_000 })

    const cards = page.getByTestId('guide-card')
    await expect.poll(async () => cards.count(), { timeout: 90_000 }).toBeGreaterThanOrEqual(4)
  })

  test('the hub filters by theme and by search, and says when nothing matches', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto('/guias')

    const cards = page.getByTestId('guide-card')
    await expect.poll(async () => cards.count(), { timeout: 90_000 }).toBeGreaterThanOrEqual(100)
    const total = await cards.count()
    await shot(page, 'desktop-default')

    // A theme chip. Retried as a whole: a click that lands before hydration is lost, and the
    // group is `mandatory`, so clicking the chosen chip again leaves it chosen.
    const chip = page.getByTestId('guides-themes').getByText('Deudas y crédito')
    await expect(async () => {
      await chip.click()
      expect(await cards.count()).toBeLessThan(total)
    }).toPass({ timeout: 60_000 })
    await expect(page.locator('#guias-lista')).toContainText('Deudas y crédito')
    await expect(page).toHaveURL(/tema=deudas-y-credito-uruguay/)
    await shot(page, 'desktop-theme')

    // A search inside the theme, without accents or capitals.
    const search = page.getByTestId('guides-search').locator('input')
    await expect(async () => {
      await search.fill('PRESCRIBE')
      await expect(cards.first()).toContainText(/prescribe/i, { timeout: 3_000 })
    }).toPass({ timeout: 30_000 })

    await search.fill('zzzzqqqq')
    await expect(page.getByTestId('guides-empty')).toBeVisible()
    await expect(cards).toHaveCount(0)
    await shot(page, 'desktop-empty')
  })

  test('a filtered hub URL opens filtered and is not indexed', async ({ page }) => {
    await page.goto('/guias?tema=deudas-y-credito-uruguay')

    await expect(page.locator('#guias-lista')).toContainText('Deudas y crédito', {
      timeout: 90_000,
    })
    expect(await page.content()).toMatch(/<meta\b[^>]+name="robots"[^>]*content="noindex/)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://cambio-uruguay.com/guias'
    )
  })

  test('on a phone the hub does not scroll sideways and filters with a select', async ({
    page,
  }) => {
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 })
      await page.goto('/guias')

      const cards = page.getByTestId('guide-card')
      await expect.poll(async () => cards.count(), { timeout: 90_000 }).toBeGreaterThanOrEqual(100)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      )
      expect(overflow, `ancho ${width}`).toBeLessThanOrEqual(0)
      await expect(page.getByTestId('guides-theme-select')).toBeVisible()
      await expect(page.getByTestId('guides-themes')).toBeHidden()
      await shot(page, `phone-${width}`)
    }
  })

  test('a guide page shows its H1', async ({ page }) => {
    await page.goto('/guias/billete-cable-transferencia')

    const h1 = page.locator('h1')
    await expect(h1).toBeVisible({ timeout: 90_000 })
    await expect(h1).toContainText('BILLETE', { timeout: 90_000 })
  })

  test('the about page shows the methodology H1', async ({ page }) => {
    await page.goto('/acerca')

    const h1 = page.locator('h1')
    await expect(h1).toBeVisible({ timeout: 90_000 })
    await expect(h1).toContainText(/Cambio Uruguay/i, { timeout: 90_000 })
  })

  test('an unknown guide slug returns 404', async ({ page }) => {
    const response = await page.goto('/guias/zzz')
    expect(response?.status()).toBe(404)
  })
})
