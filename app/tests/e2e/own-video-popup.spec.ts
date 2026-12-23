import { expect, test } from '@playwright/test'

// The site's own video on a page people come to USE (components/OwnVideoLink.vue): a link in a line
// that already exists, and the player in a popup. The card it replaced took ~200 px above the
// search of /autos-usados-uruguay, and 600 once it played (owner, 2026-12-23).
// With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) it is captured in both themes.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const PAGE = '/autos-usados-uruguay'

test.setTimeout(120_000)
test.use({
  serviceWorkers: 'block',
  hasTouch: true,
  extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' },
})

for (const theme of ['dark', 'light'] as const) {
  for (const width of [360, 412]) {
    test(`the video opens in a popup at ${width} px, ${theme}`, async ({ page }) => {
      await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
      await page.setViewportSize({ width, height: 780 })
      await page.route('**://www.youtube-nocookie.com/**', route =>
        route.fulfill({ contentType: 'text/html', body: '<body style="background:#234">' })
      )
      await page.goto(PAGE, { waitUntil: 'networkidle' })

      await expect(page.locator('.v-application')).toHaveClass(new RegExp(`v-theme--${theme}`))
      const link = page.locator('[data-cta="own-video-open"]')
      const coverage = page.getByTestId('coverage-open')
      await expect(link).toBeVisible()
      await expect(page.locator('iframe[src*="youtube"]')).toHaveCount(0)

      // Same line as «Fuentes y cobertura»: the video adds no height above the search.
      const before = (await link.boundingBox())!
      const beside = (await coverage.boundingBox())!
      expect(Math.abs(before.y - beside.y), 'one line').toBeLessThanOrEqual(1)
      expect(before.height).toBeGreaterThanOrEqual(36)
      expect(before.x + before.width).toBeLessThanOrEqual(width)
      if (SHOTS) await page.screenshot({ path: `test-results/own-video-${width}-${theme}.png` })

      const scroll = await page.evaluate(() => window.scrollY)
      const dialog = page.getByTestId('own-video-dialog')
      const player = dialog.locator('iframe[src*="youtube-nocookie.com/embed/"]')
      await expect(async () => {
        if (!(await player.isVisible())) await link.tap()
        await expect(player).toBeVisible({ timeout: 3_000 })
      }).toPass({ timeout: 30_000 })
      const frame = (await player.boundingBox())!
      expect(frame.y, 'whole video on screen').toBeGreaterThanOrEqual(0)
      expect(frame.y + frame.height).toBeLessThanOrEqual(780)
      expect(frame.height / frame.width).toBeCloseTo(16 / 9, 1)
      if (SHOTS)
        await page.screenshot({ path: `test-results/own-video-${width}-${theme}-open.png` })

      // Back closes the popup, stops the player and leaves the page where it was.
      await page.goBack()
      await expect(page.locator('iframe[src*="youtube"]')).toHaveCount(0)
      expect(new URL(page.url()).pathname).toBe(PAGE)
      expect(await page.evaluate(() => window.scrollY)).toBe(scroll)
      const after = (await link.boundingBox())!
      expect(after).toEqual(before)
    })
  }
}
