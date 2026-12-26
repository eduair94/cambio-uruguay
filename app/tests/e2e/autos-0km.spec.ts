import { expect, test, type Page } from '@playwright/test'
import type { CarNewModelsResponse } from '../../utils/carNewModels'
import type { CarsResponse } from '../../utils/cars'
import type {
  PublicCarListing,
  PublicCarNewPrice,
  PublicCarUsedPrice,
} from '../../utils/carsPublic'

// Used and new cars in one search (/autos-usados-uruguay and /autos-0km-uruguay) with a mocked API:
// the CI has no database, so the page is reached with a client navigation. It checks the selector
// (used, new, both), what a used car says against a new one, and that nothing scrolls sideways.
// With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) every width is captured in both
// themes.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const USED = '/autos-usados-uruguay'
const NEW = '/autos-0km-uruguay'
const WIDTHS = [360, 740, 1440]

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const car = (id: number, over: Partial<PublicCarListing> = {}): PublicCarListing => ({
  key: `ml-MLU${id}`,
  source: 'mercadolibre',
  sourceName: 'Mercado Libre',
  brand: 'Chevrolet',
  brandSlug: 'chevrolet',
  model: 'Onix',
  modelSlug: 'onix',
  marketSlug: 'chevrolet-onix',
  title: 'Chevrolet Onix 1.0 Turbo LTZ',
  year: 2026,
  km: 41_000,
  price: 14_900,
  listedPrice: null,
  currency: 'USD',
  priceUsd: 14_900,
  priceConverted: false,
  currencyInferred: false,
  transmission: 'manual',
  fuel: 'nafta',
  fuelEconomy: null,
  body: { type: 'hatchback', basis: 'advert' },
  doors: 5,
  color: 'gris',
  dimensions: null,
  size: null,
  modelFacts: null,
  safety: null,
  engine: '1.0',
  trim: 'LTZ',
  department: 'Montevideo',
  neighborhood: null,
  sellerType: 'dealer',
  dealerName: null,
  picture: `https://http2.mlstatic.com/e2e-car-${id}.jpg`,
  pictureCount: 6,
  pictures: [],
  permalink: `https://auto.mercadolibre.com.uy/MLU-${id}-auto-_JM`,
  firstSeen: '2026-12-20T12:00:00.000Z',
  lastSeen: '2026-12-23T12:00:00.000Z',
  priceDrop: null,
  flags: [],
  risks: [],
  opportunity: null,
  reference: null,
  specs: null,
  newPrice: null,
  ...over,
})
const NEW_ONIX = 19_490
/** La comparación como la guarda el job: la resta de los dos precios. */
const against = (usedUsd: number, over: Partial<PublicCarNewPrice> = {}): PublicCarNewPrice => ({
  priceUsd: NEW_ONIX,
  basis: 'model',
  year: 2026,
  adverts: 14,
  sellers: 6,
  gap: Math.round((1 - usedUsd / NEW_ONIX) * 1000) / 1000,
  gapUsd: NEW_ONIX - usedUsd,
  ...over,
})
/** Al revés: lo que piden por uno usado del mismo modelo y año. */
const USED_ONIX = 16_800
const usedPrice: PublicCarUsedPrice = {
  priceUsd: USED_ONIX,
  basis: 'model',
  year: 2026,
  adverts: 7,
  gapUsd: NEW_ONIX - USED_ONIX,
  gap: 0.138,
}
const used = [
  car(1, { newPrice: against(14_900) }),
  car(2, { price: 19_300, priceUsd: 19_300, newPrice: against(19_300, { basis: 'version' }) }),
  car(3, { price: 21_900, priceUsd: 21_900, newPrice: against(21_900) }),
  ...Array.from({ length: 6 }, (_, index) => car(index + 4)),
]
const fresh = [
  car(101, {
    title: 'Chevrolet Onix 1.0 LT 0km Entrega Inmediata Con Financiación',
    year: 2026,
    km: 0,
    condition: 'new',
    price: NEW_ONIX,
    priceUsd: NEW_ONIX,
    usedPrice,
    // Lo mismo que lleva un usado: medidas, costo de tenerlo y repuestos (docs/app/AUTOS.md).
    size: { type: 'mediano', basis: 'model' },
    ownership: {
      patente: { annualUyu: 31_950, basis: 'new', adverts: null, sellers: null },
      monthly: { soa12: 11_900, terceros12: 13_300, total12: 14_800 },
    },
    parts: {
      ease: 'facil',
      cost: 'economico',
      easeRank: 90,
      costIndex: 0.8,
      hitUyu: 21_400,
      readAt: '2026-12-22T12:00:00.000Z',
    },
  }),
  car(102, {
    title: 'Volkswagen Nivus Highline',
    brand: 'Volkswagen',
    brandSlug: 'volkswagen',
    model: 'Nivus',
    marketSlug: 'volkswagen-nivus',
    year: 2026,
    km: 0,
    condition: 'new',
    official: true,
    priceFrom: true,
    price: 31_990,
    priceUsd: 31_990,
    usedPrice: null,
  }),
  ...Array.from({ length: 6 }, (_, index) =>
    car(index + 103, { year: 2026, km: 0, condition: 'new', price: 20_990, priceUsd: 20_990 })
  ),
]
const facet = (slug: string, name: string, count: number) => ({ slug, name, count })

