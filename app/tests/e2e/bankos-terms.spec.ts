import { expect, test, type Page } from '@playwright/test'

// Tope y fecha de fin en /descuentos-con-tarjeta-uruguay: la fila del comercio lleva la línea del
// banco cuando el banco la publica, el globo del mapa cita su frase y enlaza su página, y un
// comercio del que el banco no dice nada no lleva línea (la ausencia no se rellena).
//
// La API va simulada: el CI no tiene base. Con `TABLE_AUDIT_SHOTS=1` guarda capturas.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'

test.setTimeout(150_000)

// Una fecha de fin del año que viene: la etiqueta lleva el año y no depende del día de la corrida.
const NEXT_YEAR = new Date().getFullYear() + 1
const SOURCE = 'https://www.scotiabank.com.uy/Personas/Tarjetas/Beneficios/default'
const CAP_TEXT = 'Tope de compra $10.000 por mes y por cuenta.'

const scotia = {
  bankId: 'scotiabank',
  bankName: 'Scotiabank',
  color: '#EC111A',
  creditDescription: '20% con Tarjetas de Crédito de Scotiabank',
  debitDescription: null,
  hasCredit: true,
  hasDebit: false,
  availableDays: null,
  matchedKinds: ['credit'],
}
const store = (id: string, name: string, lat: number, lng: number) => ({
  locationId: id,
  brandId: id,
  brandName: name,
  categories: ['Restaurantes'],
  keywords: [],
  rating: 4.6,
  lat,
  lng,
  banks: [scotia],
  otherBanks: [],
})
const ITEMS = [
  store('cafe-centro', 'Café del Centro', -34.9058, -56.1913),
  store('parrilla-este', 'Parrilla del Este', -34.9623, -54.9431),
]

const TERMS = {
  generatedAt: new Date().toISOString(),
  terms: {
    scotiabank: {
      'cafe-centro': {
        until: `${NEXT_YEAR}-06-30`,
        days: null,
        capText: CAP_TEXT,
        capAmount: 10000,
        capCurrency: 'UYU',
        capKind: 'purchase',
        capPer: 'por mes y por cuenta',
        noCap: false,
        sourceUrl: SOURCE,
        checkedOn: new Date().toISOString().slice(0, 10),
      },
    },
  },
}

async function open(page: Page, theme: 'light' | 'dark' = 'light') {
  await page.addInitScript(mode => {
    localStorage.setItem('cu_theme', mode)
    localStorage.setItem('bankos_cards_v1', JSON.stringify(['scotiabank_credit']))
  }, theme)
  await page.route('**/api/bankos/discounts?**', route =>
    route.fulfill({
      json: {
        source: 'live',
        generatedAt: new Date().toISOString(),
        banks: ['scotiabank'],
        brandsCount: ITEMS.length,
        locationsCount: ITEMS.length,
        items: ITEMS,
      },
    })
  )
  await page.route('**/api/bankos/brand-info', route => route.fulfill({ json: {} }))
  await page.route('**/api/bankos/terms', route => route.fulfill({ json: TERMS }))
  await page.goto('/descuentos-con-tarjeta-uruguay')
  await expect(page.locator('.comercios-lista .v-list-item')).toHaveCount(2, { timeout: 60_000 })
}

const row = (page: Page, name: string) =>
  page.locator('.comercios-lista .v-list-item', { hasText: name })

test('the row and the map bubble carry the bank cap and end date, and only where the bank publishes them', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page)

  const line = `Tope de compra $ 10.000 por mes y por cuenta · hasta el 30 de junio de ${NEXT_YEAR}`
  await expect(row(page, 'Café del Centro').locator('.bank-terms')).toHaveText(line)
  // El banco no publica nada de este comercio: sin línea, no «sin tope».
  await expect(row(page, 'Parrilla del Este').locator('.bank-terms')).toHaveCount(0)

  // El globo cita la frase del banco y enlaza la página donde la publica.
  // En el nombre: el centro de la fila cae sobre el enlace a la página del local.
  await row(page, 'Café del Centro').locator('.comercio-name').click()
  const bubble = page.locator('.leaflet-popup-content')
  await expect(bubble).toContainText(CAP_TEXT, { timeout: 20_000 })
  await expect(bubble).toContainText(`Vigente hasta el 30 de junio de ${NEXT_YEAR}`)
  await expect(bubble.getByRole('link', { name: 'Según Scotiabank' })).toHaveAttribute(
    'href',
    SOURCE
  )
  if (SHOTS) await page.screenshot({ path: test.info().outputPath('terms-desktop-light.png') })
})

test('phone: the cap line wraps inside the row, without sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await open(page, 'dark')
  await page.locator('.view-toggle').getByRole('button', { name: /Lista/ }).click()
  const note = row(page, 'Café del Centro').locator('.bank-terms')
  await expect(note).toBeVisible()
  await note.scrollIntoViewIfNeeded()
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  )
  expect(overflow).toBeLessThanOrEqual(1)
  if (SHOTS) await page.screenshot({ path: test.info().outputPath('terms-phone-dark.png') })
})
