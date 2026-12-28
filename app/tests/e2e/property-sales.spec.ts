import { expect, test, type Page } from '@playwright/test'
import {
  rentFigures,
  type PropertySaleRentability,
  type PublicYieldSnapshot,
  type RentalDeal,
  type RentComparable,
} from '../../utils/propertyRentability'
import {
  normalizePropertySalesQuery,
  propertySaleRentSort,
  type PropertySaleListing,
  type PropertySalesQuery,
  type PropertySalesResponse,
} from '../../utils/propertySales'
import { expectSteadyToggle } from './support/controlBox'
import { siteBarsSettled } from './support/siteBars'

// With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) the rent lens is also
// captured in both themes, so a change to it can be looked at before it is merged.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'

test.setTimeout(120000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

for (const [prefix, title] of [
  ['', 'Este aviso ya no está disponible'],
  ['/en', 'This advert is no longer available'],
  ['/pt', 'Este anúncio não está mais disponível'],
] as const) {
  test(`SSR unavailable sale advert ${prefix || 'es'} returns rendered 404 without a database`, async ({
    request,
  }) => {
    // Invalid keys are handled inside useAsyncData, so the real SSR wrapper must still render.
    const response = await request.get(`${prefix}/venta-viviendas-uruguay/not-a-valid-advert`)
    expect(response.status()).toBe(404)
    expect(response.headers()['cache-control']).toContain('no-store')
    const html = await response.text()
    expect(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1]).toContain(title)
    expect(html).toMatch(/<meta\b[^>]+name="robots"[^>]*content="noindex/)
    expect(html).not.toContain('"@type":"RealEstateListing"')
  })
}
const image = 'https://images.infocasas.com.uy/test-sale-photo.jpg'
// What each fixture advert would rent for (docs/app/PROPERTY_YIELD.md), uneven on purpose: six
// adverts have a year-round estimate and three a season one, and in both the order by percentage
// starts with a different advert than the order by dollars.
const MONTHLY_RENT_USD = [700, 950, 620, 880, 760, 1010, null, null]
const JANUARY_RENT_USD = [4500, 4700, null, null, null, null, 5200, null]
// Two are an opportunity to rent out: one by the lowest rent of its range, one by its tenant's.
const DEALS: Record<number, RentalDeal> = {
  1: {
    score: 4.6,
    rentUsd: 870,
    basis: 'lowest',
    zonePct: 3.9,
    zoneN: 41,
    zoneScope: 'barrio',
    priceGapPct: 27,
    warnings: ['price_far_below', 'expenses_unknown', 'summer_market'],
  },
  3: {
    score: 4.2,
    rentUsd: 850,
    basis: 'declared',
    zonePct: 3.9,
    zoneN: 41,
    zoneScope: 'departamento',
    priceGapPct: 1,
    warnings: ['tenant_inside'],
  },
}
function rentability(index: number, priceUsd: number): PropertySaleRentability | null {
  const rentUsd = MONTHLY_RENT_USD[index] ?? null
  const januaryUsd = JANUARY_RENT_USD[index] ?? null
  if (rentUsd === null && januaryUsd === null) return null
  const pct = (usd: number) => Math.round((usd / priceUsd) * 1000) / 10
  return {
    priceUsd,
    usdUyu: 40,
    annual:
      rentUsd === null
        ? null
        : {
            rentUsd,
            lowUsd: rentUsd - 80,
            highUsd: rentUsd + 90,
            n: 14,
            scope: 'barrio',
            errorPct: 9.4,
            declaredRentUsd: index === 3 ? 850 : null,
            summerMarket: false,
            grossPct: pct(rentUsd * 12),
            netPct: pct(rentUsd * 8),
          },
    season:
      januaryUsd === null
        ? null
        : {
            januaryUsd,
            q25Usd: januaryUsd - 600,
            q75Usd: januaryUsd + 700,
            n: 9,
            scope: 'localidad',
            januaryPct: pct(januaryUsd),
            januaries: Math.round(priceUsd / januaryUsd),
            februaryUsd: null,
            reveillonUsd: null,
          },
    pricePosition: index === 1 ? 'below' : index === 2 ? 'premium' : null,
    deal: DEALS[index] ?? null,
  }
}
const properties: PropertySaleListing[] = Array.from({ length: 8 }, (_, index) => ({
  key: `infocasas-${990000001 + index}`,
  id: `sale:infocasas:${990000001 + index}`,
  operation: 'sale',
  source: 'infocasas',
  listingId: String(990000001 + index),
  url: `https://www.infocasas.com.uy/aviso-de-prueba/${990000001 + index}`,
  title: `Apartamento de prueba ${index + 1} con terraza en Cordón`,
  description:
    'Descripción de prueba del anunciante. Apartamento con dos dormitorios, un baño y terraza. Cocina definida, orientación norte y gastos comunes informados por separado. Consultar disponibilidad y costos de compra con el anunciante.',
  images: [image, image.replace('photo', 'second')],
  image,
  sellerName: `Anunciante de prueba ${index + 1}`,
  department: 'Montevideo',
  locality: 'Montevideo',
  neighborhood: 'Cordón',
  propertyType: 'apartamento',
  bedrooms: 2,
  bathrooms: 1,
  parkingSpaces: null,
  price: { amount: 150000 + index * 5000, currency: 'USD' },
  expenses: index === 1 ? null : { amount: 4200, currency: 'UYU' },
  areas: { built: 60, total: 70, land: null, terrace: 10, reported: null },
  amenities: ['Terraza', 'Ascensor'],
  furnished: null,
  conditions: index === 0 ? ['optional_parking'] : [],
  geo:
    index < 2
      ? { lat: -34.904 + index * 0.002, lng: -56.179 + index * 0.003, precision: 'approximate' }
      : null,
  lastSeen: new Date().toISOString(),
  publishedAt: '2026-09-05',
  firstSeen: new Date().toISOString(),
  rentability: rentability(index, 150000 + index * 5000),
}))
/**
 * What the API does with the rent lens, as far as the fixtures need: keep the adverts that have
 * that estimate and clear the floor, in the order asked.
 */
function withRent(query: PropertySalesQuery): PropertySaleListing[] {
  const basis = query.rent
  if (query.rentDeal)
    return properties
      .filter(property => property.rentability?.deal)
      .sort((a, b) => b.rentability!.deal!.score - a.rentability!.deal!.score)
  if (!basis) return properties
  const order = propertySaleRentSort(query.sort)
  return properties
    .flatMap(property => {
      const figures = rentFigures(property.rentability, basis)
      return figures && figures.pct >= (query.minYield ?? 0) ? [{ property, figures }] : []
    })
    .sort((a, b) =>
      !order
        ? 0
        : order.kind === 'income'
          ? b.figures.incomeUsd - a.figures.incomeUsd
          : b.figures.pct - a.figures.pct
    )
    .map(row => row.property)
}
function result(url: URL): PropertySalesResponse {
  const query = normalizePropertySalesQuery(Object.fromEntries(url.searchParams))
  const items = withRent(query)
    .filter(p => !query.keys.length || query.keys.includes(p.key))
    .map(({ description, images, amenities, ...p }) => p)
  return {
    items: query.maxPrice === 1 ? [] : items,
    total: query.maxPrice === 1 ? 0 : items.length,
    page: 1,
    pages: 1,
    perPage: 24,
    usdUyu: 40,
    query,
    facets: {
      departments: [{ value: 'Montevideo', count: 8 }],
      localities: [{ value: 'Montevideo', count: 8 }],
      neighborhoods: [{ value: 'Cordón', count: 8 }],
      types: [{ value: 'apartamento', count: 8 }],
      sellers: [],
      sources: [{ value: 'infocasas', count: 8 }],
    },
    coverage: {
      listings: 8,
      sources: [{ key: 'infocasas', listings: 8, lastSeen: properties[0]!.lastSeen }],
      computedAt: properties[0]!.lastSeen,
    },
    meta: null,
  }
}
const COMPARABLES: RentComparable[] = [
  {
    key: 'apartamento-en-cordon-de-prueba',
    title: 'Apartamento de dos dormitorios en alquiler en Cordón',
    place: 'Cordón · Montevideo',
    bedrooms: 2,
    areaM2: 58,
    price: { amount: 36000, currency: 'UYU' },
    adjustedUsd: 930,
  },
]
const YIELDS: PublicYieldSnapshot = {
  generatedAt: '2026-12-27T10:00:00.000Z',
  seasonalReadAt: null,
  annualZones: [],
  seasonZones: [],
  validation: [],
  coverage: { withAnnual: 6, withSeason: 3, deals: 2 },
  accuracy: {
    n: 3851,
    medianErrorPct: 12.1,
    within20Pct: 69,
    rangeHoldsPct: 81.3,
    rows: [
      {
        place: 'Montevideo',
        propertyType: 'apartamento',
        n: 1500,
        medianErrorPct: 11,
        within20Pct: 73.2,
      },
      { place: 'resto', propertyType: 'casa', n: 210, medianErrorPct: 21, within20Pct: 47.6 },
    ],
    rented: { n: 565, medianErrorPct: 14.2, biasPct: 9.2 },
  },
}
async function setup(page: Page, theme = 'dark') {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(theme => {
    localStorage.setItem('cu_theme', theme)
    localStorage.removeItem('cu_property_sale_favorites')
  }, theme)
  await page.route('https://images.infocasas.com.uy/**', route =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="800" height="500" fill="#8ba0a5"/><rect x="140" y="70" width="520" height="360" fill="#e7dcc6"/><path d="M200 430V160h160v270M420 160h170v140H420z" fill="#4e747d"/></svg>',
    })
  )
  await page.route('**/api/property-sales**', async route => {
    const url = new URL(route.request().url())
    if (url.pathname.includes('/ficha/')) {
      const property = properties.find(p => url.pathname.endsWith(p.key))
      return route.fulfill({
        status: property ? 200 : 404,
        contentType: 'application/json',
        body: JSON.stringify(
          property
            ? { property, usdUyu: 40, indexable: false, similar: [], rentComparables: COMPARABLES }
            : { message: 'Not found' }
        ),
      })
    }
    if (url.pathname.endsWith('/rentabilidad'))
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify(YIELDS) })
    // The list beside the full-screen map asks for the cards of the pins on screen, by id.
    if (url.pathname.endsWith('/tarjetas')) {
      const asked = (url.searchParams.get('keys') || '').split(',')
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          items: properties
            .filter(p => asked.includes(p.key))
            .map(({ description, images, amenities, ...p }) => p),
        }),
      })
    }
    if (url.pathname.endsWith('/mapa')) {
      // Light pins: what a pin writes and announces, nothing of the card.
      const points = properties.slice(0, 2).map(p => ({
        key: p.key,
        ...p.geo,
        price: p.price,
        propertyType: p.propertyType,
        bedrooms: p.bedrooms,
        neighborhood: p.neighborhood,
        locality: p.locality,
        department: p.department,
      }))
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          points,
          zones: [
            {
              department: 'Montevideo',
              neighborhood: 'Cordón',
              lat: -34.902,
              lng: -56.169,
              count: 6,
            },
          ],
          total: 8,
          located: 2,
          inArea: url.searchParams.has('bbox') ? points.length : null,
          shown: 2,
          limit: 3000,
        }),
      })
    }
    if (url.searchParams.get('maxPrice') === '170000')
      await new Promise(resolve => setTimeout(resolve, 1000))
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(result(url)) })
  })
  await page.goto('/venta-viviendas-uruguay?page=2', {
    waitUntil: 'domcontentloaded',
    timeout: 60000,
  })
  // A working filter gesture below proves hydration; the saved count is announced in
  // its accessible name on mobile, keeping the toolbar compact.
  await expect(page.getByTestId('sale-saved-trigger')).toHaveAccessibleName('Guardados (0)', {
    timeout: 60000,
  })
  // Browser routes cannot intercept the initial SSR fetch. Apply on the client so fixtures
  // remain deterministic even when the preview database already contains real test rows.
  await expect
    .poll(() =>
      page.evaluate(
        () => (document.getElementById('__nuxt') as any)?.__vue_app__?.$nuxt?.isHydrating === false
      )
    )
    .toBe(true)
  if ((page.viewportSize()?.width ?? 1440) < 960)
    await page.getByTestId('sale-filter-trigger').click()
  await page.getByTestId('sale-filter-apply').click()
  // Where the preview has no database the SSR read lands on the error state, and the apply above
  // refetches on the client. Retry only while no row has arrived: checked once, right after apply,
  // the retry button was caught mid-render, detached when the fixture rows landed, and the click
  // waited out the whole action timeout on a page that already showed "8 avisos".
  const rows = page.locator('[data-sale-key]')
  await expect(async () => {
    if (!(await rows.count())) {
      const retry = page.getByRole('button', { name: 'Reintentar', exact: true })
      if (await retry.count()) await retry.first().click({ timeout: 2_000 })
    }
    await expect(rows).toHaveCount(8, { timeout: 3_000 })
  }).toPass({ timeout: 30_000 })
}
for (const width of [320, 390])
  test(`mobile ${width}: persistent drawer, cancel, range validation and apply`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 })
    await setup(page)
    const toolbar = page.locator('.sales-directory__toolbar')
    const share = page.getByTestId('sale-share-trigger')
    await expect(toolbar.getByTestId('sale-share-trigger')).toHaveCount(1)
    await expect(page.locator('.sales-directory__header button')).toHaveCount(0)
    const controls = await toolbar.locator('button').evaluateAll(elements =>
      elements.map(element => {
        const box = element.getBoundingClientRect()
        return { top: box.top, width: box.width, height: box.height }
      })
    )
    expect(controls.length).toBe(4)
    expect(
      Math.max(...controls.map(box => box.top)) - Math.min(...controls.map(box => box.top))
    ).toBeLessThan(3)
    for (const box of controls) {
      expect(box.width).toBeGreaterThanOrEqual(44)
      expect(box.height).toBeGreaterThanOrEqual(44)
    }
    await page.evaluate(() => {
      // Linux Chrome has no Web Share API; the panel only offers it when both exist.
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true })
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (data: { url: string }) => {
          ;(window as any).__saleSharedUrl = data.url
        },
      })
    })
    // Since #318 (4c0d21a0) the trigger opens the shared panel (ShareButtons.vue) and native
    // sharing is a button inside it. The shared link is the public one: the production origin
    // with this page's path and filters, never the host the test runs on.
    await share.click()
    const nativeShare = page.getByRole('button', { name: 'Compartir con una app', exact: true })
    await nativeShare.click()
    const current = new URL(page.url())
    await expect
      .poll(() => page.evaluate(() => (window as any).__saleSharedUrl))
      .toBe(`https://cambio-uruguay.com${current.pathname}${current.search}`)
    await page.keyboard.press('Escape')
    await expect(nativeShare).toBeHidden()
    await page.evaluate(() => window.scrollTo(0, 1200))
    const trigger = page.getByTestId('sale-filter-trigger')
    await expect(trigger).toBeInViewport()
    await siteBarsSettled(page)
    const scroll = await page.evaluate(() => window.scrollY)
    await trigger.click()
    const dialog = page.getByRole('dialog', { name: 'Filtros' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByLabel('Tipo de vivienda', { exact: true })).toBeVisible()
    await expect(dialog.getByLabel('Dormitorios', { exact: true })).toBeVisible()
    // «Características» arranca cerrado: es un panel de Vuetify, abierto cuando lleva
    // `v-expansion-panel--active`.
    await expect(dialog.locator('.sale-search__advanced .v-expansion-panel')).not.toHaveClass(
      /v-expansion-panel--active/
    )
    await expect(dialog.getByTestId('sale-filter-apply')).toBeInViewport()
    await dialog.getByLabel('Precio desde', { exact: true }).fill('200000')
    await dialog.getByLabel('Precio hasta', { exact: true }).fill('170000')
    await dialog.getByTestId('sale-filter-apply').click()
    await expect(dialog.getByRole('alert')).toContainText('debe ser menor')
    await dialog.getByTestId('sale-filter-close').click()
    await expect(dialog).not.toBeVisible()
    await expect(trigger).toBeFocused()
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - scroll)).toBeLessThan(5)
    await trigger.click()
    await dialog.getByLabel('Departamento', { exact: true }).fill('Montevideo')
    await page.getByRole('option', { name: 'Montevideo (8)', exact: true }).click()
    await dialog
      .locator('.v-select')
      .filter({ has: page.getByLabel('Tipo de vivienda', { exact: true }) })
      .locator('.v-field__input')
      .click()
    const apartment = page.getByRole('option', { name: 'Apartamento', exact: true })
    await apartment.click()
    await expect(apartment).toBeHidden()
    await dialog.getByLabel('Precio hasta', { exact: true }).fill('170000')
    await dialog.getByTestId('sale-filter-apply').click()
    await expect(page).toHaveURL(/maxPrice=170000/)
    await expect(dialog).not.toBeVisible()
    await expect(page).toHaveURL(/department=Montevideo/)
    await expect(page).toHaveURL(/type=apartamento/)
    const filteredControls = await toolbar.locator('button').evaluateAll(elements =>
      elements.map(element => {
        const box = element.getBoundingClientRect()
        return { top: box.top, width: box.width, height: box.height }
      })
    )
    expect(filteredControls).toHaveLength(4)
    expect(
      Math.max(...filteredControls.map(box => box.top)) -
        Math.min(...filteredControls.map(box => box.top))
    ).toBeLessThan(3)
    for (const box of filteredControls) {
      expect(box.width).toBeGreaterThanOrEqual(44)
      expect(box.height).toBeGreaterThanOrEqual(44)
    }
    await expect(page.locator('[data-sale-key]')).toHaveCount(8)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBeTruthy()
    await page.screenshot({ path: `../.sdd-property-sales-mobile-${width}.png`, fullPage: false })
  })
