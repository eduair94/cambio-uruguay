import { expect, test, type Page } from '@playwright/test'
import { waitForHydration } from './support/hydration'
import { moreMenuPanel, openMoreMenu } from './support/navMenu'

// Where the «Botón de arrepentimiento» (Ley 17.250, art. 16) is drawn. Under the logo it crowded the
// site bar of every page (the owner, 2026-12-31). Now: the first screen of the home page and of the
// page that sells, and the menus and the footer of the others.
//
// With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) it also saves screenshots.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const HREF = '/boton-de-arrepentimiento'

test.use({
  locale: 'es-UY',
  extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' },
  serviceWorkers: 'block',
})
test.setTimeout(120_000)

async function open(page: Page, path: string, width: number, theme: 'light' | 'dark' = 'dark') {
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.setViewportSize({ width, height: width < 600 ? 740 : 900 })
  await page.goto(path)
  await waitForHydration(page)
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return
  await page.waitForTimeout(1000)
  await page.screenshot({ path: `test-results/withdrawal/${name}.png` })
}

for (const width of [360, 1280]) {
  for (const [name, path, place] of [
    ['home', '/', 'home'],
    ['checkout', '/cuenta/sin-publicidad', 'checkout'],
  ] as const) {
    test(`${name}, ${width} px: on the first screen, and not in the bar`, async ({ page }) => {
      await open(page, path, width)
      const button = page.locator(`[data-cta="withdrawal_${place}"]`)
      await expect(button).toBeVisible()
      await expect(button).toHaveAttribute('href', HREF)
      await shot(page, `${name}-${width}`)
      const box = (await button.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(width)
      expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height)
      await expect(page.locator(`header.app-bar a[href="${HREF}"]`)).toHaveCount(0)
    })
  }
}

test('another page, phone: clean bar, and the link in the menu and the footer', async ({
  page,
}) => {
  await open(page, '/contenedores-uruguay', 360)
  await expect(page.locator(`header.app-bar a[href="${HREF}"]`)).toHaveCount(0)
  await shot(page, 'other-360')
  await expect(page.locator('[data-cta="withdrawal_footer"]')).toBeVisible()
  await page.locator('.app-bar .v-app-bar-nav-icon').click()
  const row = page.locator('.mobile-nav [data-cta="withdrawal_menu"]')
  await row.scrollIntoViewIfNeeded()
  await expect(row).toBeInViewport()
  await shot(page, 'menu-360')
  await row.click()
  await expect(page).toHaveURL(new RegExp(`${HREF}$`))
})

test('another page, desktop: the link is in the «Más» panel', async ({ page }) => {
  await open(page, '/contenedores-uruguay', 1280)
  await openMoreMenu(page)
  const link = moreMenuPanel(page).locator('[data-cta="withdrawal_menu"]')
  await expect(link).toBeInViewport()
  await shot(page, 'more-1280')
})
