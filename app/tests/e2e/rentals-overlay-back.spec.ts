import { expect, test, type Locator, type Page } from '@playwright/test'
import type { RentalOffer, RentalPublicProperty } from '../../utils/rentals'

/**
 * «Atrás cierra el popup» en /alquileres-uruguay y su ficha (composables/useOverlayHistory.ts).
 * Medido en producción el 4/12/2026: con ocho paneles distintos abiertos, Atrás llevaba a la página
 * anterior en los ocho, y a quien llegó de Google lo sacaba del sitio.
 *
 * Cada popup se abre con un CLIC real: el navegador saltea con Atrás las entradas que una página
 * agrega sin un gesto de la persona, y el composable no apila nada sin él (un `element.click()`
 * por `evaluate` no cuenta). Los datos son de prueba y nada se escribe: sólo pasan los GET.
 */
test.use({
  serviceWorkers: 'block',
  extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' },
})
test.setTimeout(120000)

const observedAt = new Date().toISOString()
const photo = (name: string) => `https://rental-overlay-test.example/${name}.png`
const title = 'Apartamento de prueba con terraza'

function offer(id: string, price: number): RentalOffer {
  return {
    source: 'infocasas',
    listingId: `infocasas:${id}`,
    title,
    url: `https://www.infocasas.com.uy/fixture/${id}`,
    price,
    priceUyu: price,
    currency: 'UYU',
    commonExpenses: 1000,
    commonExpensesCurrency: 'UYU',
    sellerName: 'Inmobiliaria de prueba',
    sellerType: 'inmobiliaria',
    image: photo('portada'),
    parkingSpaces: null,
    furnished: null,
    publishedAt: observedAt,
    firstSeen: observedAt,
    lastSeen: observedAt,
    details: {
      description: 'Apartamento luminoso con terraza. Texto del anunciante de prueba.',
      images: [photo('cocina'), photo('terraza')],
    },
  } as RentalOffer
}

function property(key: string, price = 20000): RentalPublicProperty {
  const advert = offer(key, price)
  return {
    key,
    title,
    propertyType: 'apartamento',
    department: 'Montevideo',
    neighborhood: 'Cordón',
    address: '',
    latitude: null,
    longitude: null,
    bedrooms: 1,
    bathrooms: 1,
    area: 45,
    parkingSpaces: null,
    furnished: null,
    petsAllowed: null,
    guarantees: ['anda'],
    price,
    priceUyu: price,
    currency: 'UYU',
    offers: [advert],
    matchingOffer: advert,
    sources: ['infocasas'],
    freshAt: observedAt,
    firstSeen: observedAt,
    lastSeen: observedAt,
  } as RentalPublicProperty
}

async function fixtures(page: Page) {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  // Nada de escrituras: ni alertas, ni reportes, ni analítica.
  await page.route('**/*', route =>
    ['GET', 'HEAD', 'OPTIONS'].includes(route.request().method())
      ? route.continue()
      : route.abort('blockedbyclient')
  )
  await page.route('https://rental-overlay-test.example/**', route =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#67899a"/></svg>',
    })
  )
  await page.route(/\/api\/rentals(?:\/mapa)?(?:\?|$)/, route => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/mapa'))
      return route.fulfill({ json: { points: [], total: 0, located: 0, shown: 0, limit: 3000 } })
    const filtered = url.searchParams.has('priceMin')
    const items = Array.from({ length: filtered ? 1 : 12 }, (_, index) =>
      property(`overlay-fixture-${index}`, filtered ? 22000 : 20000 + index)
    )
    return route.fulfill({
      json: {
        meta: null,
        coverage: null,
        items,
        total: items.length,
        page: 1,
        perPage: 24,
        medianUyu: 20000,
        facets: {
          departments: [{ value: 'Montevideo', count: items.length }],
          neighborhoods: [{ value: 'Cordón', count: items.length }],
          types: [{ value: 'apartamento', count: items.length }],
          sources: [{ value: 'infocasas', count: items.length }],
          priceMaxUyu: 22000,
        },
      },
    })
  })
  await page.route(/\/api\/rentals\/ficha\/[^/?]+(?:\?|$)/, route => {
    const key = decodeURIComponent(new URL(route.request().url()).pathname.split('/').at(-1)!)
    return route.fulfill({
      json: {
        property: property(key),
        usdUyu: 41.5,
        canonicalPath: `/alquileres/${key}`,
        seo: { indexable: false, reasons: ['fixture'], contentUpdatedAt: null },
        market: {
          status: 'insufficient',
          minimumSample: 10,
          sampleSize: 0,
          medianRentUyu: null,
          p25RentUyu: null,
          p75RentUyu: null,
          differencePercent: null,
          scope: null,
        },
        similar: [],
      },
    })
  })
}