// What a pin announces to somebody who cannot see the map: price, type, rooms and place. The pin
// itself writes only the price («US$ 150k»).
const FIRST_PIN = 'US$ 150.000 · Apartamento · 2 dormitorios · Cordón · Montevideo'
// Found by its `title`: the pin's own text adds the short price to its accessible name.
const firstPin = (page: Page) => page.locator(`.casa-pin[title="${FIRST_PIN}"]`)
// A capture is for a person to look at: the fades of a pin, a card or a popup end first.
async function capture(page: Page, name: string) {
  await page.waitForTimeout(400)
  await page.screenshot({ path: test.info().outputPath(name) })
}
async function openMap(page: Page) {
  if ((page.viewportSize()?.width ?? 1440) < 960)
    await page.getByTestId('sale-view-trigger').click()
  else await page.getByRole('button', { name: 'Mapa', exact: true }).click()
  await page.locator('.casa-pin, .marker-cluster').first().waitFor({ state: 'visible' })
  if (await page.locator('.marker-cluster').count())
    await page.locator('.marker-cluster').first().click()
  return firstPin(page)
}
// The chosen advert opens INSIDE the map frame (since 2026-12-07; it used to open below the map):
// a sheet over the map on the phone, with the photo beside the facts so the whole card fits, and a
// panel on the right on a desktop, with the photo on top. Both take the shared property card.
for (const width of [390, 1100])
  test(`map panel at ${width}px opens inside the map with the shared card`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await setup(page, width < 960 ? 'dark' : 'light')
    const pin = await openMap(page)
    await expect(pin.locator('.map-pill__text')).toHaveText('US$ 150k')
    await pin.click()
    const panel = page.locator('.sale-map__panel')
    const card = panel.locator('.sale-card')
    await expect(card).toBeVisible()
    const photo = (await card.locator('.property-card__photo').boundingBox())!
    const main = (await card.locator('.property-card__main').boundingBox())!
    const frame = (await page.locator('.map-frame').boundingBox())!
    const box = (await panel.boundingBox())!
    if (width < 960) {
      expect(photo.x + photo.width).toBeLessThanOrEqual(main.x)
      expect(Math.abs(photo.y - main.y)).toBeLessThan(24)
      // A sheet at the bottom of the window: the map stays visible above it.
      expect(box.y).toBeGreaterThan(160)
      expect(box.y + box.height).toBeLessThanOrEqual(900)
    } else {
      expect(photo.y + photo.height).toBeLessThanOrEqual(main.y + 1)
      // Inside the frame, on its right edge, leaving a good part of the map on view, and the
      // pin it belongs to is not under it.
      expect(box.x - frame.x).toBeGreaterThanOrEqual(frame.width * 0.4)
      expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width)
      expect(box.y).toBeGreaterThanOrEqual(frame.y)
      expect(box.y + box.height).toBeLessThanOrEqual(frame.y + frame.height + 1)
      const pinBox = (await pin.boundingBox())!
      expect(pinBox.x + pinBox.width).toBeLessThanOrEqual(box.x)
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBeTruthy()
    await capture(page, `sale-map-card-${width}.png`)
  })

