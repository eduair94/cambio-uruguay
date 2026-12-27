// Temporary: screenshots of the redesign. Removed before the merge.
import { test } from '@playwright/test'

const BASE = '/apps-economia-uruguay'
const SHOTS: Array<[string, string, number, 'light' | 'dark', string?]> = [
  ['prex-1366-light', `${BASE}/prex`, 1366, 'light'],
  ['prex-360-dark', `${BASE}/prex`, 360, 'dark'],
  ['midinero-360-light', `${BASE}/midinero`, 360, 'light'],
  ['midinero-1366-dark', `${BASE}/midinero`, 1366, 'dark'],
  ['miredpagos-740-light', `${BASE}/miredpagos`, 740, 'light'],
  ['abitab-360-light', `${BASE}/abitab`, 360, 'light'],
  ['index-1366-light', BASE, 1366, 'light'],
  ['index-360-dark', BASE, 360, 'dark'],
]

for (const [name, path, width, theme, tap] of SHOTS) {
  test(name, async ({ page }) => {
    await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
    await page.setViewportSize({ width, height: 900 })
    await page.goto(path, { waitUntil: 'load' })
    await page.waitForTimeout(3000)
    const reject = page.getByRole('button', { name: /rechazar/i }).first()
    if (await reject.isVisible().catch(() => false)) await reject.click()
    if (tap) await page.locator(tap).first().click()
    await page.waitForTimeout(800)
    const box = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth
      const wide = [...document.querySelectorAll('main *')]
        .filter(el => {
          const r = el.getBoundingClientRect()
          return r.width && (r.right > vw + 1 || r.left < -1) && !el.closest('.v-progress-linear')
        })
        .slice(0, 5)
        .map(el => `${el.tagName}.${el.className}`)
      const short = [...document.querySelectorAll('main button, main a.v-btn')]
        .filter(el => {
          const r = el.getBoundingClientRect()
          return r.width && r.height < 44
        })
        .map(el => `${el.textContent?.trim().slice(0, 24)}:${el.getBoundingClientRect().height}`)
      const { scrollHeight, scrollWidth } = document.documentElement
      return { scrollHeight, scrollWidth, vw, wide, short: short.slice(0, 8) }
    })
    console.log(name, JSON.stringify(box))
    await page.screenshot({ path: `test-results/shots/${name}.png`, fullPage: true })
  })
}
