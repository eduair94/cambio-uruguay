import { expect, test, type Page } from '@playwright/test'

// Las ofertas por producto de la segunda fuente en /descuentos-con-tarjeta-uruguay: cada nivel es
// una oferta aparte (el producto elegido decide el número), la marca sin local figura en la lista
// y no en el mapa, las opiniones van con su cantidad, y «Condiciones y reportar un error» muestra
// cada fuente por separado y manda el reporte.
//
// La API va simulada: el CI no tiene base ni salida a las fuentes. Con `TABLE_AUDIT_SHOTS=1` (la
// entrada `shots` del workflow e2e) guarda capturas a 360 y 740 px en los dos temas.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const TODAY = '2026-12-19'

test.setTimeout(150_000)

const itau = (over: Record<string, unknown> = {}) => ({
  bankId: 'itau',
  bankName: 'Itaú',
  color: '#EC7000',
  creditDescription: null,
  debitDescription: null,
  hasCredit: true,
  hasDebit: false,
  availableDays: null,
  matchedKinds: ['credit'],
  ...over,
})

const ITEMS = [
  // Sólo la segunda fuente: dos niveles de producto.
  {
    locationId: 'kingui-niveles-1',
    brandId: 'kingui-niveles',
    brandName: 'Tienda Niveles',
    categories: ['Moda'],
    keywords: [],
    rating: 4.6,
    lat: -34.9058,
    lng: -56.1913,
    source: 'kingui',
    otherBanks: [],
    banks: [
      itau({
        creditDescription: 'Hasta 25% con crédito Itaú',
        source: 'kingui',
        offerKinds: ['credit'],
      }),
    ],
  },
  // Sólo Bankos: su frase, como siempre.
  {
    locationId: 'cafe-centro',
    brandId: 'cafe',
    brandName: 'Café del Centro',
    categories: ['Restaurantes'],
    keywords: [],
    rating: 4.2,
    // Lejos del otro local: a escala de país no se agrupan en un solo pin.
    lat: -34.9623,
    lng: -54.9431,
    otherBanks: [],
    banks: [itau({ creditDescription: '10% con tarjetas de crédito Itaú' })],
  },
]

const BRAND_ONLY = [
  {
    locationId: 'kingui-brand-online',
    brandId: 'kingui-online',
    brandName: 'Tienda Online',
    categories: ['Tecnología'],
    keywords: [],
    rating: 0,
    lat: 0,
    lng: 0,
    brandOnly: true,
    source: 'kingui',
    otherBanks: [],
    banks: [
      itau({
        creditDescription: '20% con crédito Itaú',
        source: 'kingui',
        offerKinds: ['credit'],
      }),
    ],
  },
]

const offer = (over: Record<string, unknown>) => ({
  bankId: 'itau',
  kind: 'credit',
  productIds: [],
  percentage: 20,
  extra: null,
  days: null,
  daysConfirmed: true,
  endsAt: null,
  ...over,
})

const BRAND_FACTS = {
  'kingui-niveles': {
    reviews: { rating: 4.6, count: 320 },
    priceLevel: 2,
    firstSeenAt: '2026-12-12',
    offers: [
      offer({
        id: 'n~bajo~c',
        percentage: 15,
        productIds: ['itau-credito', 'itau-platinum'],
        cardLabel: 'Internacional, Visa Platinum',
        endsAt: '2026-12-22',
        cap: 'Tope de $500 por mes',
      }),
      offer({
        id: 'n~alto~c',
        percentage: 25,
        productIds: ['itau-visa-infinite', 'itau-master-black'],
        cardLabel: 'Visa Infinite, Mastercard Black',
        endsAt: '2026-12-22',
        cap: 'Tope de $500 por mes',
      }),
    ],
  },
  'kingui-online': {
    reviews: { rating: 4.9, count: 12 },
    firstSeenAt: '2026-10-23',
    offers: [offer({ id: 'o~all~c', daysConfirmed: false })],
  },
}

const PRODUCTS = [
  { id: 'itau-credito', bankId: 'itau', kind: 'credit', name: 'Internacional' },
  { id: 'itau-platinum', bankId: 'itau', kind: 'credit', name: 'Visa Platinum' },
  { id: 'itau-visa-infinite', bankId: 'itau', kind: 'credit', name: 'Visa Infinite' },
  { id: 'itau-master-black', bankId: 'itau', kind: 'credit', name: 'Mastercard Black' },
]

const SOURCES = {
  bankos: { state: 'live', generatedAt: '2026-12-19T12:00:00.000Z' },
  kingui: { state: 'ok', generatedAt: '2026-12-19T04:05:30.000Z' },
}