async function hydrated(page: Page) {
  await expect
    .poll(
      () =>
        page.evaluate(
          () => (document.getElementById('__nuxt') as any)?.__vue_app__?.$nuxt?.isHydrating
        ),
      { timeout: 60000 }
    )
    .toBe(false)
}

/** Lo de Google: otro documento antes y ninguna entrada del sitio detrás de la página. */
async function arriveDirectly(page: Page) {
  await fixtures(page)
  await page.goto('/acerca', { waitUntil: 'domcontentloaded' })
  await page.goto('/alquileres-uruguay', { waitUntil: 'domcontentloaded' })
  await hydrated(page)
}

/** Desde otra página del sitio, con la lista de prueba ya cargada por el navegador. */
async function arriveFromSite(page: Page, path = '/alquileres-uruguay') {
  await fixtures(page)
  await page.goto('/acerca', { waitUntil: 'domcontentloaded' })
  await hydrated(page)
  await page.evaluate(async target => {
    const app = (document.getElementById('__nuxt') as any).__vue_app__
    await app.config.globalProperties.$router.push(target)
  }, path)
  await expect.poll(() => new URL(page.url()).pathname).toBe(path)
}

/** El traslado del historial terminó: la entrada activa es la de la página, no la de un popup. */
async function settled(page: Page) {
  await expect
    .poll(() => page.evaluate(() => Number((history.state as any)?.cuOverlay || 0)))
    .toBe(0)
}

/** Clic real; antes de la hidratación el botón todavía no abre nada. */
async function openWith(trigger: Locator, popup: Locator) {
  await expect(async () => {
    if (!(await popup.isVisible())) await trigger.click()
    await expect(popup).toBeVisible({ timeout: 1500 })
  }).toPass({ timeout: 30000, intervals: [500, 1000] })
}

const pathname = (page: Page) => new URL(page.url()).pathname

