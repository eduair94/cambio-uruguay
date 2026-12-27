// Temporary: screenshots of the redesign. Removed before the merge.
import { test } from '@playwright/test'

const DEBIT = '/tarjetas-de-debito-uruguay'
const USD = '/comprar-en-dolares-con-tarjeta-uruguay'
const SHOTS: Array<[string, string, number, 'light' | 'dark', string?]> = [
  ['deb-1366-light', DEBIT, 1366, 'light'],
  ['deb-1366-dark', DEBIT, 1366, 'dark'],
  ['deb-740-light', DEBIT, 740, 'light'],
  ['deb-360-light', DEBIT, 360, 'light'],
  ['deb-360-dark-open', DEBIT, 360, 'dark', '#tarjeta-prex .v-expansion-panel-title'],
  ['deb-1366-open', DEBIT, 1366, 'light', '#tarjeta-prex .v-expansion-panel-title'],
  ['deb-1366-filter', DEBIT, 1366, 'light', 'text=Prepagas'],
  ['deb-fr', `/fr${DEBIT}`, 1366, 'light'],
  ['deb-ar', `/ar${DEBIT}`, 360, 'light'],
  ['usd-360-light', USD, 360, 'light'],
  ['usd-740-dark', USD, 740, 'dark'],
  ['usd-1366-light', USD, 1366, 'light'],
  ['usd-ar', `/ar${USD}`, 360, 'dark'],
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
      return { full: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, vw, wide, short: short.slice(0, 8) }
    })
    console.log(name, JSON.stringify(box))
    await page.screenshot({ path: `test-results/shots/${name}.png`, fullPage: true })
  })
}
