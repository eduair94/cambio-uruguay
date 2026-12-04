import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'

/**
 * /cambiar-dolares-itau-prex-uruguay. Las aserciones no dependen de la pizarra del día (con o sin
 * cotización la página tiene que cargar sin NaN ni scroll horizontal). Las capturas en claro y en
 * oscuro quedan en test-results/itau-prex/ para mirar el aspecto desde el reporte del workflow.
 */
const ROUTE = '/cambiar-dolares-itau-prex-uruguay'
const OUT = join('test-results', 'itau-prex')

for (const theme of ['light', 'dark'] as const) {
  for (const width of [1440, 360]) {
    test(`carga sin NaN ni scroll horizontal (${theme}, ${width} px)`, async ({ page }) => {
      await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
      await page.setViewportSize({ width, height: 900 })
      await page.goto(ROUTE, { waitUntil: 'domcontentloaded' })
      // El tema guardado se aplica al hidratar: sin esta espera la captura «oscura» sale clara.
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme, { timeout: 90_000 })
      const rejectCookies = page.getByRole('button', { name: 'Rechazar', exact: true })
      if (await rejectCookies.isVisible()) await rejectCookies.click()

      await expect(page.locator('h1')).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Antes de hacerlo' })).toBeVisible()
      await expect(
        page.getByRole('heading', { name: 'Los topes, antes de mover la plata' })
      ).toBeVisible()

      const body = (await page.locator('main, body').first().textContent()) ?? ''
      expect(body).not.toMatch(/NaN|undefined/)

      const slide = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      )
      expect(slide).toBeLessThanOrEqual(1)

      mkdirSync(OUT, { recursive: true })
      await page.screenshot({ path: join(OUT, `${theme}-${width}-fold.png`) })
      await page.screenshot({ path: join(OUT, `${theme}-${width}-full.png`), fullPage: true })
    })
  }
}

test('el campo por mes acepta «2.000» y los atajos lo reescriben', async ({ page }) => {
  await page.goto(ROUTE, { waitUntil: 'domcontentloaded' })
  const field = page.getByLabel('Por mes', { exact: true })
  await expect(async () => {
    await page.getByRole('button', { name: '5.000', exact: true }).click()
    await expect(field).toHaveValue('5000', { timeout: 1000 })
  }).toPass({ timeout: 20_000 })
  await field.fill('2.000')
  await expect(page.getByRole('button', { name: '2.000', exact: true })).toHaveClass(
    /v-btn--active/
  )
})