const list = (params: URLSearchParams): CarsResponse => {
  const estado = params.get('estado')
  const items = estado === '0km' ? fresh : estado === 'todos' ? [...used, ...fresh] : used
  return {
    generatedAt: '2026-12-23T12:00:00.000Z',
    usdUyu: 40,
    total: estado === '0km' ? 3916 : estado === 'todos' ? 23_931 : 20_015,
    page: 1,
    perPage: 24,
    items,
    facets: {
      brands: [facet('chevrolet', 'Chevrolet', 2100), facet('volkswagen', 'Volkswagen', 1900)],
      models: [facet('chevrolet-onix', 'Onix', 610)],
      departments: [facet('Montevideo', 'Montevideo', 9000)],
      sources: [facet('mercadolibre', 'Mercado Libre', 15_000)],
      bodies: [facet('hatchback', 'Hatchback', 5000)],
    },
    newCars: { listings: 3916, lastReadAt: '2026-12-23T06:11:00.000Z' },
    coverage: {
      listings: 20_015,
      lastReadAt: '2026-12-23T12:00:00.000Z',
      models: [],
      sources: [],
    },
  } as unknown as CarsResponse
}
const model = (slug: string, brand: string, name: string, fromUsd: number, gap: number | null) => ({
  slug,
  brandSlug: brand.toLowerCase(),
  brand,
  model: name,
  listings: 20,
  sellers: 8,
  fromUsd,
  fromYear: 2026,
  used:
    gap === null ? null : { year: 2026, medianUsd: Math.round(fromUsd * (1 - gap)), n: 31, gap },
})
const models: CarNewModelsResponse = {
  generatedAt: '2026-12-23T06:20:00.000Z',
  lastReadAt: '2026-12-23T06:11:00.000Z',
  listings: 3916,
  models: [
    model('chevrolet-onix', 'Chevrolet', 'Onix', 16_990, 0.18),
    model('byd-seagull', 'BYD', 'Seagull', 18_990, 0.105),
    model('fiat-strada', 'Fiat', 'Strada', 16_490, 0.01),
    model('volkswagen-nivus', 'Volkswagen', 'Nivus', 31_990, null),
    ...Array.from({ length: 14 }, (_, index) =>
      model(`marca-m${index}`, 'Marca', `Modelo ${index}`, 20_000 + index * 900, 0.2)
    ),
  ],
}

async function open(page: Page, path: string, theme: 'light' | 'dark') {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route('https://http2.mlstatic.com/**', route =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#8fa3b0"/></svg>',
    })
  )
  await page.route(
    url => url.pathname === '/api/cars',
    route => route.fulfill({ json: list(new URL(route.request().url()).searchParams) })
  )
  await page.route(
    url => url.pathname === '/api/cars/nuevos',
    route => route.fulfill({ json: models })
  )
  // A client navigation makes the mock apply to useAsyncData; the CI has no database for the SSR.
  await page.goto('/acerca', { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await expect(async () => {
    const ready = await page.evaluate(() =>
      Boolean(
        (document.querySelector('#__nuxt') as unknown as { __vue_app__?: unknown })?.__vue_app__
      )
    )
    expect(ready).toBe(true)
  }).toPass({ timeout: 60_000 })
  await page.evaluate(
    to =>
      (
        document.querySelector('#__nuxt') as unknown as {
          __vue_app__: { config: { globalProperties: { $router: { push(to: string): unknown } } } }
        }
      ).__vue_app__.config.globalProperties.$router.push(to),
    path
  )
  await expect(page.locator('.cu-listing-card').first()).toBeVisible({ timeout: 30_000 })
}

/** Nothing may be wider than the screen: neither the page nor a card, table or button group in it. */
async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const wide = [
      ...document.querySelectorAll('.cu-listing-card, table, h1, h2, .cars-states, .cars-states *'),
    ]
      .filter(node => node.getBoundingClientRect().right > width + 1)
      .map(node => node.getAttribute('class') || node.tagName)
    return { page: document.documentElement.scrollWidth - width, wide }
  })
  expect(overflow.wide).toEqual([])
  expect(overflow.page).toBeLessThanOrEqual(1)
  // El selector ocupa una sola fila: en el teléfono una segunda empujaría el primer precio.
  const rows = await page
    .getByTestId('cars-states')
    .getByRole('button')
    .evaluateAll(
      buttons => new Set(buttons.map(b => Math.round(b.getBoundingClientRect().top))).size
    )
  expect(rows).toBe(1)
}