// Full screen: the bar with the page's own filters, the list that follows what is on screen and
// «Buscar en esta zona».
test('full-screen map: filter bar, list beside the map and search this area', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await setup(page, 'light')
  await openMap(page)
  await capture(page, 'sale-map-embedded-1440.png')
  const frame = page.locator('.locations-map-frame')
  await page.getByRole('button', { name: 'Ver el mapa en pantalla completa' }).click()
  await expect(frame).toHaveClass(/locations-map-frame--fullscreen/)
  await expect(page.getByTestId('sale-map-count')).toContainText(/^\s*2\s+avisos/)

  // The list beside the map: the two adverts on screen, with photo and title.
  const rail = page.getByTestId('sale-map-rail')
  await expect(rail).toContainText('2 avisos en esta parte del mapa')
  await expect(rail.locator('.sale-card')).toHaveCount(2)
  await expect(rail).toContainText('Apartamento de prueba 1 con terraza en Cordón')
  // The map makes room for it: no pin sits under the list.
  const railBox = (await rail.boundingBox())!
  for (const pin of await page.locator('.casa-pin').all()) {
    const box = (await pin.boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(railBox.x)
  }
  // Pointing at a card marks its pin.
  await rail.locator('.sale-card').first().hover()
  await expect(page.locator('.casa-pin--hover')).toHaveCount(1)
  await capture(page, 'sale-map-fullscreen-1440.png')

  // A pin opens the advert in the list's column, and «back» returns to the list.
  await firstPin(page).click()
  const panel = page.locator('.sale-map__panel')
  await expect(panel).toContainText('Gastos comunes / mes')
  await capture(page, 'sale-map-fullscreen-detail-1440.png')
  await panel.getByRole('button', { name: 'Volver a la lista del mapa', exact: true }).click()
  await expect(rail.locator('.sale-card')).toHaveCount(2)

  // The filters of the page open above the map, and applying keeps the map on screen.
  await page.getByTestId('sale-map-filters').click()
  const dialog = page.getByRole('dialog', { name: 'Filtros' })
  await expect(dialog).toBeVisible()
  await dialog.getByLabel('Precio hasta', { exact: true }).fill('400000')
  await dialog.getByTestId('sale-filter-apply').click()
  await expect(page).toHaveURL(/maxPrice=400000/)
  await expect(dialog).not.toBeVisible()
  await expect(frame).toHaveClass(/locations-map-frame--fullscreen/)
  await expect(page.locator('.map-bar__chips')).toContainText('400.000')
  await capture(page, 'sale-map-fullscreen-filtered-1440.png')

  // Moving the map never searches by itself; with every located advert drawn it offers nothing.
  await expect(page.getByTestId('sale-map-search-here')).toHaveCount(0)
  await page.getByTestId('sale-map-list').click()
  await expect(frame).toHaveCount(0)
  await expect(page).not.toHaveURL(/view=mapa/)
  await expect(page.locator('[data-sale-key]')).toHaveCount(8)
})

