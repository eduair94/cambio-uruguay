import { expect, test, type Page } from '@playwright/test'

// The desktop row of the app bar gives way to the menu button when its entries do not fit
// (composables/useNavFits.ts). Measured in the 2026-12-08 audit: at 1280 px with the text at
// 200 %, «Mapa», «Más» and the account cluster were cut off (WCAG 1.4.4).

test.use({
  locale: 'es-UY',
  extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' },
  serviceWorkers: 'block',
  viewport: { width: 1280, height: 800 },
})

test.beforeEach(async ({ context }) => {
  // Read-only: no reports, subscriptions, analytics or auth.
  await context.route('**/*', route =>
    ['GET', 'HEAD', 'OPTIONS'].includes(route.request().method())
      ? route.continue()
      : route.abort('blockedbyclient')
  )
})

const setRootFont = (page: Page, size: string) =>
  page.evaluate(value => {
    document.documentElement.style.fontSize = value
  }, size)

test('the desktop row gives way to the menu button when the text grows', async ({ page }) => {
  await page.goto('/dolar-hoy')
  const row = page.locator('nav.primary-nav')
  const menuButton = page.locator('.app-bar .v-app-bar-nav-icon')

  // Default text: the whole row fits at 1280 px, «Más» included, and nothing sits over it.
  await expect(row).toBeVisible({ timeout: 60_000 })
  await expect(menuButton).toBeHidden()
  const fits = await row.evaluate(el => el.scrollWidth <= el.clientWidth + 1)
  expect(fits).toBe(true)

  // Twice the text: the row no longer fits, so the menu button takes over.
  await setRootFont(page, '200%')
  await expect(menuButton).toBeVisible()
  await expect(row).toBeHidden()
  // And the drawer it opens carries the entries the row had.
  await menuButton.click()
  await expect(page.locator('#mobile-navigation')).toBeVisible()
  await page.keyboard.press('Escape')

  // Back to normal: the row comes back.
  await setRootFont(page, '')
  await expect(row).toBeVisible()
  await expect(menuButton).toBeHidden()
})