test.describe('celular (390 px)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
  })

  test('llegada directa: Atrás cierra los filtros, Adelante no los reabre y la cruz no deja un Atrás muerto', async ({
    page,
  }) => {
    await arriveDirectly(page)
    const trigger = page.getByTestId('rental-mobile-filters-trigger')
    const drawer = page.getByTestId('rental-mobile-filters-dialog')

    // (a) Atrás cierra el cajón y la persona sigue en alquileres, no en la página anterior.
    await openWith(trigger, drawer)
    await page.goBack()
    await expect(drawer).toBeHidden()
    expect(pathname(page)).toBe('/alquileres-uruguay')
    await expect(trigger).toBeFocused()
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')

    // (f) Adelante hacia la entrada del cajón ya cerrado vuelve sola, sin abrir nada.
    await page.goForward()
    await settled(page)
    await expect(drawer).toBeHidden()
    expect(pathname(page)).toBe('/alquileres-uruguay')

    // (b) Cerrado con la cruz, su entrada se consume: un solo Atrás sale a la página anterior.
    await openWith(trigger, drawer)
    await drawer.getByTestId('rental-filters-cancel').click()
    await expect(drawer).toBeHidden()
    await settled(page)
    await page.goBack()
    await expect.poll(() => pathname(page)).toBe('/acerca')
  })

  test('Guardados y la alerta se cierran con Atrás', async ({ page }) => {
    await arriveDirectly(page)
    const saved = page.locator('#rental-saved')
    const menu = page.getByRole('button', { name: 'Guardar o compartir búsqueda', exact: true })
    await expect(async () => {
      if (!(await saved.isVisible())) {
        await menu.click()
        await page
          .locator('.v-overlay--active .v-list-item')
          .filter({ hasText: /^Mis guardados/ })
          .click({ timeout: 1500 })
      }
      await expect(saved).toBeVisible({ timeout: 1500 })
    }).toPass({ timeout: 30000, intervals: [500, 1000] })
    await page.goBack()
    await expect(saved).toBeHidden()
    expect(pathname(page)).toBe('/alquileres-uruguay')
    await settled(page)

    const alert = page.getByRole('dialog', { name: /^(Nueva|Editar) alerta$/ })
    await openWith(
      page.getByTestId('rental-alert-trigger').filter({ visible: true }).first(),
      alert
    )
    await page.goBack()
    await expect(alert).toBeHidden()
    expect(pathname(page)).toBe('/alquileres-uruguay')
    await settled(page)

    // Ninguno dejó una entrada colgada: el Atrás siguiente es el de la página.
    await page.goBack()
    await expect.poll(() => pathname(page)).toBe('/acerca')
  })

  test('anidados: Atrás cierra sólo el selector de zonas y después el cajón', async ({ page }) => {
    await arriveDirectly(page)
    const drawer = page.getByTestId('rental-mobile-filters-dialog')
    await openWith(page.getByTestId('rental-mobile-filters-trigger'), drawer)
    const zones = page.locator('.zone-picker-dialog .v-overlay__content')
    await openWith(
      drawer.getByRole('button', { name: 'Elegir y comparar zonas', exact: true }),
      zones
    )

    await page.goBack()
    await expect(zones).toBeHidden()
    await expect(drawer).toBeVisible()
    expect(pathname(page)).toBe('/alquileres-uruguay')

    await page.goBack()
    await expect(drawer).toBeHidden()
    expect(pathname(page)).toBe('/alquileres-uruguay')
  })

  test('aplicar filtros y Atrás: vuelve la búsqueda anterior con el cajón cerrado', async ({
    page,
  }) => {
    await arriveFromSite(page)
    await expect(page.locator('.rental-card')).toHaveCount(12)
    const drawer = page.getByTestId('rental-mobile-filters-dialog')
    await openWith(page.getByTestId('rental-mobile-filters-trigger'), drawer)
    await drawer.getByTestId('rental-filter-priceMin').getByRole('spinbutton').fill('20000')
    await drawer.getByTestId('rental-filters-apply').click()
    await expect(drawer).toBeHidden()
    await expect(page.locator('.rental-card')).toHaveCount(1)
    expect(new URL(page.url()).searchParams.get('priceMin')).toBe('20000')

    await page.goBack()
    await expect.poll(() => new URL(page.url()).searchParams.get('priceMin')).toBeNull()
    await expect(page.locator('.rental-card')).toHaveCount(12)
    await expect(drawer).toBeHidden()

    // La entrada del cajón salió antes de la búsqueda nueva: detrás está la página de antes.
    await page.goBack()
    await expect.poll(() => pathname(page)).toBe('/acerca')
  })
})

for (const width of [390, 1280]) {
  test(`ficha a ${width} px: Atrás cierra el visor de fotos y la ficha queda`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await arriveFromSite(page, '/alquileres/overlay-fixture-ficha')
    const detail = page.getByTestId('rental-property-page')
    await expect(detail.locator('h1')).toHaveText(title, { timeout: 30000 })
    const expand = detail.getByRole('button', { name: 'Ampliar la foto 1 de 3', exact: true })
    const viewer = page.getByRole('dialog', { name: `Galería de fotos de ${title}`, exact: true })
    await openWith(expand, viewer)

    await page.goBack()
    await expect(viewer).toBeHidden()
    expect(pathname(page)).toBe('/alquileres/overlay-fixture-ficha')
    await expect(detail.locator('h1')).toBeVisible()
    await expect(expand).toBeFocused()
    await settled(page)

    await page.goBack()
    await expect.poll(() => pathname(page)).toBe('/acerca')
  })
}

test('escritorio: Guardados y la alerta se cierran con Atrás; la cruz no deja un Atrás muerto', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await arriveFromSite(page)
  await expect(page.locator('.rental-card')).toHaveCount(12)
  const saved = page.locator('#rental-saved')
  const savedButton = page.getByRole('button', { name: /^Mis guardados \(\d+\)$/ })
  await openWith(savedButton, saved)
  await page.goBack()
  await expect(saved).toBeHidden()
  expect(pathname(page)).toBe('/alquileres-uruguay')
  await settled(page)

  const alert = page.getByRole('dialog', { name: /^(Nueva|Editar) alerta$/ })
  await openWith(page.getByTestId('rental-alert-trigger').filter({ visible: true }).first(), alert)
  await page.goBack()
  await expect(alert).toBeHidden()
  expect(pathname(page)).toBe('/alquileres-uruguay')
  await settled(page)

  await openWith(savedButton, saved)
  await saved.getByRole('button', { name: 'Cerrar', exact: true }).click()
  await expect(saved).toBeHidden()
  await settled(page)
  await page.goBack()
  await expect.poll(() => pathname(page)).toBe('/acerca')
})