// «Fuentes y cobertura» is a popup (components/directory/CoverageDialog.vue), the same on every
// directory. It used to be a link to the bottom of the page: the screen jumped and showed nothing.
for (const width of [390, 1440])
  test(`sources and coverage open as a popup at ${width}px, without moving the page`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await setup(page, width < 960 ? 'dark' : 'light')
    const open = page.getByTestId('coverage-open')
    // setup() applies the filters, and the page travels to its results; Playwright, in turn,
    // scrolls to what it clicks. So the link is brought on screen first, and what is measured is
    // where the link sits in the window: the popup blocks the page's scroll while it is open.
    await page.waitForTimeout(500)
    await open.evaluate(element => element.scrollIntoView({ block: 'center' }))
    const top = () => open.evaluate(element => element.getBoundingClientRect().top)
    const before = await top()
    await open.click()
    const dialog = page.getByTestId('coverage-dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('Fuentes y cobertura')
    await expect(page.getByTestId('coverage-dialog-total')).toContainText('8')
    await expect(page.getByTestId('coverage-dialog-source-infocasas')).toContainText('InfoCasas')
    expect(Math.abs((await top()) - before)).toBeLessThan(2)
    expect(new URL(page.url()).hash).toBe('')
    await capture(page, `sale-coverage-${width}.png`)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(open).toBeFocused()
    expect(Math.abs((await top()) - before)).toBeLessThan(2)
  })
