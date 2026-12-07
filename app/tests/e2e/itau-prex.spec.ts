import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'

/**
 * /cambiar-dolares-itau-prex-uruguay. Las aserciones de carga no dependen de la pizarra del día
 * (con o sin cotización la página tiene que cargar sin NaN ni scroll horizontal). Las del plan sí
 * necesitan la pizarra de Prex: sin ella la tarjeta no se dibuja y el test se saltea diciéndolo.
 * Las capturas en claro y en oscuro quedan en test-results/itau-prex/ para mirar el aspecto desde
 * el reporte del workflow.
 */
const ROUTE = '/cambiar-dolares-itau-prex-uruguay'
const OUT = join('test-results', 'itau-prex')
const PLAN_HEADING = 'Tu plan para que llegue al instante'

/** La tarjeta del plan sólo existe con la pizarra de Prex; sin ella, el test no tiene qué mirar. */
async function planOrSkip(page: Page): Promise<void> {
  const heading = page.getByRole('heading', { name: PLAN_HEADING })
  try {
    await expect(heading).toBeVisible({ timeout: 30_000 })
  } catch {
    test.skip(true, 'Sin la pizarra de Prex la página no dibuja el plan')
  }
}

for (const direction of ['vender', 'comprar'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const width of [1440, 360]) {
      test(`carga sin NaN ni scroll horizontal (${direction}, ${theme}, ${width} px)`, async ({
        page,
      }) => {
        await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
        await page.setViewportSize({ width, height: 900 })
        const url = direction === 'comprar' ? `${ROUTE}?direccion=comprar` : ROUTE
        await page.goto(url, { waitUntil: 'domcontentloaded' })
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
        const name = `${theme}-${width}-${direction}`
        await page.screenshot({ path: join(OUT, `${name}-fold.png`) })
        await page.screenshot({ path: join(OUT, `${name}-full.png`), fullPage: true })
      })
    }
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

test('?direccion=comprar llega dibujado en comprar y el selector vuelve a vender', async ({
  page,
}) => {
  await page.goto(`${ROUTE}?direccion=comprar`, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('h1')).toContainText(/pesos/i)
  await expect(page.getByRole('heading', { name: 'Comprá los dólares en Prex' })).toBeVisible()
  await expect(async () => {
    await page.getByRole('button', { name: 'Tengo dólares', exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`${ROUTE}$`), { timeout: 1000 })
  }).toPass({ timeout: 20_000 })
  await expect(page.locator('h1')).toContainText(/dólares/i)
  await expect(page.getByRole('heading', { name: 'Vendelos en Prex' })).toBeVisible()
})

test('el plan parte US$ 2.000 en 4 de US$ 500', async ({ page }) => {
  await page.goto(ROUTE, { waitUntil: 'domcontentloaded' })
  await planOrSkip(page)
  await expect(page.getByText(/Itaú → Prex: 4 × US\$\s500/)).toBeVisible()
})

test('la llegada de la común usa el reloj del navegador', async ({ page }) => {
  // Sábado 5/12/2026 a las 15 h de Montevideo: la común llega el lunes.
  await page.clock.setFixedTime(new Date('2026-12-05T15:00:00-03:00'))
  await page.goto(ROUTE, { waitUntil: 'domcontentloaded' })
  await planOrSkip(page)
  await expect(page.getByText('el lunes 7/12', { exact: false })).toBeVisible({ timeout: 30_000 })
})