async function shot(page: Page, name: string, fullPage = false) {
  if (!SHOTS) return
  await page.waitForTimeout(400)
  await page.screenshot({
    path: `test-results/autos-0km/${name}.png`,
    animations: 'disabled',
    fullPage,
  })
}

for (const theme of ['light', 'dark'] as const) {
  for (const width of WIDTHS) {
    test(`both pages fit at ${width} px (${theme})`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 960 ? 800 : 900 })
      await open(page, USED, theme)
      // La comparación con un 0 km va en la ficha, nunca en la tarjeta.
      await expect(page.locator('.cu-listing-card').first()).not.toContainText('que 0 km')
      await expectNoSideScroll(page)
      await shot(page, `usados-${width}-${theme}`)

      await page.getByTestId('cars-state-0km').click()
      await expect(page).toHaveURL(new RegExp(`${NEW}$`))
      await expect(page.locator('h1')).toHaveText('Autos 0 km en venta en Uruguay')
      await expect(page.getByTestId('car-new-badge').first()).toBeVisible()
      await expect(page.locator('#modelos')).toContainText('Chevrolet Onix')
      await expectNoSideScroll(page)
      await shot(page, `nuevos-${width}-${theme}`, true)
    })
  }
}

test('«Los dos» suma los 0 km al listado y conserva los filtros', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, `${USED}?brand=chevrolet`, 'light')
  const asked = page.waitForRequest(
    request =>
      request.url().includes('/api/cars?') &&
      request.url().includes('estado=todos') &&
      request.url().includes('brand=chevrolet')
  )
  await page.getByTestId('cars-state-todos').click()
  await asked
  await expect(page).toHaveURL(new RegExp(`${USED}\\?.*estado=todos`))
  await expect(page.getByTestId('car-new-badge').first()).toBeVisible()
  await shot(page, 'los-dos-1440-light')
  // Volver a usados deja la dirección de siempre.
  await page.getByTestId('cars-states').getByRole('button', { name: 'Usados' }).click()
  await expect(page).toHaveURL(new RegExp(`${USED}\\?brand=chevrolet$`))
})