test('desktop filter column: clear and apply stay in view while the fields scroll', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await setup(page, 'light')
  const form = page.getByRole('form', { name: 'Buscar viviendas' })
  const apply = form.getByTestId('sale-filter-apply')
  const clear = form.getByRole('button', { name: 'Limpiar filtros' })
  const body = form.locator('.sale-search__body')
  const visible = async () => {
    await expect(apply).toBeInViewport({ ratio: 1 })
    await expect(clear).toBeInViewport({ ratio: 1 })
  }
  // On load the column starts below the page heading and still shows its buttons.
  await page.evaluate(() => window.scrollTo(0, 0))
  await visible()
  await page.evaluate(() => window.scrollTo(0, 700))
  await visible()
  expect(await body.evaluate(el => el.scrollHeight - el.clientHeight)).toBeGreaterThan(200)
  // The last field is reachable and not behind the buttons.
  await body.evaluate(el => el.scrollTo(0, el.scrollHeight))
  await visible()
  const last = (await form.locator('.sale-search__body .v-field').last().boundingBox())!
  const footer = (await form.locator('footer').boundingBox())!
  expect(last.y + last.height).toBeLessThanOrEqual(footer.y)
})
test('desktop saved comparison, source costs, map point and zone navigation', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await setup(page, 'light')
  await expect(page.getByRole('form', { name: 'Buscar viviendas' })).toBeVisible()
  await page
    .locator('[data-sale-key]')
    .nth(0)
    .getByRole('button', { name: 'Guardar aviso' })
    .click()
  await page
    .locator('[data-sale-key]')
    .nth(1)
    .getByRole('button', { name: 'Guardar aviso' })
    .click()
  const card = page.locator('[data-sale-key]').first()
  const visual = card.locator('.property-card__photo')
  const photo = visual.locator('.property-card__open')
  expect(
    Math.abs((await photo.boundingBox())!.width - (await visual.boundingBox())!.width)
  ).toBeLessThan(1)
  const contrast = await card.locator('.sale-card__save').evaluate(button => {
    const channels = (color: string) =>
      color
        .match(/[\d.]+/g)!
        .slice(0, 3)
        .map(Number)
    const luminance = (color: string) =>
      channels(color)
        .map(value => {
          const channel = value / 255
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
        })
        .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index]!, 0)
    const foreground = luminance(getComputedStyle(button.querySelector('.v-icon')!).color)
    // Sobre la foto el botón es un círculo macizo de superficie: se mide contra su propio fondo.
    const background = luminance(getComputedStyle(button).backgroundColor)
    return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05)
  })
  expect(contrast).toBeGreaterThanOrEqual(3)
  await page.screenshot({ path: '../.sdd-property-sales-favorites-light.png' })
  await page.getByTestId('sale-saved-trigger').click()
  await expect(page.locator('[data-sale-key]')).toHaveCount(2)
  await page.getByRole('checkbox', { name: 'Comparar este aviso' }).nth(0).check()
  await page.getByRole('checkbox', { name: 'Comparar este aviso' }).nth(1).check()
  await page.getByRole('button', { name: 'Comparar (2/4)' }).click()
  const comparison = page.getByRole('dialog', { name: 'Comparar avisos guardados' })
  await expect(comparison).toBeVisible()
  await expect(comparison).toContainText('Gastos comunes / mes')
  await expect(comparison).toContainText('Sin informar')
  await comparison.getByRole('button', { name: 'Cerrar', exact: true }).click()
  await page.getByTestId('sale-saved-trigger').click()
  await page.getByRole('button', { name: 'Mapa', exact: true }).click()
  await expect(page.locator('.locations-map.leaflet-container')).toBeVisible()
  await expect(page.getByText('2 de 8 avisos tienen ubicación publicada')).toBeVisible()
  const point = firstPin(page)
  await page.locator('.casa-pin, .marker-cluster').first().waitFor({ state: 'visible' })
  if (await page.locator('.marker-cluster').count())
    await page.locator('.marker-cluster').first().click()
  await point.click()
  await expect(page.locator('.sale-map__panel')).toContainText('Gastos comunes / mes')
  await expect(page.locator('.sale-map__panel')).toContainText(
    'Garaje opcional o con precio aparte'
  )
  await expect(page.locator('.sale-map__panel')).toContainText('Ubicación aproximada publicada')
  await page
    .locator('.sale-map__panel')
    .getByRole('button', { name: 'Cerrar', exact: true })
    .click()
  await page.getByRole('button', { name: 'Cordón · 6', exact: true }).click()
  await expect(page).toHaveURL(/neighborhood=Cord/)
  await expect(page).not.toHaveURL(/view=mapa/)
  await page.screenshot({ path: '../.sdd-property-sales-desktop.png', fullPage: false })
})
test('individual page keeps own photos, costs and canonical; no catalogue mounted', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await setup(page)
  // Desde el 9/12/2026 tocar la tarjeta abre la vista rápida; la ficha se abre desde ahí.
  await page.locator('[data-sale-key]').first().locator('h3 a').click()
  await page.getByTestId('quick-view-detail').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(properties[0]!.title)
  await expect(page.locator('.sales-directory')).toHaveCount(0)
  await expect(page.locator('.sale-detail__facts')).toContainText('US$ 150.000')
  await expect(page.locator('.sale-detail__facts')).toContainText('$ 4.200')
  // «setiembre», no «septiembre»: es la grafía uruguaya y el sitio entero la usa desde
  // `afc64d81`. El spec quedó con la castellana y desde entonces falla contra una página correcta.
  await expect(page.locator('.sale-detail__dates')).toContainText('5 de setiembre de 2026')
  const schema = await page.locator('script[type="application/ld+json"]').allTextContents()
  const listing = schema
    .map(text => JSON.parse(text))
    .find(value => value['@type'] === 'RealEstateListing')
  expect(listing.offers).toMatchObject({
    price: 150000,
    priceCurrency: 'USD',
    url: properties[0]!.url,
  })
  expect(listing.offers.availability).toBeUndefined()
  expect(listing.datePosted).toBe('2026-09-05')
  expect(listing.mainEntity.floorSize).toMatchObject({ value: 60, unitCode: 'MTK' })
  expect(listing.mainEntity.geo).toBeUndefined()
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://cambio-uruguay.com/venta-viviendas-uruguay/infocasas-990000001'
  )
  // The shared property gallery (3cb6ee2c) names itself after the listing.
  await page.getByRole('button', { name: 'Ampliar la foto 1 de 2', exact: true }).click()
  const gallery = page.getByRole('dialog', { name: `Galería de fotos de ${properties[0]!.title}` })
  await expect(gallery).toBeVisible()
  await expect(gallery.getByRole('status')).toHaveText('1 de 2')
  await gallery.getByRole('button', { name: 'Foto siguiente', exact: true }).click()
  await expect(gallery.getByRole('status')).toHaveText('2 de 2')
  await gallery.getByRole('button', { name: 'Cerrar galería', exact: true }).click()
  await expect(gallery).toBeHidden()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  ).toBeTruthy()
})

