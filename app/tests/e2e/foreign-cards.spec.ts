import { expect, test, type Page } from '@playwright/test'

// /descuentos-tarjetas-extranjeras-uruguay: el IVA cero de temporada y los descuentos de bancos
// para tarjetas emitidas fuera de Uruguay.
//
// El CI no tiene base: la carga directa prueba que la página se sostiene sin la lista (la norma
// sigue ahí y el hueco se dice). La lista se prueba llegando por navegación de cliente desde la
// guía de IVA, con la API simulada. Con `TABLE_AUDIT_SHOTS=1` (la entrada `shots` del workflow
// e2e) guarda capturas a 360 y 740 px en los dos temas.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const PATH = '/descuentos-tarjetas-extranjeras-uruguay'

test.setTimeout(150_000)

const offer = (over: Record<string, unknown> = {}) => ({
  id: 'scotia:a',
  bankId: 'scotia',
  productIds: ['scotia-extranjera'],
  percentage: 30,
  text: '30% de descuento en tarjetas seleccionadas.',
  days: [1, 2, 3, 4, 5, 6, 7],
  startsAt: '2026-12-15',
  endsAt: '2027-03-31',
  scope: null,
  ...over,
})

const DATA = {
  state: 'ok',
  generatedAt: '2026-12-19T09:30:00.000Z',
  today: '2026-12-19',
  products: [
    {
      id: 'scotia-extranjera',
      bankId: 'scotia',
      label: 'Tarjetas seleccionadas',
      countries: ['Chile', 'Perú', 'México'],
    },
  ],
  merchants: [
    {
      id: 'm1',
      name: 'Parador Uno',
      kind: 'Parrilla',
      departments: ['Maldonado'],
      places: [
        { address: 'Rambla Claudio Williman, parada 5, Punta del Este', department: 'Maldonado' },
      ],
      offers: [offer()],
      best: 30,
    },
    {
      id: 'm2',
      name: 'Cadena Grande',
      kind: 'Restaurantes',
      departments: ['Maldonado'],
      places: [{ address: 'Av. Gorlero 123, Punta del Este', department: 'Maldonado' }],
      offers: [offer({ id: 'scotia:b', scope: 'Punta del Este', endsAt: null })],
      best: 30,
    },
    {
      id: 'm3',
      name: 'Bodegón Sin Local',
      kind: null,
      departments: ['Montevideo'],
      places: [],
      offers: [offer({ id: 'scotia:c', days: null, percentage: 20 })],
      best: 20,
    },
  ],
}

const noSidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)

/** Llega por el enlace de la guía de IVA: la lista se pide en el navegador, donde se simula. */
async function openWithData(page: Page, theme: 'light' | 'dark' = 'light') {
  await page.addInitScript(mode => localStorage.setItem('cu_theme', mode), theme)
  await page.route('**/api/bankos/foreign-cards', route => route.fulfill({ json: DATA }))
  await page.goto('/descuento-de-iva-con-tarjeta-uruguay')
  await page.getByRole('link', { name: 'beneficios para tarjetas extranjeras' }).click()
  await expect(page).toHaveURL(new RegExp(`${PATH}$`))
  await expect(page.getByTestId('foreign-merchants')).toContainText('Parador Uno', {
    timeout: 60_000,
  })
}

test('holds without the merchant list: the decree stays and the gap is said', async ({ page }) => {
  const response = await page.goto(PATH)
  expect(response?.status()).toBe(200)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Descuentos con tarjetas extranjeras en Uruguay'
  )
  await expect(page.getByTestId('foreign-vat-status')).toContainText('Decreto')
  await expect(page.getByRole('link', { name: 'Decreto 279/024' })).toHaveAttribute(
    'href',
    'https://www.impo.com.uy/bases/decretos/279-2024'
  )
  await expect(page.getByTestId('foreign-empty')).toBeVisible()
  await expect(page.getByTestId('foreign-merchants')).toHaveCount(0)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    `https://cambio-uruguay.com${PATH}`
  )
})

test('lists each offer with its days, place and validity, and says what the source omits', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await openWithData(page)
  const table = page.getByTestId('foreign-merchants')
  await expect(page.getByTestId('foreign-empty')).toHaveCount(0)

  const first = table.locator('tbody tr', { hasText: 'Parador Uno' })
  await expect(first).toContainText('Parrilla')
  await expect(first).toContainText('30 %')
  await expect(first).toContainText('Todos los días')
  await expect(first).toContainText('Hasta el 31 de marzo de 2027')

  const scoped = table.locator('tbody tr', { hasText: 'Cadena Grande' })
  await expect(scoped).toContainText('Punta del Este')
  await expect(scoped).toContainText('Sin fecha de fin publicada')

  const bare = table.locator('tbody tr', { hasText: 'Bodegón Sin Local' })
  await expect(bare).toContainText('Sin local publicado')
  await expect(bare).toContainText('No confirma qué días rige')
  await expect(bare).toContainText('20 %')

  await expect(page.getByText('Lista leída de')).toContainText('el 19 de diciembre de 2026')
  if (SHOTS) {
    await table.scrollIntoViewIfNeeded()
    await page.screenshot({ path: test.info().outputPath('foreign-desktop-light.png') })
  }
})

for (const [width, theme] of [
  [360, 'dark'],
  [360, 'light'],
  [740, 'dark'],
  [740, 'light'],
] as const) {
  test(`${width} px ${theme}: the page and its table fit without sideways scroll`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 })
    await openWithData(page, theme)
    expect(await noSidewaysScroll(page)).toBe(false)
    const table = page.getByTestId('foreign-merchants')
    await expect(table).toContainText('Bodegón Sin Local')
    if (SHOTS) {
      await page.waitForTimeout(400)
      await page.screenshot({ path: test.info().outputPath(`foreign-${width}-${theme}-top.png`) })
      await table.scrollIntoViewIfNeeded()
      await page.waitForTimeout(400)
      await page.screenshot({ path: test.info().outputPath(`foreign-${width}-${theme}-table.png`) })
      await page.screenshot({
        path: test.info().outputPath(`foreign-${width}-${theme}-full.png`),
        fullPage: true,
      })
    }
    expect(await noSidewaysScroll(page)).toBe(false)
  })
}