for (const width of [360, 1440]) {
  test(`la vista rápida de un usado lo compara con uno 0 km (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await open(page, USED, 'light')
    // La barra del sitio no se corre al abrir un popup.
    const barButton = page.locator('.v-app-bar .v-btn:visible').last()
    const before = await barButton.boundingBox()
    await page.locator('.cu-listing-card').first().locator('.cu-stretched-link').click()
    const block = page.getByRole('dialog').getByTestId('car-new-price-block')
    await expect(block).toContainText('Contra uno 0 km')
    expect((await barButton.boundingBox())?.x).toBe(before?.x)
    await expect(block).toContainText('24 % menos que 0 km')
    await block.scrollIntoViewIfNeeded()
    await shot(page, `vista-rapida-usado-${width}`)
    // El botón deja en una sola lista los nuevos y los usados de ese año, y cierra el popup.
    await block.getByRole('link', { name: 'Comparar 0 km y usados 2026' }).click()
    await expect(page).toHaveURL(/estado=todos/)
    await expect(page).toHaveURL(/model=chevrolet-onix.*yearMin=2026.*yearMax=2026.*sort=price_asc/)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByTestId('car-new-badge').first()).toBeVisible()
  })

  test(`la vista rápida de un 0 km dice cuánto sale usado (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await open(page, NEW, 'light')
    await page.locator('.cu-listing-card').first().locator('.cu-stretched-link').click()
    const block = page.getByRole('dialog').getByTestId('car-new-price-block')
    await expect(block).toContainText('Contra uno usado')
    await expect(block).toContainText('Usado: 14 % menos')
    await block.scrollIntoViewIfNeeded()
    await shot(page, `vista-rapida-nuevo-usado-${width}`)
    await block.getByRole('link', { name: 'Comparar 0 km y usados 2026' }).click()
    await expect(page).toHaveURL(new RegExp(`${USED}\\?.*estado=todos`))
    await expect(page.locator('.cu-listing-card').first()).toBeVisible()
  })

  test(`la vista rápida de un 0 km lleva al aviso original (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await open(page, NEW, 'light')
    await page.locator('.cu-listing-card').nth(1).locator('.cu-stretched-link').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('Volkswagen Nivus Highline')
    await expect(dialog).toContainText('Desde')
    await expect(dialog.getByRole('link', { name: /Ver en Mercado Libre/ })).toHaveAttribute(
      'href',
      /auto\.mercadolibre\.com\.uy/
    )
    // Sin usados de su año lo dice, y no ofrece una comparación vacía.
    const block = dialog.getByTestId('car-new-price-block')
    await expect(block).toContainText(
      'Todavía no tenemos un precio de referencia de Volkswagen Nivus 2026 usados'
    )
    await expect(block.getByRole('link')).toHaveCount(0)
    await shot(page, `vista-rapida-nuevo-${width}`)
  })
}

for (const width of [360, 1440]) {
  test(`un 0 km lleva lo mismo que un usado: costo, repuestos, medidas y ficha (${width} px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 })
    await open(page, NEW, 'light')
    const card = page.locator('.cu-listing-card').first()
    await expect(card.getByTestId('car-monthly-cost')).toContainText('por mes')
    await expect(card.getByTestId('car-parts-line')).toBeVisible()
    await expectNoSideScroll(page)
    await shot(page, `tarjeta-nuevo-completa-${width}`)
    await card.locator('.cu-stretched-link').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByTestId('car-monthly-cost')).toBeVisible()
    await expect(dialog).toContainText('Tamaño')
    await expect(dialog.getByTestId('quick-view-detail')).toHaveAttribute(
      'href',
      '/autos-usados-uruguay/ml-MLU101'
    )
    await shot(page, `vista-rapida-nuevo-completa-${width}`)
  })
}

test('salir de un 404 no mueve nada hasta que la página nueva está lista', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  let answer = () => {}
  const held = new Promise<void>(resolve => (answer = resolve))
  await page.route(
    url => url.pathname === '/api/cars',
    async route => {
      await held
      await route.fulfill({ json: list(new URL(route.request().url()).searchParams) })
    }
  )
  await page.route(
    url => url.pathname === '/api/cars/nuevos',
    route => route.fulfill({ json: models })
  )
  await page.goto('/autos-0km-uruguayy', { waitUntil: 'load', timeout: 90_000 })
  const link = page.locator('[data-cta="not-found-suggestion"]').getByText('Autos 0 km').first()
  await expect(link).toBeVisible({ timeout: 30_000 })
  await expect(async () => {
    const ready = await page.evaluate(() =>
      Boolean(
        (document.querySelector('#__nuxt') as unknown as { __vue_app__?: unknown })?.__vue_app__
      )
    )
    expect(ready).toBe(true)
  }).toPass({ timeout: 60_000 })
  await page.waitForTimeout(1500)
  // Los títulos de alrededor del 404: relacionados, menú de la familia, vecinos del tema.
  const around = () => page.locator('#main').locator('h1, h2, h3, nav').allInnerTexts()
  const before = await around()
  const height = () => page.locator('#main').evaluate(node => (node as HTMLElement).offsetHeight)
  const tall = await height()
  await link.click()
  await expect(page).toHaveURL(new RegExp(`${NEW}$`))
  await page.waitForTimeout(1500)
  await expect(page.locator('#nf-title')).toBeVisible()
  expect(await around()).toEqual(before)
  expect(await height()).toBe(tall)
  answer()
  await expect(page.locator('h1')).toHaveText('Autos 0 km en venta en Uruguay')
  await expect(page.locator('#nf-title')).toHaveCount(0)
})