test('mobile map opens visible own details; empty favourites stay empty and storage failure is disclosed', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await setup(page)
  await page.getByTestId('sale-saved-trigger').click()
  await expect(page.getByRole('heading', { name: 'Todavía no guardaste avisos' })).toBeVisible()
  await expect(page.locator('[data-sale-key]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Ver todos los avisos' }).click()
  await expect(page.locator('[data-sale-key]')).toHaveCount(8)
  await page.evaluate(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'cu_property_sale_favorites')
        throw new DOMException('Quota exceeded', 'QuotaExceededError')
      return original.call(this, key, value)
    }
  })
  await page
    .locator('[data-sale-key]')
    .first()
    .getByRole('button', { name: 'Guardar aviso' })
    .click()
  await expect(
    page.getByText(
      'No pudimos guardarlo en este navegador. Se conservará mientras esta página esté abierta.'
    )
  ).toBeVisible()
  await page.getByRole('button', { name: 'Mapa', exact: true }).click()
  await page.locator('.casa-pin, .marker-cluster').first().waitFor({ state: 'visible' })
  if (await page.locator('.marker-cluster').count())
    await page.locator('.marker-cluster').first().click()
  await firstPin(page).click()
  await expect(
    page.locator('.sale-map__panel').getByRole('heading', { name: 'Datos publicados', exact: true })
  ).toBeInViewport()
  await expect(page.locator('.sale-map__panel')).toContainText('Gastos comunes / mes')
  await page.screenshot({ path: '../.sdd-property-sales-map-mobile.png' })
  await page
    .locator('.sale-map__panel')
    .getByRole('button', { name: 'Cerrar', exact: true })
    .click()
  await expect(page.locator('.sale-map__panel')).toHaveCount(0)
  await expect(firstPin(page)).toBeFocused()
})

// Modo repaso (docs/app/MODO_REPASO.md): la foto de la tarjeta abre la vista rápida común; Guardar
// usa los favoritos de siempre y Ocultar saca el aviso de la lista hasta devolverlo.
test('la foto abre la vista rápida: guardar usa los favoritos, ocultar saca el aviso', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await setup(page, 'light')
  const cards = page.locator('[data-sale-key]')
  await cards.first().locator('.property-card__open').click()
  const quickView = page.locator('.quick-view')
  await expect(quickView).toBeVisible()
  await expect(quickView.locator('.quick-view__title')).toHaveText(
    'Apartamento de prueba 1 con terraza en Cordón'
  )
  await expect(quickView.locator('.quick-view__position')).toHaveText('Aviso 1 de 8')
  await expect(page.getByTestId('quick-view-external')).toHaveAttribute(
    'href',
    /infocasas\.com\.uy/
  )

  const save = page.getByTestId('quick-view-save')
  await save.click()
  await expect(save).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('sale-saved-trigger')).toHaveAccessibleName('Guardados (1)', {
    timeout: 10000,
  })

  await page.getByTestId('quick-view-hide').click()
  await expect(quickView.locator('.quick-view__title')).toHaveText(
    'Apartamento de prueba 2 con terraza en Cordón'
  )
  await page.getByTestId('quick-view-close').click()
  await expect(quickView).toBeHidden()
  await expect(page.locator('[data-sale-key]:visible')).toHaveCount(7)
  await expect(page.getByTestId('hidden-notice')).toContainText('Ocultaste 1 aviso.')
  await page.getByTestId('hidden-notice-open').click()
  await page.getByTestId('hidden-notice-all').click()
  await expect(page.locator('[data-sale-key]:visible')).toHaveCount(8)
})

// The applied filters wrap on a phone. They used to slide sideways in one row (1,263 px inside
// 334 with five filters), which hid most of them; and the floating label of the yield floor
// touched the selector above it once the floor dropped to its own row. A chip that explains
// itself says only its value, so two of them share a row.
for (const width of [320, 390])
  test(`mobile ${width}: applied filters wrap and the yield floor keeps air above it`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 })
    await setup(page, 'light')
    await page.evaluate(() =>
      (document.getElementById('__nuxt') as any).__vue_app__.config.globalProperties.$router.push({
        query: {
          department: 'Maldonado',
          locality: 'Punta del Este',
          type: 'apartamento',
          bedrooms: '2',
          maxPrice: '400000',
          rent: 'season',
          minYield: '3',
        },
      })
    )
    const chips = page.getByRole('group', { name: 'Filtros aplicados' })
    await expect(chips.locator('.v-chip')).toHaveCount(7)
    await expect(chips).toContainText('Rendimiento mínimo de un enero: 3 %')
    expect(
      await chips
        .locator('.v-chip')
        .evaluateAll(nodes => nodes.map(node => node.textContent!.trim()))
    ).toEqual([
      'Maldonado',
      'Punta del Este',
      'Apartamento',
      '2 dormitorios',
      'Precio hasta: 400.000',
      'Rentabilidad: alquiler de temporada',
      'Rendimiento mínimo de un enero: 3 %',
    ])
    // On a phone they are one line of text until it is opened (DirectoryFilterChips).
    await expect(chips.locator('.v-chip').first()).toBeHidden()
    expect((await chips.boundingBox())!.height).toBeLessThanOrEqual(44)
    const summary = chips.getByTestId('active-filters-summary')
    await expectSteadyToggle(summary, chips, chips)
    await expect(chips.locator('.v-chip').first()).toBeVisible()
    const row = await chips.evaluate(node => {
      const box = node.getBoundingClientRect()
      const items = [...node.querySelectorAll('.v-chip')].map(chip => {
        const own = chip.getBoundingClientRect()
        const close = chip.querySelector('.v-chip__close')!.getBoundingClientRect()
        return {
          inside: own.left >= box.left - 1 && own.right <= box.right + 1,
          top: Math.round(own.top),
          height: own.height,
          close: Math.min(close.width, close.height),
        }
      })
      return {
        slides: node.scrollWidth > node.clientWidth,
        rows: new Set(items.map(item => item.top)).size,
        inside: items.every(item => item.inside),
        height: Math.min(...items.map(item => item.height)),
        close: Math.min(...items.map(item => item.close)),
      }
    })
    expect(row.slides).toBe(false)
    expect(row.inside).toBe(true)
    // Two short ones share a row: seven filters never take seven rows.
    expect(row.rows).toBeGreaterThan(1)
    expect(row.rows).toBeLessThan(7)
    // A finger still finds each cross: a 36 px square in a 36 px chip, rows 8 px apart.
    expect(row.height).toBeGreaterThanOrEqual(36)
    expect(row.close).toBeGreaterThanOrEqual(36)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width
    )
    // A cross names what it removes, and removes only that.
    await chips.getByRole('button', { name: 'Quitar filtro: Punta del Este', exact: true }).click()
    await expect(page).not.toHaveURL(/locality=/)
    await expect(chips.locator('.v-chip')).toHaveCount(6)

    // The floor sits on its own row here; its label floats above the field and stays clear of
    // the selector.
    const air = await page.locator('.sale-rent-lens').evaluate(node => {
      const toggle = node.querySelector('.v-btn-toggle')!.getBoundingClientRect()
      const label = node
        .querySelector('.sale-rent-lens__floor .v-field-label--floating')!
        .getBoundingClientRect()
      return label.top - toggle.bottom
    })
    expect(air).toBeGreaterThanOrEqual(8)
    await page
      .locator('.sales-directory__toolbar')
      .evaluate(node => window.scrollTo(0, window.scrollY + node.getBoundingClientRect().top - 72))
    await capture(page, `sale-chips-lens-${width}.png`)
  })