const DETAIL = {
  brandId: 'kingui-niveles',
  brandName: 'Tienda Niveles',
  sources: SOURCES,
  issuers: [
    {
      bankId: 'itau',
      bankName: 'Itaú',
      bankos: null,
      offers: [
        {
          id: 'n~bajo~c',
          cardLabel: 'Internacional, Visa Platinum',
          kind: 'credit',
          percentage: 15,
          extra: null,
          text: 'Hasta 25% con tarjetas de crédito Itaú',
          days: [5, 6],
          daysConfirmed: true,
          startsAt: '2026-12-01',
          endsAt: '2026-12-22',
          branchScope: null,
          scopeResolved: true,
          termsUrl: 'https://www.itau.com.uy/bases',
          conditions: ['Tope de $500 por mes', 'No acumulable con otras promociones'],
        },
        {
          id: 'n~alto~c',
          cardLabel: 'Visa Infinite, Mastercard Black',
          kind: 'credit',
          percentage: 25,
          extra: null,
          text: 'Hasta 25% con tarjetas de crédito Itaú',
          days: [5, 6],
          daysConfirmed: true,
          startsAt: '2026-12-01',
          endsAt: '2026-12-22',
          branchScope: null,
          scopeResolved: true,
          termsUrl: 'https://www.itau.com.uy/bases',
          conditions: ['Tope de $500 por mes', 'No acumulable con otras promociones'],
        },
      ],
    },
  ],
}

async function open(page: Page, theme: 'light' | 'dark' = 'light') {
  await page.addInitScript(mode => {
    localStorage.setItem('cu_theme', mode)
    if (!localStorage.getItem('bankos_cards_v1')) {
      localStorage.setItem('bankos_cards_v1', JSON.stringify(['itau_credit']))
    }
  }, theme)
  await page.route('**/api/bankos/discounts?**', route =>
    route.fulfill({
      json: {
        source: 'live',
        generatedAt: '2026-12-19T12:00:00.000Z',
        banks: ['itau'],
        brandsCount: 3,
        locationsCount: ITEMS.length,
        items: ITEMS,
        sources: SOURCES,
        brandOnly: BRAND_ONLY,
        brandFacts: BRAND_FACTS,
        products: PRODUCTS,
        today: TODAY,
      },
    })
  )
  await page.route('**/api/bankos/brand-info', route => route.fulfill({ json: {} }))
  await page.route('**/api/bankos/offers/**', route => route.fulfill({ json: DETAIL }))
  await page.goto('/descuentos-con-tarjeta-uruguay')
  await expect(page.locator('.comercios-lista .v-list-item')).toHaveCount(3, { timeout: 60_000 })
}

const row = (page: Page, name: string) =>
  page.locator('.comercios-lista .v-list-item', { hasText: name })

/**
 * Las opciones de producto de una tarjeta. Con tarjetas guardadas el selector arranca plegado y
 * las opciones van a pedido: el aviso «Decinos cuál tenés…» las abre con su botón «Elegir».
 */
async function productsOf(page: Page, card: string) {
  await page.getByRole('button', { name: 'Elegir', exact: true }).click()
  const products = page.getByRole('group', { name: `Cuál ${card} tenés` })
  await expect(products).toBeVisible()
  return products
}

const noSidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)

