import { createHash } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'

// La calculadora de paneles solares en el navegador: que hidrate limpia, que diga que no cuando no
// conviene, que el enlace copiado vuelva a la misma cuenta y que nada desborde a 360 px. Las cifras
// las cubren tests/unit/solarCalculator.test.ts y solarForm.test.ts; acá se eligen consumos lejos
// de los cortes para que la cotización del día no cambie el veredicto. Con `TABLE_AUDIT_SHOTS=1`
// (la entrada `shots` del workflow e2e) guarda capturas en los dos temas.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const PATH = '/herramientas/calculadora-paneles-solares'
const DESKTOP = { width: 1440, height: 900 }
const PHONE = { width: 390, height: 844 }
/** El teléfono más angosto que se cuida. */
const SMALL_PHONE = { width: 360, height: 780 }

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

async function setPrice(page: Page, value: string) {
  const field = page.getByTestId('solar-precio').locator('input')
  await field.fill(value)
  await field.blur()
}

/** Lo que se sale de la página o de su tarjeta (que lo recorta, así que la página sola no lo nota). No cuentan dos cosas que su propio marco recorta y nadie ve:
 *  la barra de carga que Vuetify deja escondida en cada campo y el encabezado de una tabla apilada,
 *  que en el teléfono queda sólo para el lector de pantalla. */
const overflowing = (page: Page) =>
  page.evaluate(() => {
    const width = document.documentElement.clientWidth
    if (document.documentElement.scrollWidth > width + 1) return ['la página se desliza de costado']
    const slid = [...document.querySelectorAll('main .v-card')].filter(
      card => card.scrollLeft !== 0
    )
    if (slid.length) return ['una tarjeta quedó corrida de costado']
    return [...document.querySelectorAll('main .v-card *')]
      .filter(el => {
        if (el.closest('.v-progress-linear, .cu-mobile-cards thead')) return false
        const box = el.getBoundingClientRect()
        const card = el.parentElement!.closest('.v-card')!.getBoundingClientRect()
        return box.width > 0 && (box.right > card.right + 1 || box.left < card.left - 1)
      })
      .slice(0, 5)
      .map(el => `${el.tagName}.${el.getAttribute('class') ?? ''}`)
  })

test('con poco consumo dice que no te conviene; con mucho y buen presupuesto, que sí', async ({
  page,
}) => {
  await open(page)
  await setKwh(page, '200')
  await expect(verdict(page)).toContainText('No te conviene')
  await setKwh(page, '900')
  await page.getByRole('button', { name: /^Afinar/ }).click()
  await setPrice(page, '7500')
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

test('la factura leída completa el formulario y deja corregirlo', async ({ page }, info) => {
  // La respuesta del lector va simulada, con números inventados: leer de verdad gasta IA y lo cubren
  // los tests del lector. Acá se prueba el viaje desde el archivo hasta la cuenta.
  const salt = 'e2e'
  await page.route('**/api/pow/challenge', route =>
    route.fulfill({
      json: {
        algorithm: 'SHA-256',
        challenge: createHash('sha256').update(`${salt}1`).digest('hex'),
        maxnumber: 1,
        salt,
        signature: 'e2e',
      },
    })
  )
  let sent = 0
  await page.route('**/api/solar/factura', route => {
    sent++
    return route.fulfill({
      json: {
        status: 'ok',
        reading: {
          tariff: 'doble',
          contractedKw: 5.7,
          periodFrom: '2026-11-01',
          periodTo: '2026-12-01',
          kwhTotal: 480,
          kwhPeak: 96,
          kwhFlat: 384,
          kwhValley: null,
          totalUyu: null,
          monthlyKwh: [],
        },
      },
    })
  })
  await page.setViewportSize(PHONE)
  await open(page)
  const button = page.getByRole('button', { name: 'Usar mi factura de UTE' })
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await button.click()
  const bill = page.locator('.ute-bill')
  await bill.locator('input[type="file"]').setInputFiles({
    name: 'factura.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 prueba'),
  })
  await expect(bill).toContainText('PDF listo')
  await bill.getByRole('button', { name: 'Leer la factura' }).click()
  await expect(bill).toContainText('Revis', { timeout: 30_000 })
  expect(sent).toBe(1)
  if (SHOTS) await page.screenshot({ path: info.outputPath('factura-leida.png'), fullPage: true })
  await bill.getByRole('button', { name: 'Usar estos datos' }).click()
  await expect(bill).toContainText('Listo: la cuenta usa estos datos')

  await expect(kwh(page)).toHaveValue('480')
  await expect(verdict(page)).toContainText('480 kWh')
  await page.getByRole('button', { name: /^Afinar/ }).click()
  await expect(page.getByLabel('Potencia contratada').last()).toHaveValue('5.7')
  // La ayuda «De tu factura» reemplaza a la de siempre; no se suma.
  await expect(page.getByText('Si nunca pediste el cambio, tenés la Simple.')).toHaveCount(0)
  await expect(page.getByText('También está en la factura.')).toHaveCount(0)
  expect(await overflowing(page)).toEqual([])
  if (SHOTS) {
    await page.screenshot({
      path: info.outputPath('factura-usada.png'),
      fullPage: true,
      animations: 'disabled',
    })
  }

  await setKwh(page, '900')
  await expect(verdict(page)).toContainText('900 kWh')
})

for (const [device, viewport] of [
  ['escritorio', DESKTOP],
  ['telefono', PHONE],
  ['telefono-chico', SMALL_PHONE],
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
      await setKwh(page, '900')
      await setPrice(page, '7500')
      await expect(verdict(page)).toContainText('Te conviene')
      await shot('conviene')
      await setPrice(page, '')
      await setKwh(page, '200')
      await expect(verdict(page)).toContainText('No te conviene')
      await shot('no-conviene')
      expect(errors).toEqual([])
    })
  }
}

// Las dos páginas que enlazan para acá: se abren de verdad, porque un enlace mal armado las tira
// enteras (la de la factura contestó 500 por un `localePath` sin declarar).
for (const from of ['/factura-de-ute-uruguay', '/paneles-solares-uruguay']) {
  test(`${from} abre y lleva a la calculadora`, async ({ page }, info) => {
    const response = await page.goto(from)
    expect(response?.status()).toBe(200)
    await expect(page.getByTestId('boot-veil')).toBeHidden()
    const link = page.locator(`main a[href$="${PATH}"]`).first()
    await expect(link).toBeVisible()
    if (SHOTS) {
      await link.scrollIntoViewIfNeeded()
      await page.screenshot({ path: info.outputPath(`enlace${from.replaceAll('/', '-')}.png`) })
    }
    await link.click()
    await expect(page).toHaveURL(new RegExp(`${PATH}$`))
    await expect(verdict(page)).toBeVisible()
  })
}
