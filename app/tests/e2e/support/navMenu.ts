import { expect, type Locator, type Page } from '@playwright/test'

/** The panel of the app bar's «Más» menu (components/NavMoreMenu.vue). */
export const moreMenuPanel = (page: Page): Locator => page.locator('.nav-more')

/**
 * Opens «Más». Retried as a whole: a click that lands before hydration is lost. That also makes it
 * the way to know the page is hydrated before a client navigation.
 */
export async function openMoreMenu(page: Page) {
  const button = page.locator('nav.primary-nav').getByRole('button', { name: /Más/ })
  await expect(button).toBeVisible({ timeout: 60_000 })
  await expect(async () => {
    if (!(await moreMenuPanel(page).isVisible())) await button.click()
    await expect(moreMenuPanel(page)).toBeVisible({ timeout: 2_000 })
  }).toPass({ timeout: 30_000 })
}