// «Rentabilidad por alquiler» (docs/app/PROPERTY_YIELD.md): apagada no filtra ni agrega nada;
// encendida deja los avisos con esa estimación, cada tarjeta lleva sus cifras, los órdenes son los
// de ese alquiler y el piso vale para él.
for (const [width, theme] of SHOTS
  ? ([
      [390, 'light'],
      [390, 'dark'],
      [1440, 'light'],
      [1440, 'dark'],
    ] as const)
  : ([
      [390, 'dark'],
      [1440, 'light'],
    ] as const))
  test(`rentabilidad por alquiler a ${width}px (${theme}): anual, temporada, piso y apagar`, async ({
    page,
  }) => {
    const height = width < 960 ? 844 : 1000
    await page.setViewportSize({ width, height })
    await setup(page, theme)
    const cards = page.locator('[data-sale-key]')
    const roi = page.locator('[data-test="sale-roi"]')
    const lens = page.getByTestId('sale-rent-lens')
    const floor = page.getByTestId('sale-min-yield')
    const chips = page.locator('.sales-directory__chips')
    const option = (name: string) => lens.getByRole('button', { name, exact: true })
    const sort = page
      .locator('.v-select')
      .filter({ has: page.getByLabel('Ordenar', { exact: true }) })
    const fits = () =>
      page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    const shot = async (name: string, fullPage = false) => {
      if (!SHOTS) return
      // The lens under the fixed header, with the first cards below it.
      await lens.evaluate(node =>
        window.scrollTo(0, window.scrollY + node.getBoundingClientRect().top - 220)
      )
      await page.waitForTimeout(400)
      await page.screenshot({
        path: `test-results/sale-rent/${name}-${width}-${theme}.png`,
        animations: 'disabled',
        fullPage,
      })
    }

    // Apagada: los ocho avisos, ninguna cifra en las tarjetas, ningún piso que elegir.
    await expect(page.getByRole('group', { name: 'Rentabilidad por alquiler' })).toBeVisible()
    await expect(option('Sin calcular')).toHaveAttribute('aria-pressed', 'true')
    await expect(roi).toHaveCount(0)
    await expect(floor).toHaveCount(0)
    // Las tres opciones en un renglón, con 44 px de alto y sin texto cortado; nada desborda.
    for (const viewport of width < 960 ? [320, width] : [width]) {
      await page.setViewportSize({ width: viewport, height })
      const buttons = await lens.locator('button').evaluateAll(elements =>
        elements.map(element => {
          const box = element.getBoundingClientRect()
          const label = element.querySelector('.v-btn__content')!
          return { top: box.top, height: box.height, cut: label.scrollWidth > label.clientWidth }
        })
      )
      expect(buttons.length, `a ${viewport} px`).toBe(3)
      expect(
        Math.max(...buttons.map(button => button.top)) -
          Math.min(...buttons.map(button => button.top)),
        `a ${viewport} px`
      ).toBeLessThan(3)
      for (const button of buttons) {
        expect(button.height, `a ${viewport} px`).toBeGreaterThanOrEqual(44)
        expect(button.cut, `a ${viewport} px`).toBe(false)
      }
      expect(await fits(), `a ${viewport} px`).toBeTruthy()
    }
    await shot('off')

    // Todo el año: quedan los seis con esa estimación, de mayor a menor porcentaje.
    await option('Todo el año').click()
    await expect(page).toHaveURL(/rent=annual/)
    await expect(page).toHaveURL(/sort=yield_desc/)
    await expect(cards).toHaveCount(6)
    await expect(roi).toHaveCount(6)
    await expect(option('Todo el año')).toHaveAttribute('aria-pressed', 'true')
    await expect(cards.first()).toContainText('Apartamento de prueba 2')
    for (const text of [
      '7,4 %',
      'bruto al año',
      'US$ 950',
      'de alquiler por mes',
      'Se paga con 14 años de alquiler',
      'estimado con 14 avisos del barrio',
    ])
      await expect(roi.first()).toContainText(text)
    // El precio pedido contra el de los avisos parecidos sólo se dice junto a la rentabilidad.
    await expect(cards.first()).toContainText('Precio bajo para la zona')
    await expect(cards.last()).toContainText('Precio alto para la zona')
    await expect(chips).toContainText('Rentabilidad: alquiler todo el año')
    await expect(page.getByRole('link', { name: 'Ver la rentabilidad por zona' })).toHaveAttribute(
      'href',
      /rent=annual.*#rentabilidad$/
    )
    expect(await fits()).toBeTruthy()
    await shot('annual')
    await shot('annual-page', true)

    // La vista rápida dice los dos alquileres, esté elegido uno u otro.
    await cards.first().locator('.property-card__open').click()
    const quickView = page.locator('.quick-view')
    for (const text of [
      'Alquiler todo el año, estimado',
      'US$ 950 por mes · 7,4 % bruto al año',
      'Alquiler de temporada, estimado',
      'US$ 4.700 por un enero · 3 % del precio',
    ])
      await expect(quickView).toContainText(text)
    if (SHOTS)
      await page.screenshot({
        path: `test-results/sale-rent/quick-view-${width}-${theme}.png`,
        animations: 'disabled',
      })
    await page.getByTestId('quick-view-close').click()
    await expect(quickView).toBeHidden()

    // Los órdenes son los de este alquiler: por dólares arranca otro aviso.
    await sort.locator('.v-field__input').click()
    await expect(
      page.getByRole('option', { name: 'Mayor rentabilidad (%)', exact: true })
    ).toBeVisible()
    await expect(
      page.getByRole('option', { name: 'Mayor rendimiento (%)', exact: true })
    ).toHaveCount(0)
    await page.getByRole('option', { name: 'Mayor alquiler (US$)', exact: true }).click()
    await expect(page).toHaveURL(/sort=rent_desc/)
    await expect(cards.first()).toContainText('Apartamento de prueba 6')

    // El piso es de este alquiler.
    await floor.locator('.v-field__input').click()
    await page.getByRole('option', { name: '6 %', exact: true }).click()
    await expect(page).toHaveURL(/minYield=6/)
    await expect(cards).toHaveCount(3)
    await expect(chips).toContainText('Rentabilidad bruta anual mínima: 6 %')
    await shot('annual-floor')

    // Temporada: conserva «por dólares» y suelta el piso (un 6 % al año no es un 6 % en un enero).
    await option('Temporada').click()
    await expect(page).toHaveURL(/rent=season/)
    await expect(page).toHaveURL(/sort=january_desc/)
    await expect(page).not.toHaveURL(/minYield/)
    await expect(cards).toHaveCount(3)
    await expect(cards.first()).toContainText('Apartamento de prueba 7')
    for (const text of [
      '2,9 %',
      'del precio',
      'US$ 5.200',
      'por un enero',
      'Se paga con 35 eneros',
      'estimado con 9 avisos de temporada de la localidad',
    ])
      await expect(roi.first()).toContainText(text)
    await expect(floor).toContainText('Rendimiento mínimo de un enero')
    // El nombre del orden elegido entra entero, también en el teléfono.
    expect(
      await sort
        .locator('.v-select__selection-text')
        .evaluate(node => node.scrollWidth <= node.clientWidth)
    ).toBe(true)
    await shot('season')

    // Sacar la ficha del filtro la apaga: vuelven los ocho, en el orden de siempre.
    await chips
      .locator('.v-chip')
      .filter({ hasText: 'Rentabilidad: alquiler de temporada' })
      .locator('.v-chip__close')
      .click()
    await expect(page).not.toHaveURL(/rent=|sort=/)
    await expect(cards).toHaveCount(8)
    await expect(roi).toHaveCount(0)
    await expect(option('Sin calcular')).toHaveAttribute('aria-pressed', 'true')

    // Tocar otra vez la opción encendida también la apaga (pedido del dueño, 7/12/2026).
    await option('Todo el año').click()
    await expect(page).toHaveURL(/rent=annual/)
    await option('Todo el año').click()
    await expect(page).not.toHaveURL(/rent=|sort=/)
    await expect(roi).toHaveCount(0)
    await expect(option('Sin calcular')).toHaveAttribute('aria-pressed', 'true')
  })

