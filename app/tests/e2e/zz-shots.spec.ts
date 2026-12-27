// Temporary: screenshots of the questions. Removed before the merge.
import { test } from '@playwright/test'

const DEBIT = '/tarjetas-de-debito-uruguay/itau-visa-debito'
const SHOTS: Array<[string, string, number, 'light' | 'dark']> = [
  ['deb-1366-light', DEBIT, 1366, 'light'],
  ['deb-1366-dark', DEBIT, 1366, 'dark'],
  ['deb-740-light', DEBIT, 740, 'light'],
  ['deb-360-light', DEBIT, 360, 'light'],
  ['deb-360-dark', DEBIT, 360, 'dark'],
  ['midinero-360', '/tarjetas-de-debito-uruguay/midinero', 360, 'light'],
  ['faq-1366', '/preguntas-frecuentes', 1366, 'light'],
  ['faq-360', '/preguntas-frecuentes', 360, 'dark'],
  ['alquilar-360', '/alquilar-en-uruguay', 360, 'light'],
  ['alquilar-1366', '/alquilar-en-uruguay', 1366, 'light'],
  ['norecibo-1366', '/alquilar-sin-recibo-de-sueldo', 1366, 'light'],
  ['regalos-360', '/recibir-regalos-del-exterior-uruguay', 360, 'light'],
  ['monedas-1366', '/cotizacion/dolar', 1366, 'light'],
  ['ine-1366', '/mcp-ine-uruguay', 1366, 'dark'],
  ['empresa-1366', '/que-empresa-abrir-uruguay', 1366, 'light'],
  ['deb-fr', `/fr${DEBIT}`, 360, 'light'],
  ['deb-ar', `/ar${DEBIT}`, 360, 'light'],
]

for (const [name, path, width, theme] of SHOTS) {
  test(name, async ({ page }) => {
    await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
    await page.setViewportSize({ width, height: 900 })
    await page.goto(path, { waitUntil: 'load' })
    await page.waitForTimeout(3000)
    const reject = page.getByRole('button', { name: /rechazar/i }).first()
    if (await reject.isVisible().catch(() => false)) await reject.click()
    const lists = page.getByTestId('faq-panels')
    const last = lists.last()
    for (const i of [0, 1]) await last.locator('.v-expansion-panel-title').nth(i).click()
    if (name.startsWith('deb')) await last.locator('.v-expansion-panel-title').nth(4).click()
    await page.waitForTimeout(800)
    const box = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      vw: document.documentElement.clientWidth,
      lists: document.querySelectorAll('[data-testid="faq-panels"]').length,
      short: [...document.querySelectorAll('.v-expansion-panel-title')]
        .map(el => el.getBoundingClientRect().height)
        .filter(h => h && h < 44).length,
    }))
    console.log(name, JSON.stringify(box))
    await last.evaluate(el => el.scrollIntoView({ block: 'start' }))
    await page.evaluate(() => window.scrollBy(0, -160))
    await page.waitForTimeout(400)
    await page.screenshot({ path: `test-results/shots/${name}-faq.png` })
    const score = page.locator('#tarjeta-puntaje')
    if (await score.count()) {
      await score.evaluate(el => el.scrollIntoView({ block: 'start' }))
      await page.evaluate(() => window.scrollBy(0, -100))
      await page.waitForTimeout(400)
      await page.screenshot({ path: `test-results/shots/${name}-score.png` })
    }
  })
}
