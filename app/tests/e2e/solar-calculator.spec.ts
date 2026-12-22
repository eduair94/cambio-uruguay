import { expect, test, type Page } from '@playwright/test'

// La calculadora de paneles solares en el navegador: que hidrate limpia, que diga que no cuando no
// conviene, que el enlace copiado vuelva a la misma cuenta y que nada desborde a 390 px. Las cifras
// las cubren tests/unit/solarCalculator.test.ts y solarForm.test.ts; acá se eligen consumos lejos
// de los cortes para que la cotización del día no cambie el veredicto. Con `TABLE_AUDIT_SHOTS=1`
// (la entrada `shots` del workflow e2e) guarda capturas en los dos temas.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const PATH = '/herramientas/calculadora-paneles-solares'
const DESKTOP = { width: 1440, height: 900 }
const PHONE = { width: 390, height: 844 }

const verdict = (page: Page) => page.getByTestId('solar-veredicto')
const numbers = (page: Page) => page.getByTestId('solar-numeros')
const kwh = (page: Page) => page.getByTestId('solar-kwh').locator('input')

async function open(page: Page, theme: 'light' | 'dark' = 'light', query = '') {
  await page.addInitScript(mode => {
    localStorage.setItem('cu_theme', mode)
  }, theme)
  await page.goto(`${PATH}${query}`)
  // Los gráficos son sólo de cliente: cuando está el dibujo, la página ya hidrató.
  await expect(page.locator('.solar-chart canvas').first()).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
  await expect(page.getByTestId('boot-veil')).toBeHidden()
  const reject = page.getByRole('button', { name: 'Rechazar', exact: true })
  if (await reject.isVisible()) await reject.click()
}

async function setKwh(page: Page, value: string) {
  await kwh(page).fill(value)
  await kwh(page).blur()
}

/** Lo que se sale del ancho de la página. No cuentan dos cosas que su propio marco recorta y nadie ve:
 *  la barra de carga que Vuetify deja escondida en cada campo y el encabezado de una tabla apilada,
 *  que en el teléfono queda sólo para el lector de pantalla. */
const overflowing = (page: Page) =>
  page.evaluate(() => {
    const width = document.documentElement.clientWidth
    if (document.documentElement.scrollWidth > width + 1) return ['la página se desliza de costado']
    return [...document.querySelectorAll('main .v-card *')]
      .filter(el => {
        if (el.closest('.v-progress-linear, .cu-mobile-cards thead')) return false
        const box = el.getBoundingClientRect()
        return box.width > 0 && (box.right > width + 1 || box.left < -1)
      })
      .slice(0, 5)
      .map(el => `${el.tagName}.${el.getAttribute('class') ?? ''}`)
  })

test('con poco consumo dice que no te conviene, y con mucho que sí', async ({ page }) => {
  await open(page)
  await setKwh(page, '200')
  await expect(verdict(page)).toContainText('No te conviene')
  await setKwh(page, '1200')
  await expect(verdict(page)).toContainText('Te conviene')
  await expect(numbers(page)).toContainText('Ahorro por mes')
})

test('con el teclado: en cuotas muestra la cuota al lado del ahorro', async ({ page }) => {
  await open(page)
  await expect(numbers(page)).not.toContainText('Cuota por mes')
  await page.getByRole('button', { name: 'En cuotas' }).focus()
  await page.keyboard.press('Enter')
  await expect(numbers(page)).toContainText('Cuota por mes')
})

test('el enlace copiado vuelve a la misma cuenta y no lleva el importe', async ({ page }) => {
  await open(page)
  await setKwh(page, '640')
  await page.getByRole('button', { name: 'En cuotas' }).click()
  const before = (await numbers(page).textContent()) ?? ''
  expect(before).toContain('Cuota por mes')
  await page.getByRole('button', { name: 'Copiar enlace con estos datos' }).click()
  await expect(page).toHaveURL(/[?&]kwh=640/)
  await page.reload()
  await expect(kwh(page)).toHaveValue('640')
  await expect(numbers(page)).toHaveText(before)

  await page.getByRole('button', { name: 'Sé cuánto pago' }).click()
  await page.getByTestId('solar-importe').locator('input').fill('7431')
  await page.getByRole('button', { name: 'Copiar enlace con estos datos' }).click()
  await expect(page).not.toHaveURL(/7431/)
})

for (const [device, viewport] of [
  ['escritorio', DESKTOP],
  ['telefono', PHONE],
] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`${device}, tema ${theme}: hidrata sin errores y entra en el ancho`, async ({
      page,
    }, info) => {
      const errors: string[] = []
      page.on('pageerror', error => errors.push(error.message))
      page.on('console', message => {
        if (/hydration/i.test(message.text())) errors.push(message.text())
      })
      await page.setViewportSize(viewport)
      await open(page, theme)
      const shot = async (name: string) => {
        if (!SHOTS) return
        await page.screenshot({
          path: info.outputPath(`${device}-${theme}-${name}.png`),
          fullPage: true,
          animations: 'disabled',
        })
      }
      expect(await overflowing(page)).toEqual([])
      await shot('inicio')

      // El peor caso de ancho: préstamo, «Afinar» abierto y las tablas de los gráficos desplegadas.
      await page.getByRole('button', { name: 'En cuotas' }).click()
      for (const name of [/^Afinar/, /^Ver los números por mes/, /^Ver los números por año/]) {
        await page.getByRole('button', { name }).click()
      }
      await expect(page.getByTestId('solar-paneles')).toBeVisible()
      expect(await overflowing(page)).toEqual([])
      await shot('abierto')

      await page.getByRole('button', { name: 'Al contado' }).click()
      await setKwh(page, '1200')
      await expect(verdict(page)).toContainText('Te conviene')
      await shot('conviene')
      await setKwh(page, '200')
      await expect(verdict(page)).toContainText('No te conviene')
      await shot('no-conviene')
      expect(errors).toEqual([])
    })
  }
}