for (const [width, theme] of SHOTS
  ? ([
      [360, 'light'],
      [360, 'dark'],
      [1440, 'light'],
      [1440, 'dark'],
    ] as const)
  : ([
      [360, 'dark'],
      [1440, 'light'],
    ] as const))
  test(`oportunidades para alquilar a ${width}px (${theme}): filtro, orden, ficha y página`, async ({
    page,
  }) => {
    const phone = width < 960
    await page.setViewportSize({ width, height: phone ? 780 : 1000 })
    await setup(page, theme)
    const cards = page.locator('[data-sale-key]')
    const boxes = page.locator('[data-test="sale-rental-deal"]')
    const chips = page.locator('.sales-directory__chips')
    const sort = page
      .locator('.v-select')
      .filter({ has: page.getByLabel('Ordenar', { exact: true }) })
    const fits = () =>
      page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    const shot = async (name: string, fullPage = false) => {
      if (!SHOTS) return
      await page.waitForTimeout(400)
      await page.screenshot({
        path: `test-results/sale-deals/${name}-${width}-${theme}.png`,
        animations: 'disabled',
        fullPage,
      })
    }

    // En la lista de siempre, una sola línea en las que lo son.
    await expect(page.getByTestId('property-card-rental-deal')).toHaveCount(2)
    await expect(boxes).toHaveCount(0)

    // Desde el orden: quedan sólo ellas, la mejor primero, con la cuenta a la vista.
    await sort.locator('.v-field__input').click()
    await page.getByRole('option', { name: 'Mejor para alquilar', exact: true }).click()
    await expect(page).toHaveURL(/rentDeal=1/)
    await expect(cards).toHaveCount(2)
    await expect(boxes).toHaveCount(2)
    await expect(cards.first()).toContainText('Apartamento de prueba 2')
    for (const text of [
      '4,6 %',
      'neto al año',
      'US$ 870',
      'el rango va de US$ 870 a US$ 1.040',
      'Lo usual en Cordón es 3,9 % neto',
      'Pide 27 % menos que las parecidas en venta',
    ])
      await expect(boxes.first()).toContainText(text)
    await expect(cards.first()).toContainText('Precio muy por debajo de las parecidas')
    await expect(boxes.last()).toContainText('lo que paga hoy el inquilino')
    await expect(chips).toContainText('Oportunidades para alquilar')
    expect(await fits()).toBeTruthy()
    await shot('directory', true)

    // Sacarlo desde donde se filtra: «Filtros» en el teléfono, el selector en escritorio.
    if (phone) {
      await page.getByTestId('sale-filter-trigger').click()
      const box = page.getByTestId('sale-filter-rental-deals').getByRole('checkbox')
      await expect(box).toBeChecked()
      await shot('filters')
      await box.uncheck()
      await page.getByTestId('sale-filter-apply').click()
    } else {
      const box = page.getByTestId('sale-rental-deals').getByRole('checkbox')
      await expect(box).toBeChecked()
      await box.uncheck()
    }
    await expect(page).not.toHaveURL(/rentDeal|sort=/)
    await expect(cards).toHaveCount(8)

    // La ficha: por qué, qué mirar antes, el rango y los alquileres con los que se comparó.
    await cards.nth(1).locator('h3 a').click()
    await expect(page.locator('.quick-view')).toContainText('Alquilada deja 4,6 % neto al año')
    await page.getByTestId('quick-view-detail').click()
    const deal = page.locator('[data-test="sale-yield-deal"]')
    await expect(deal).toContainText('Por qué es una oportunidad para alquilar')
    await expect(deal).toContainText('Averiguá el motivo antes de señar')
    await expect(page.locator('[data-test="sale-yield-annual"]')).toContainText(
      'Entre US$ 870 y US$ 1.040 por mes'
    )
    const comparable = page.locator('[data-test="sale-yield-comparables"] li')
    await expect(comparable).toHaveCount(1)
    await expect(comparable).toContainText('como esta: US$ 930')
    await expect(comparable.getByRole('link')).toHaveAttribute('href', /^\/alquileres\//)
    expect(await fits()).toBeTruthy()
    if (SHOTS) await deal.scrollIntoViewIfNeeded()
    await shot('ficha')
    if (SHOTS) await comparable.scrollIntoViewIfNeeded()
    await shot('ficha-comparables')

    // La página: la misma lista y, debajo, la regla con el error medido.
    await deal.getByRole('link', { name: 'Ver todas las oportunidades' }).click()
    await expect(page).toHaveURL(/\/oportunidades-compra-para-alquilar-uruguay$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Oportunidades de compra para alquilar'
    )
    await expect(boxes).toHaveCount(2)
    await expect(page.locator('#cuanto-le-erramos')).toContainText('12,1 %')
    await expect(page.locator('#cuanto-le-erramos')).toContainText('Resto del país')
    expect(await fits()).toBeTruthy()
    await shot('page')
    await shot('page-full', true)
  })