test('each product level is its own offer, and a brand without a store stays off the map', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page)

  const levels = row(page, 'Tienda Niveles')
  // Sin producto elegido: el techo, nunca el máximo como si fuera de todas.
  await expect(levels.locator('.comercio-pct__value')).toHaveText('hasta 25%')
  // Opiniones con su cantidad, nivel de precio, marca nueva, vigencia y tope.
  await expect(levels.locator('.comercio-reviews')).toContainText('4,6 (320)')
  await expect(levels).toContainText('$$')
  await expect(levels).toContainText('Nuevo')
  await expect(levels).toContainText('Termina en 3 días')
  await expect(levels).toContainText('Tope de $500 por mes')

  // El producto elegido decide el número: su nivel, no el más alto.
  const products = await productsOf(page, 'Itaú Crédito')
  await products.getByRole('button', { name: 'Platinum', exact: true }).click()
  await expect(levels.locator('.comercio-pct__value')).toHaveText('15%')
  await products.getByRole('button', { name: 'Black', exact: true }).click()
  await expect(levels.locator('.comercio-pct__value')).toHaveText('25%')
  // La frase de Bankos de otro comercio no cambia.
  await expect(row(page, 'Café del Centro').locator('.comercio-pct__value')).toHaveText('10%')

  // La marca sin local: en la lista, dicho, sin enlace a un local y sin pin.
  const online = row(page, 'Tienda Online')
  await expect(online).toContainText('Sin local en el mapa')
  await expect(online).toContainText('No confirma qué días rige')
  await expect(online.locator('.comercio-link')).toHaveCount(0)
  await expect(page.locator('.locations-map .map-pill__text')).toHaveCount(2, { timeout: 30_000 })

  // «Más opiniones» ordena por cantidad; el puntaje pesado no deja ganar a 12 opiniones de 4,9.
  const sort = page
    .locator('.v-select', { has: page.getByRole('combobox', { name: 'Ordenar' }) })
    .locator('.v-field')
  await sort.click()
  await page.getByRole('option', { name: 'Más opiniones' }).click()
  await expect(page.locator('.comercios-lista .v-list-item').first()).toContainText(
    'Tienda Niveles'
  )
  await sort.click()
  await page.getByRole('option', { name: 'Mejor valorados (con opiniones)' }).click()
  await expect(page.locator('.comercios-lista .v-list-item').first()).toContainText(
    'Tienda Niveles'
  )
  if (SHOTS) await page.screenshot({ path: test.info().outputPath('offers-desktop-light.png') })

  // Condiciones: cada oferta con su fuente, sus días, su vigencia y las bases del banco.
  await levels.getByRole('button', { name: 'Condiciones y reportar un error' }).click()
  const dialog = page.getByRole('dialog', { name: /^Condiciones:/ })
  await expect(dialog).toContainText('Condiciones: Tienda Niveles')
  await expect(dialog).toContainText('No acumulable con otras promociones')
  await expect(dialog).toContainText('Solo viernes y sábados')
  await expect(dialog).toContainText('Hasta el 22 de diciembre')
  await expect(dialog).toContainText('Fuente: Tengui (leído el 19 de diciembre)')
  // Las dos ofertas de Itaú comparten bases: un solo enlace arriba, no el mismo en cada una.
  const bases = dialog.getByRole('link', { name: 'Ver las bases en el sitio de Itaú' })
  await expect(bases).toHaveCount(1)
  await expect(bases).toHaveAttribute('href', 'https://www.itau.com.uy/bases')
  await expect(dialog.getByRole('link', { name: 'Ver bases en el sitio de Itaú' })).toHaveCount(0)
  await expect(dialog.locator('.offer-conditions__offer--mine')).toContainText('25%')
  if (SHOTS) await page.screenshot({ path: test.info().outputPath('offers-dialog-light.png') })

  // Reportar un error: manda la marca, el emisor y la oferta junto con la nota.
  let sent: Record<string, unknown> | null = null
  await page.route('**/api/site-feedback', async route => {
    sent = route.request().postDataJSON()
    await route.fulfill({ json: { ok: true } })
  })
  await dialog.getByRole('button', { name: 'Reportar un error' }).click()
  await dialog.getByLabel('¿Qué está mal?').fill('El descuento ya no existe')
  await dialog.getByRole('button', { name: 'Enviar' }).click()
  await expect(dialog).toContainText('Gracias. Lo revisamos contra la fuente')
  expect(sent).toMatchObject({ kind: 'bug', path: '/descuentos-con-tarjeta-uruguay' })
  expect(String(sent!.message)).toContain(
    'Tienda Niveles (kingui-niveles) · Itaú · oferta n~alto~c'
  )
  expect(String(sent!.message)).toContain('El descuento ya no existe')
})

for (const [width, theme] of [
  [360, 'dark'],
  [360, 'light'],
  [740, 'dark'],
  [740, 'light'],
] as const) {
  test(`${width} px ${theme}: the list and the conditions fit without sideways scroll`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 })
    await open(page, theme)
    expect(await noSidewaysScroll(page)).toBe(false)
    await page.locator('.view-toggle').getByRole('button', { name: /Lista/ }).click()
    const levels = row(page, 'Tienda Niveles')
    await expect(levels.locator('.comercio-pct__value')).toHaveText('hasta 25%')
    await expect(row(page, 'Tienda Online')).toContainText('Sin local en el mapa')
    expect(await noSidewaysScroll(page)).toBe(false)
    if (SHOTS) {
      await levels.scrollIntoViewIfNeeded()
      await page.screenshot({ path: test.info().outputPath(`offers-${width}-${theme}-list.png`) })
    }
    await levels.getByRole('button', { name: 'Condiciones y reportar un error' }).click()
    const dialog = page.getByRole('dialog', { name: /^Condiciones:/ })
    await expect(dialog).toContainText('No acumulable con otras promociones')
    expect(await noSidewaysScroll(page)).toBe(false)
    if (SHOTS) {
      await page.waitForTimeout(400)
      await page.screenshot({ path: test.info().outputPath(`offers-${width}-${theme}-dialog.png`) })
    }
  })
}
