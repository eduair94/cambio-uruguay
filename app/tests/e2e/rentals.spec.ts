import { resolve } from 'node:path'
import { expect, test, type Locator, type Page, type Request } from '@playwright/test'
import type {
  RentalCoverage,
  RentalMapPoint,
  RentalOffer,
  RentalProperty,
  RentalsResponse,
} from '../../utils/rentals'
import { RENTAL_SAVED_STORAGE_ID } from '../../utils/rentalSaved'
import { siteBarsSettled } from './support/siteBars'

// Synthetic browser fixtures only. No production listing or storage is modified by these tests.
const day = '2026-09-04'
const diagnostics = new WeakMap<
  Page,
  { errors: string[]; failed: string[]; pending: Map<Request, { path: string; start: number }> }
>()
const mapRequests = new WeakMap<Page, URL[]>()
const detailRequests = new WeakMap<Page, URL[]>()
const listRequests = new WeakMap<Page, URL[]>()
function offer(
  listingId: string,
  price: number,
  commonExpenses: number | null,
  source: RentalOffer['source'] = 'infocasas'
): RentalOffer {
  return {
    listingId,
    source,
    url: `https://example.com/rental-test/${listingId}`,
    title: listingId,
    price,
    currency: 'UYU',
    priceUyu: price,
    commonExpenses,
    commonExpensesCurrency: commonExpenses === null ? null : 'UYU',
    sellerName: 'Anunciante de prueba',
    sellerType: 'particular',
    image: null,
    parkingSpaces: null,
    furnished: null,
    publishedAt: `${day}T10:00:00.000Z`,
    firstSeen: day,
    lastSeen: day,
  }
}

function property(
  key: string,
  title: string,
  bedrooms: number,
  offers: RentalOffer[],
  petsAllowed: true | null = null
): RentalProperty {
  return {
    key,
    title,
    propertyType: 'apartamento',
    department: 'Montevideo',
    neighborhood: 'Cordón',
    address: 'Dirección de prueba',
    addressKey: key,
    latitude: -34.9,
    longitude: -56.16,
    bedrooms,
    bathrooms: 1,
    area: 45,
    parkingSpaces: null,
    furnished: null,
    petsAllowed,
    guarantees: ['anda'],
    price: offers[0].price,
    priceUyu: offers[0].priceUyu,
    currency: 'UYU',
    // These fixtures explicitly publish the same accepted terms in each advert;
    // a group-level flag alone no longer makes an individual offer satisfy them.
    offers: offers.map((item): RentalOffer => ({ ...item, petsAllowed, guarantees: ['anda'] })),
    sources: [...new Set(offers.map(item => item.source))],
    freshAt: day,
    firstSeen: day,
    lastSeen: day,
  }
}

const fixtureProperties = [
  property('e2e-zero', 'Prueba: estudio sin gastos comunes', 0, [offer('zero', 24_000, 0)], true),
  property('e2e-unknown', 'Prueba: gastos comunes desconocidos', 1, [
    offer('unknown', 18_000, null),
  ]),
  property('e2e-multiple', 'Prueba: dos avisos de una propiedad', 2, [
    offer('multiple-low-rent', 20_000, 8_000, 'mercadolibre'),
    offer('multiple-low-total', 22_000, 1_000),
  ]),
]
fixtureProperties[1].neighborhood = 'Malvín'
fixtureProperties[2].neighborhood = 'Pocitos'

// Global indexed properties deliberately differ from filtered results and the last scrape.
// A property may occur on multiple portals, so these source counts do not add up to the total.
const fixtureCoverage: RentalCoverage = {
  computedAt: `${day}T12:05:00.000Z`,
  properties: 3500,
  sources: [
    { key: 'mercadolibre', properties: 2468 },
    { key: 'infocasas', properties: 1234 },
    { key: 'facebook', properties: 321 },
    { key: 'casasweb', properties: 456 },
    { key: 'elpais', properties: 0 },
    { key: 'tiktok', properties: 12 },
    { key: 'instagram', properties: 9 },
    { key: 'facebookreels', properties: 4 },
    { key: 'alquileresuy', properties: 7 },
  ],
}

function fixtureResponse(url: URL, copies = 1): RentalsResponse {
  const max = Number(url.searchParams.get('monthlyMax')) || Infinity
  const pets = url.searchParams.get('pets') === '1'
  const neighborhoods = (
    url.searchParams.get('neighborhoods') ||
    url.searchParams.get('neighborhood') ||
    ''
  )
    .split(',')
    .filter(Boolean)
  const areaMin = Number(url.searchParams.get('areaMin')) || 0
  const items = fixtureProperties.flatMap(item => {
    if (pets && !item.petsAllowed) return []
    if (neighborhoods.length && !neighborhoods.includes(item.neighborhood)) return []
    if (areaMin && (item.area === null || item.area < areaMin)) return []
    const matches = item.offers.filter(candidate => {
      if (max === Infinity) return true
      return (
        candidate.commonExpenses !== null && candidate.priceUyu + candidate.commonExpenses <= max
      )
    })
    if (!matches.length) return []
    return Array.from({ length: copies }, (_, index) => ({
      ...item,
      key: copies === 1 ? item.key : `${item.key}-${index}`,
      title: copies === 1 ? item.title : `${item.title} ${index + 1}`,
      matchingOffer: matches[0],
    }))
  })
  return {
    meta: {
      key: 'uy-rentals',
      generatedAt: `${day}T12:00:00.000Z`,
      mode: 'full',
      durationMs: 1,
      usdUyu: 40,
      properties: 3,
      offers: 4,
      merged: 1,
      sources: [
        { key: 'infocasas', ok: true, listings: 3, note: 'test fixture' },
        { key: 'mercadolibre', ok: true, listings: 1, note: 'test fixture' },
      ],
    },
    coverage: fixtureCoverage,
    items,
    total: items.length,
    page: 1,
    perPage: 24,
    medianUyu: 20_000,
    facets: {
      departments: [{ value: 'Montevideo', count: 3 }],
      neighborhoods: ['Cordón', 'Malvín', 'Pocitos'].map(value => ({ value, count: copies })),
      types: [{ value: 'apartamento', count: 3 }],
      sources: [
        { value: 'infocasas', count: 3 },
        { value: 'mercadolibre', count: 1 },
      ],
      priceMaxUyu: 24_000,
    },
  }
}

const mapFixturePhoto = 'https://example.com/rental-test/map-photo.png'

function detailFixture(url: URL) {
  const key = decodeURIComponent(url.pathname.split('/').at(-1) || '')
  const item = fixtureResponse(url).items.find(candidate => candidate.key === key)
  if (!item) return null
  const publicProperty = { ...item }
  Reflect.deleteProperty(publicProperty, 'addressKey')
  publicProperty.offers = item.offers.map(candidate => ({
    ...candidate,
    title: item.title,
    guarantees: item.guarantees,
    image:
      key === 'e2e-multiple' && candidate.listingId === item.matchingOffer?.listingId
        ? mapFixturePhoto
        : null,
  }))
  publicProperty.matchingOffer = publicProperty.offers.find(
    candidate => candidate.listingId === item.matchingOffer?.listingId
  )
  return { property: publicProperty, usdUyu: 40 }
}

function mapFixturePoint(item: RentalProperty, lat: number, lng: number): RentalMapPoint {
  const matched = item.matchingOffer ?? item.offers[0]
  return {
    key: item.key,
    lat,
    lng,
    price: matched.price,
    currency: matched.currency,
    neighborhood: item.neighborhood,
  }
}

async function mockMapPoints(page: Page, points: RentalMapPoint[], total = points.length) {
  await page.route(/\/api\/rentals\/mapa(?:\?|$)/, async route => {
    mapRequests.get(page)!.push(new URL(route.request().url()))
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ points, total, located: total, shown: points.length, limit: 3000 }),
    })
  })
}

async function openMobileFilters(page: Page) {
  const dialog = page.getByTestId('rental-mobile-filters-dialog')
  const trigger = page.getByTestId('rental-mobile-filters-trigger')
  await expect(async () => {
    if ((await trigger.getAttribute('aria-expanded')) !== 'true') await trigger.click()
    await expect(dialog).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 90_000, intervals: [250, 500, 1000] })
  return dialog
}

async function submitFilters(page: Page) {
  await page.getByTestId('rental-filters-apply').click()
}

async function expectInsideViewport(locator: Locator, page: Page) {
  await expect(locator).toBeVisible()
  await expect
    .poll(async () => {
      const box = await locator.boundingBox()
      const viewport = page.viewportSize()!
      return (
        !!box &&
        box.x >= -1 &&
        box.y >= -1 &&
        box.x + box.width <= viewport.width + 1 &&
        box.y + box.height <= viewport.height + 1
      )
    })
    .toBe(true)
}

/** [x, y, width, height] rounded to the pixel, or null while the element has no box. */
async function roundedBox(locator: Locator) {
  const box = await locator.boundingBox()
  return box && [box.x, box.y, box.width, box.height].map(value => Math.round(value))
}

async function expectSelectedMarkerClear(page: Page, marker: Locator, panel: Locator) {
  await expect(marker).toHaveClass(/casa-pin--selected/)
  await expect
    .poll(
      async () => {
        const [point, frame, detail] = await Promise.all([
          marker.boundingBox(),
          page.locator('.rentals-map__frame').boundingBox(),
          panel.boundingBox(),
        ])
        if (!point || !frame || !detail) return false
        const viewport = page.viewportSize()!
        const overlaps =
          Math.min(point.x + point.width, detail.x + detail.width) > Math.max(point.x, detail.x) &&
          Math.min(point.y + point.height, detail.y + detail.height) > Math.max(point.y, detail.y)
        return (
          point.width >= 44 &&
          point.height >= 44 &&
          point.x >= Math.max(0, frame.x) - 1 &&
          point.y >= Math.max(0, frame.y) - 1 &&
          point.x + point.width <= Math.min(viewport.width, frame.x + frame.width) + 1 &&
          point.y + point.height <= Math.min(viewport.height, frame.y + frame.height) + 1 &&
          !overlaps
        )
      },
      { message: 'The complete 44px selected marker must remain visible outside its detail panel' }
    )
    .toBe(true)
}

function mapPosition(marker: Locator) {
  return marker.evaluate(element => {
    const map = element.closest('.leaflet-container')!
    const frame = map.getBoundingClientRect()
    const point = element.getBoundingClientRect()
    const pane = map.querySelector('.leaflet-map-pane')!
    const zoomProxy = map.querySelector('.leaflet-proxy')
    return {
      scrollY: window.scrollY,
      markerX: point.x - frame.x,
      markerY: point.y - frame.y,
      mapTransform: getComputedStyle(pane).transform,
      cameraTransform: zoomProxy ? getComputedStyle(zoomProxy).transform : null,
    }
  })
}

async function closeMapDetailPreservingContext(panel: Locator, marker: Locator) {
  const before = await mapPosition(marker)
  await panel.getByTestId('rental-map-detail-close').click()
  await expect(panel).not.toBeVisible()
  await expect(marker).toBeFocused()
  await expect(marker).not.toHaveClass(/casa-pin--selected/)
  await expect
    .poll(async () => {
      const after = await mapPosition(marker)
      return {
        documentMoved: Math.abs(after.scrollY - before.scrollY) > 1,
        markerMoved:
          Math.abs(after.markerX - before.markerX) > 1 ||
          Math.abs(after.markerY - before.markerY) > 1,
        mapPanned: after.mapTransform !== before.mapTransform,
        cameraChanged: after.cameraTransform !== before.cameraTransform,
      }
    })
    .toEqual({ documentMoved: false, markerMoved: false, mapPanned: false, cameraChanged: false })
}

async function openAdvanced(page: Page) {
  if ((page.viewportSize()?.width ?? 1440) < 960) await openMobileFilters(page)
  const group = page.locator('#rental-advanced')
  await expect(group).toBeVisible({ timeout: 90_000 })
  if (!(await group.evaluate(element => element.classList.contains('v-expansion-panel--active'))))
    await group.locator(':scope > .v-expansion-panel-title').click()
  await expect(group).toHaveClass(/v-expansion-panel--active/)
}

async function revealFilterGroup(field: Locator) {
  const group = field.locator(
    'xpath=ancestor::div[contains(concat(" ", normalize-space(@class), " "), " v-expansion-panel ")][1]'
  )
  if (await group.count()) {
    if (!(await group.evaluate(element => element.classList.contains('v-expansion-panel--active'))))
      await group.locator(':scope > .v-expansion-panel-title').click()
  }
  await expect(field).toBeVisible()
}

/**
 * The applied filters above the results: 36px chips with 8px between rows, so each removal target
 * sits 44px from the one above and below (DirectoryFilterChips). Two or more fold into one line of text
 * that opens them.
 */
async function expectAppliedChipTargets(page: Page) {
  const buttons = page.locator('.rentals-chips .v-chip__close')
  await page.evaluate(() => window.scrollTo(0, 0))
  const total = await buttons.count()
  expect(total).toBeGreaterThan(0)
  if (total > 1) {
    await expect(buttons.filter({ visible: true })).toHaveCount(0)
    const summary = page.getByTestId('active-filters-summary')
    expect((await summary.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await summary.click()
    await expect(summary).toHaveAttribute('aria-expanded', 'true')
  }
  await expect(buttons.filter({ visible: true })).toHaveCount(total)
  const boxes = []
  for (const button of await buttons.all()) {
    await button.click({ trial: true })
    const box = (await button.boundingBox())!
    expect(box.width).toBeGreaterThanOrEqual(36)
    expect(box.height).toBeGreaterThanOrEqual(36)
    boxes.push({ x: box.x + box.width / 2, y: box.y + box.height / 2 })
  }
  boxes.forEach((box, index) => {
    for (const other of boxes.slice(index + 1))
      expect(Math.hypot(box.x - other.x, box.y - other.y)).toBeGreaterThanOrEqual(43.5)
  })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}

async function expectMobileChipTargets(buttons: Locator, width: number) {
  const boxes = await buttons.evaluateAll(elements =>
    elements.map(element => {
      const { left, right, top, bottom, width, height } = element.getBoundingClientRect()
      return { left, right, top, bottom, width, height }
    })
  )
  expect(boxes.length).toBeGreaterThan(0)
  for (const box of boxes) {
    expect(box.width).toBeGreaterThanOrEqual(44)
    expect(box.height).toBeGreaterThanOrEqual(44)
    expect(box.left).toBeGreaterThanOrEqual(0)
    expect(box.right).toBeLessThanOrEqual(width)
  }
  for (let index = 0; index < boxes.length; index++) {
    for (const other of boxes.slice(index + 1)) {
      const box = boxes[index]
      const overlaps =
        Math.min(box.right, other.right) > Math.max(box.left, other.left) &&
        Math.min(box.bottom, other.bottom) > Math.max(box.top, other.top)
      expect(overlaps, 'Chip removal targets must not overlap').toBe(false)
    }
  }
}

async function expectInputLabelClear(input: Locator) {
  const { geometry, animationFrames } = await input.evaluate(async element => {
    const input = element as HTMLInputElement
    const fieldLabels = [...input.closest('.v-field')!.querySelectorAll('label')]
    const visibleLabels = () =>
      fieldLabels.flatMap(label => {
        const style = getComputedStyle(label)
        if (style.visibility !== 'visible' || Number(style.opacity) === 0) return []
        const range = document.createRange()
        range.selectNodeContents(label)
        return [
          {
            text: label.textContent,
            fragments: [...range.getClientRects()]
              .filter(rect => rect.width && rect.height)
              .map(({ left, right, top, bottom }) => ({ left, right, top, bottom })),
          },
        ]
      })
    const nextFrame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
    const animationFrames = [visibleLabels()]
    // Vuetify starts its floating-label animation in requestAnimationFrame. Capture every
    // visible state, including the original label, then wait for the native motion to finish.
    await nextFrame()
    const animations = fieldLabels
      .flatMap(label => label.getAnimations())
      .filter(animation => Number.isFinite(animation.effect?.getComputedTiming().endTime))
    let animating = animations.length > 0
    const finished = Promise.allSettled(animations.map(animation => animation.finished)).then(
      () => {
        animating = false
      }
    )
    while (animating) {
      animationFrames.push(visibleLabels())
      await nextFrame()
    }
    await finished
    const labels = visibleLabels()
    animationFrames.push(labels)
    const box = input.getBoundingClientRect()
    const style = getComputedStyle(input)
    const context = document.createElement('canvas').getContext('2d')!
    context.font = style.font
    const left = box.left + Number.parseFloat(style.paddingLeft)
    const valueLine = {
      left,
      right: left + context.measureText(input.value).width,
      top: box.top + Number.parseFloat(style.paddingTop),
      bottom: box.bottom - Number.parseFloat(style.paddingBottom),
    }
    return {
      geometry: { valueLine, labels: labels.flatMap(label => label.fragments) },
      animationFrames,
    }
  })
  for (const labels of animationFrames) {
    expect(labels.length, 'A field label must remain visible during its animation').toBeGreaterThan(
      0
    )
    for (const label of labels) {
      // A clipped label can expose multiple Range fragments on the same line in Chromium.
      const lines = new Set(label.fragments.map(({ top, bottom }) => `${top}:${bottom}`))
      expect(lines.size, `The visible field label wraps: ${JSON.stringify(label)}`).toBe(1)
    }
  }
  expect(geometry.labels.length).toBeGreaterThan(0)
  for (const label of geometry.labels) {
    const overlaps =
      Math.min(label.right, geometry.valueLine.right) >
        Math.max(label.left, geometry.valueLine.left) &&
      Math.min(label.bottom, geometry.valueLine.bottom) >
        Math.max(label.top, geometry.valueLine.top)
    expect(
      overlaps,
      `The visible field label overlaps its value: ${JSON.stringify(geometry)}`
    ).toBe(false)
  }
}

async function startFixtureSearch(page: Page, expectedCount = 3) {
  // The initial SSR fetch runs outside the browser interception. Submitting page 2 as page 1
  // changes the route and loads our fixture through the real hydrated form and client fetch.
  await page.goto('/alquileres-uruguay?page=2', { waitUntil: 'domcontentloaded' })
  await expect(async () => {
    // The sidebar renders its fields in SSR too; a visible form alone does not prove hydration.
    if (new URL(page.url()).searchParams.has('page')) {
      await openAdvanced(page)
      await submitFilters(page)
    }
    await expect(page.locator('.rental-card')).toHaveCount(expectedCount, { timeout: 1000 })
    await expect(page).toHaveURL(/\/alquileres-uruguay$/, { timeout: 1000 })
  }).toPass({ timeout: 90_000, intervals: [250, 500, 1000] })
  if ((page.viewportSize()?.width ?? 1440) < 960) {
    await expect(page.getByTestId('rental-mobile-filters-dialog')).not.toBeVisible()
    await expect(page.locator('#rental-results')).toBeFocused()
  }
}

async function applyBudget(page: Page, value: string) {
  const field = page.getByRole('spinbutton', {
    name: 'Presupuesto mensual máximo ($)',
    exact: true,
    includeHidden: true,
  })
  await revealFilterGroup(field)
  await field.fill(value)
  await submitFilters(page)
  await expect(page).toHaveURL(new RegExp(`monthlyMax=${value}`))
}

test.use({
  extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' },
  // These tests intercept the API; a production PWA worker would bypass that interception.
  serviceWorkers: 'block',
})

test.describe('rental directory', () => {
  test.setTimeout(180_000)

  test.beforeEach(async ({ context, page }, testInfo) => {
    const log = {
      errors: [] as string[],
      failed: [] as string[],
      pending: new Map<Request, { path: string; start: number }>(),
    }
    diagnostics.set(page, log)
    mapRequests.set(page, [])
    detailRequests.set(page, [])
    listRequests.set(page, [])
    page.on('pageerror', error => log.errors.push(error.stack || error.message))
    page.on('request', request => {
      const url = new URL(request.url())
      log.pending.set(request, { path: `${url.origin}${url.pathname}`, start: Date.now() })
    })
    page.on('requestfinished', request => log.pending.delete(request))
    page.on('requestfailed', request => {
      const pending = log.pending.get(request)
      if (pending) log.failed.push(`${pending.path}: ${request.failure()?.errorText}`)
      log.pending.delete(request)
    })
    const cookieDomain = new URL(testInfo.project.use.baseURL || 'http://localhost:3311').hostname
    await context.addCookies([
      { name: 'lang', value: 'es', domain: cookieDomain, path: '/' },
      { name: 'cu_consent', value: 'denied', domain: cookieDomain, path: '/' },
    ])
    await page.route(mapFixturePhoto, route =>
      route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
          'base64'
        ),
      })
    )
    await page.route(/\/api\/rentals\/propiedad\/[^/?]+(?:\?|$)/, async route => {
      const url = new URL(route.request().url())
      detailRequests.get(page)!.push(url)
      const response = detailFixture(url)
      await route.fulfill({
        status: response ? 200 : 404,
        contentType: 'application/json',
        body: JSON.stringify(response ?? { statusCode: 404, message: 'Fixture not found' }),
      })
    })
    await page.route(/\/api\/rentals\/ficha\/[^/?]+(?:\?|$)/, async route => {
      const url = new URL(route.request().url())
      const detail = detailFixture(url)
      await route.fulfill({
        status: detail ? 200 : 404,
        contentType: 'application/json',
        body: JSON.stringify(
          detail
            ? {
                ...detail,
                canonicalPath: `/alquileres/${detail.property.key}`,
                seo: { indexable: false, reasons: ['fixture'], contentUpdatedAt: null },
                market: {
                  status: 'insufficient',
                  minimumSample: 10,
                  sampleSize: 2,
                  medianRentUyu: null,
                  p25RentUyu: null,
                  p75RentUyu: null,
                  differencePercent: null,
                  scope: {
                    department: 'Montevideo',
                    neighborhood: detail.property.neighborhood,
                    propertyType: 'apartamento',
                    bedrooms: detail.property.bedrooms,
                  },
                },
                similar: [],
              }
            : { statusCode: 404, message: 'Fixture not found' }
        ),
      })
    })
    await page.route(/\/api\/rentals(?:\/mapa)?(?:\?|$)/, async route => {
      const url = new URL(route.request().url())
      if (url.pathname === '/api/rentals/mapa') {
        mapRequests.get(page)!.push(url)
        const response = fixtureResponse(url)
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            points: response.items.map(item => ({
              key: item.key,
              lat: item.latitude,
              lng: item.longitude,
              price: item.matchingOffer!.price,
              currency: item.currency,
              bedrooms: item.bedrooms,
              area: item.area,
              neighborhood: item.neighborhood,
              offers: item.offers.length,
              url: item.matchingOffer!.url,
            })),
            total: response.total,
            located: response.total,
            shown: response.total,
            limit: 3000,
          }),
        })
        return
      }
      if (url.pathname !== '/api/rentals') return route.continue()
      listRequests.get(page)!.push(url)
      const response = fixtureResponse(
        url,
        testInfo.title.startsWith('applies monthly cost')
          ? 8
          : testInfo.title.startsWith('opens mobile filters')
            ? 4
            : 1
      )
      // The mobile case also exercises navigation across many result pages.
      if (testInfo.title.startsWith('keeps mobile')) {
        response.total = 2400
        response.page = Number(url.searchParams.get('page')) || 1
      }
      if (testInfo.title.startsWith('keeps global indexed')) {
        // El País imports adverts since its operator authorised it (2026-09-05). This fixture keeps
        // exercising the external-only card because that is still a reachable state: it is what
        // `RENTALS_ELPAIS_ENABLED=0` serves the day the permission is withdrawn, and the card has
        // to stay distinct from "this portal failed".
        response.meta!.sources.push({
          key: 'elpais',
          ok: false,
          access: 'external_only',
          listings: 0,
          note: 'test fixture external directory',
        })
        response.meta!.sources.push({
          key: 'facebook',
          ok: false,
          listings: 0,
          note: 'test fixture unavailable',
        })
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(response),
      })
    })
  })

  test.afterEach(async ({ page }, testInfo) => {
    if (testInfo.status === testInfo.expectedStatus) return
    const screen = (page.viewportSize()?.width ?? 1440) < 600 ? 'mobile' : 'desktop'
    await page
      .screenshot({ path: resolve('..', `rentals-e2e-${screen}-failure.png`), timeout: 10_000 })
      .catch(() => undefined)
    const log = diagnostics.get(page)
    if (!log) return
    const overflow = await page
      .evaluate(() => ({
        viewport: window.innerWidth,
        document: document.documentElement.scrollWidth,
        elements: [...document.querySelectorAll('body *')]
          .filter(element => {
            const rect = element.getBoundingClientRect()
            if (!rect.width || rect.right <= window.innerWidth + 1 || rect.left < 0) return false
            for (let parent = element.parentElement; parent; parent = parent.parentElement) {
              if (['auto', 'scroll', 'hidden', 'clip'].includes(getComputedStyle(parent).overflowX))
                return false
            }
            return true
          })
          .slice(0, 30)
          .map(element => ({
            tag: element.tagName,
            class: element.getAttribute('class'),
            right: element.getBoundingClientRect().right,
            width: element.getBoundingClientRect().width,
          })),
      }))
      .catch(() => null)
    await testInfo.attach('browser-diagnostics', {
      body: JSON.stringify(
        {
          errors: log.errors,
          failed: log.failed,
          overflow,
          pending: [...log.pending.values()].map(item => ({
            path: item.path,
            elapsedMs: Date.now() - item.start,
          })),
        },
        null,
        2
      ),
      contentType: 'application/json',
    })
  })

  test('property page compares adverts, calculates a budget and returns to the same search', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1000 })
    await startFixtureSearch(page)
    // Desde el 9/12/2026 tocar la tarjeta abre la vista rápida; la ficha se abre desde ahí.
    await page.locator('.rental-card h3 a').filter({ hasText: 'Prueba: dos avisos' }).click()
    await page.getByTestId('quick-view-detail').click()
    await expect(page).toHaveURL(/\/alquileres\/e2e-multiple$/)
    const detail = page.getByTestId('rental-property-page')
    await expect(detail.locator('h1')).toHaveText('Prueba: dos avisos de una propiedad')
    await expect(detail.locator('.rental-page__monthly-total')).toContainText('$ 28.000')
    await detail
      .getByRole('button', { name: 'Usar este aviso para calcular', exact: true })
      .nth(1)
      .click()
    await expect(detail.locator('.rental-page__monthly-total')).toContainText('$ 23.000')
    await expect(detail.locator('a[rel="canonical"]')).toHaveCount(0)
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute(
      'href',
      /\/alquileres\/e2e-multiple$/
    )
    const planner = page.getByTestId('rental-budget')
    await planner.locator('.v-expansion-panel-title').click()
    await planner
      .getByRole('textbox', { name: 'Servicios y otros gastos por mes ($)', exact: true })
      .fill('3000')
    await planner
      .getByRole('textbox', {
        name: 'Garantía, comisión y mudanza: extras de entrada ($)',
        exact: true,
      })
      .fill('20000')
    await planner
      .getByRole('textbox', { name: 'Tu presupuesto mensual ($)', exact: true })
      .fill('25000')
    await expect(planner.locator('.rental-budget__result')).toContainText('$ 26.000')
    await expect(planner.locator('.rental-budget__result')).toContainText('$ 46.000')
    await expect(planner.locator('.rental-budget__result')).toContainText(
      'Supera tu presupuesto en $ 1.000'
    )
    await detail
      .locator('.rental-page__tools')
      .getByRole('button', { name: 'Guardar propiedad', exact: true })
      .click()
    await expect(
      detail
        .locator('.rental-page__tools')
        .getByRole('button', { name: 'Quitar de favoritos', exact: true })
    ).toBeVisible()
    await detail.getByRole('link', { name: 'Volver a mi búsqueda', exact: true }).click()
    // Viniendo de la búsqueda, «Volver» es el «atrás» del historial (3/12/2026): la misma URL, sin
    // el `#rental-results` que arrancaba en el primer aviso, y el aviso abierto otra vez a la vista.
    await expect(page).toHaveURL(/\/alquileres-uruguay$/)
    await expect(
      page.locator('.rental-card h3 a').filter({ hasText: 'Prueba: dos avisos' })
    ).toBeInViewport()
    await expect(page.getByRole('button', { name: 'Mis guardados (1)', exact: true })).toBeVisible()
  })

  test('mobile property page keeps contact reachable and unknown expenses explicit', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 740 })
    await startFixtureSearch(page)
    await page
      .locator('.rental-card h3 a')
      .filter({ hasText: 'Prueba: gastos comunes desconocidos' })
      .click()
    await page.getByTestId('quick-view-detail').click()
    await expect(page).toHaveURL(/\/alquileres\/e2e-unknown$/)
    const detail = page.getByTestId('rental-property-page')
    await expect(detail.locator('.rental-page__monthly-total')).toContainText('No informado')
    const planner = page.getByTestId('rental-budget')
    await planner.locator('.v-expansion-panel-title').click()
    await planner
      .getByRole('textbox', { name: 'Tu estimación de gastos comunes ($)', exact: true })
      .fill('1000')
    await planner
      .getByRole('textbox', { name: 'Servicios y otros gastos por mes ($)', exact: true })
      .fill('500')
    await expect(planner.locator('.rental-budget__result')).toContainText('$ 19.500')
    await expect(planner).toContainText('Incluye tu estimación de gastos comunes')
    await expect(detail.locator('.rental-page__monthly-total')).toContainText('No informado')
    await detail.locator('.rental-page__questions input').first().check()
    await expect(detail.locator('.rental-page__questions input').first()).toBeChecked()
    const contact = detail
      .locator('.rental-page__mobile-action')
      .getByRole('link', { name: 'Consultar aviso original', exact: true })
    await expectInsideViewport(contact, page)
    expect((await contact.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true
    )
    expect(
      await planner
        .locator('input')
        .first()
        .evaluate(input => parseFloat(getComputedStyle(input).fontSize))
    ).toBeGreaterThanOrEqual(16)
    await page.screenshot({ path: resolve('..', 'rentals-e2e-property-mobile.png') })
  })

  test('applies monthly cost from one offer and restores filters on browser Back', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await startFixtureSearch(page, 24)
    const sidebar = page.locator('aside.rentals-sidebar')
    const results = page.locator('#rental-results')
    await expect(sidebar).toBeVisible()
    await expect
      .poll(async () => {
        const left = await sidebar.boundingBox()
        const right = await results.boundingBox()
        return !!left && !!right && left.x + left.width < right.x
      })
      .toBe(true)
    const deepCard = page.locator('.rental-card').nth(15)
    await deepCard.scrollIntoViewIfNeeded()
    // These fixtures have no photo: the title's link covers the whole card.
    await deepCard.click({ trial: true })
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(1800)
    const resultScroll = await page.evaluate(() => window.scrollY)
    const apply = sidebar.getByTestId('rental-filters-apply')
    const reset = sidebar.getByTestId('rental-filters-reset')
    await expectInsideViewport(apply, page)
    await expectInsideViewport(reset, page)
    const filterScroll = sidebar.locator('.rental-search__scroll')
    await filterScroll.evaluate(element => {
      element.scrollTop = element.scrollHeight
    })
    await expect.poll(() => filterScroll.evaluate(element => element.scrollTop)).toBeGreaterThan(0)
    await expectInsideViewport(apply, page)
    await expectInsideViewport(reset, page)
    const neighborhoods = page.getByRole('combobox', { name: 'Barrios o localidades', exact: true })
    await neighborhoods.scrollIntoViewIfNeeded()
    await expectInsideViewport(neighborhoods, page)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(resultScroll, 0)
    await neighborhoods.fill('cordon')
    await page.getByRole('option', { name: 'Cordón', exact: true }).click()
    await page.keyboard.press('Escape')
    await expect(page.locator('.rental-search .v-chip')).toContainText(['Cordón'])
    await page.getByTestId('rental-filters-reset').click()
    await expect(page.locator('.rental-search .v-chip')).toHaveCount(0)
    await expect(results).toBeFocused()
    await deepCard.scrollIntoViewIfNeeded()
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(1800)
    await applyBudget(page, '25000')
    await expect(page.locator('.rental-card')).toHaveCount(16)
    await expect(results).toBeFocused()
    await expectInsideViewport(results.getByRole('heading', { level: 2 }), page)
    await expect(page.getByRole('heading', { name: fixtureProperties[1].title })).toHaveCount(0)
    const multiple = page
      .locator('.rental-card')
      .filter({ hasText: fixtureProperties[2].title })
      .first()
    await expect(multiple.locator('.rental-card__price')).toContainText('$ 23.000')
    await expect(multiple.locator('.rental-card__cost-label')).toContainText('Alquiler + gastos')
    await expect(multiple.locator('.rental-card__expenses')).toContainText('$ 22.000')
    await expect(multiple.locator('.rental-card__expenses')).toContainText('$ 1.000')

    // "Admite mascotas" lives in the collapsed "Características" group since the filters were
    // grouped; a person opens it first, and so does the test (again after Back, if it closed).
    await openAdvanced(page)
    await page.getByRole('checkbox', { name: 'Admite mascotas', exact: true }).check()
    await submitFilters(page)
    await expect(page).toHaveURL(/pets=1/)
    await expect(page.locator('.rental-card')).toHaveCount(8)
    await page.goBack()
    await expect(page).toHaveURL(/monthlyMax=25000$/)
    await expect(page.locator('.rental-card')).toHaveCount(16)
    await openAdvanced(page)
    await expect(
      page.getByRole('checkbox', { name: 'Admite mascotas', exact: true })
    ).not.toBeChecked()
    await expect(
      page.getByRole('spinbutton', { name: 'Presupuesto mensual máximo ($)', exact: true })
    ).toHaveValue('25000')
  })

  test('keeps global indexed coverage distinct from filtered results and the last scrape', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 740 })
    await startFixtureSearch(page)
    const coverage = page.locator('#rental-coverage')
    await coverage.locator('.v-expansion-panel-title').click()
    const summary = page.getByTestId('rental-coverage-summary')
    await expect(summary).toHaveText('3.500 resultados visibles en el índice')
    const expectedSources = [
      ['mercadolibre', 'Mercado Libre', '2.468 resultados'],
      ['infocasas', 'InfoCasas', '1.234 resultados'],
      ['facebook', 'Facebook Marketplace', '321 resultados'],
      ['casasweb', 'Casasweb', '456 resultados'],
      ['elpais', 'Inmuebles El País', 'Consulta externa'],
      ['tiktok', 'TikTok', '12 resultados'],
      ['instagram', 'Instagram', '9 resultados'],
      ['facebookreels', 'Facebook Reels', '4 resultados'],
      ['alquileresuy', 'alquileres.uy', '7 resultados'],
    ]
    for (const [key, name, count] of expectedSources) {
      const source = page.getByTestId(`rental-coverage-source-${key}`)
      await expect(source).toContainText(name)
      await expect(source).toContainText(count)
    }
    await expect(page.getByTestId('rental-coverage-source-facebook')).toContainText(
      'No se pudo actualizar en los últimos repasos.'
    )
    const externalSource = page.getByTestId('rental-coverage-source-elpais')
    await expect(externalSource).not.toContainText('0 resultados')
    await expect(externalSource).not.toContainText('No se pudo actualizar')
    await expect(page.locator('.rentals-head [role="alert"]')).toContainText('Facebook Marketplace')
    await expect(page.locator('.rentals-head [role="alert"]')).not.toContainText(
      'Inmuebles El País'
    )
    await expect(page.locator('.rentals-provenance')).not.toContainText('Inmuebles El País')
    await expect(coverage.getByRole('link', { name: 'Inmuebles El País' })).toHaveAttribute(
      'href',
      'https://inmuebles.elpais.com.uy/'
    )
    const before = (await coverage.locator('.rentals-coverage-sources').textContent()) ?? ''
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(320)

    await openMobileFilters(page)
    await applyBudget(page, '25000')
    await expect(page.getByTestId('rental-mobile-filters-dialog')).not.toBeVisible()
    await expect(page.locator('.rental-card')).toHaveCount(2)
    await expect(page.locator('#rental-results h2')).toHaveText('2 propiedades')
    await coverage.locator('.v-expansion-panel-title').scrollIntoViewIfNeeded()
    await expect(summary).toHaveText('3.500 resultados visibles en el índice')
    await expect(coverage.locator('.rentals-coverage-sources')).toHaveText(before)
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(320)
  })

  test('clears an invalid unsubmitted draft even when the URL has no filters', async ({ page }) => {
    await startFixtureSearch(page)
    await page.getByRole('spinbutton', { name: 'Alquiler desde ($)', exact: true }).fill('40000')
    await page.getByRole('spinbutton', { name: 'Alquiler hasta ($)', exact: true }).fill('20000')
    await submitFilters(page)
    await expect(
      page.getByRole('alert').filter({ hasText: 'El mínimo no puede ser mayor que el máximo.' })
    ).toBeVisible()
    await page.getByTestId('rental-filters-reset').click()
    await expect(
      page.getByRole('spinbutton', { name: 'Alquiler desde ($)', exact: true })
    ).toHaveValue('')
    await expect(
      page.getByRole('spinbutton', { name: 'Alquiler hasta ($)', exact: true })
    ).toHaveValue('')
    await expect(page).toHaveURL(/\/alquileres-uruguay$/)
    await expect(
      page.getByRole('alert').filter({ hasText: 'El mínimo no puede ser mayor que el máximo.' })
    ).toHaveCount(0)
  })

  test('restores saved searches and compares zero versus unknown expenses after reload', async ({
    page,
  }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 1000 })
    await startFixtureSearch(page)
    await page.screenshot({ path: resolve('..', 'rentals-e2e-desktop.png') })
    for (const item of fixtureProperties.slice(0, 2)) {
      await page
        .getByRole('button', { name: `Guardar propiedad: ${item.title}`, exact: true })
        .click()
    }
    await expect
      .poll(() =>
        page.evaluate(
          key => JSON.parse(localStorage.getItem(key) || '{}').favorites?.length,
          RENTAL_SAVED_STORAGE_ID
        )
      )
      .toBe(2)
    await applyBudget(page, '25000')
    await page.getByRole('button', { name: 'Guardar búsqueda', exact: true }).click()
    await expect(page.getByText('Búsqueda guardada. Está en Mis guardados.')).toBeVisible()
    await expect
      .poll(() =>
        page.evaluate(
          key => JSON.parse(localStorage.getItem(key) || '{}').searches?.[0]?.params?.monthlyMax,
          RENTAL_SAVED_STORAGE_ID
        )
      )
      .toBe('25000')

    // What became of each saved property since it was saved (2026-10-08): the first dropped $ 1.000
    // in the same advert, the second is no longer in the public directory.
    const droppedOffer = fixtureProperties[0]!.offers[0]!
    await page.route(/\/api\/rentals\/guardadas(?:\?|$)/, route =>
      route.fulfill({
        json: {
          items: [
            {
              key: fixtureProperties[0]!.key,
              offers: [
                {
                  source: droppedOffer.source,
                  url: droppedOffer.url,
                  price: droppedOffer.price - 1000,
                  currency: droppedOffer.currency,
                },
              ],
            },
          ],
        },
      })
    )
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('button', { name: 'Mis guardados (3)', exact: true })).toBeVisible({
      timeout: 90_000,
    })
    const saved = page.getByRole('dialog', { name: /^(Guardados|Comparar)$/ })
    await expect(async () => {
      if (!(await saved.isVisible()))
        await page.getByRole('button', { name: 'Mis guardados (3)', exact: true }).click()
      await expect(saved).toBeVisible({ timeout: 2000 })
    }).toPass({ timeout: 60_000 })
    await expect(saved.getByRole('tab', { name: 'Propiedades (2)' })).toBeVisible()
    const changes = page.getByTestId('rental-saved-change')
    await expect(changes.filter({ hasText: 'Bajó $ 1.000 desde que la guardaste' })).toHaveCount(1)
    await expect(changes.filter({ hasText: 'Ya no la encontramos publicada' })).toHaveCount(1)
    // Las casillas aparecen recién al tocar «Comparar», y con una sola no se compara.
    await expect(saved.getByRole('checkbox')).toHaveCount(0)
    await page.screenshot({ path: test.info().outputPath('guardados-desktop.png') })
    await saved.getByRole('button', { name: 'Comparar', exact: true }).click()
    await saved.getByRole('checkbox').first().check()
    await expect(saved.getByRole('button', { name: 'Elegí dos o más' })).toBeDisabled()
    await saved.getByRole('checkbox').nth(1).check()
    await saved.getByRole('button', { name: 'Comparar 2 propiedades' }).click()
    const totalRow = page
      .locator('.saved-compare-table')
      .getByRole('row')
      .filter({ hasText: 'Alquiler + gastos comunes' })
    await expect(totalRow).toContainText('$ 24.000')
    await expect(totalRow).toContainText('Sin dato')
    const expensesRow = page
      .locator('.saved-compare-table')
      .getByRole('row')
      .filter({ hasText: 'Gastos comunes del mismo aviso' })
    await expect(expensesRow).toContainText('Sin gastos comunes')
    await expect(expensesRow).toContainText('Sin dato')
    for (const item of fixtureProperties.slice(0, 2)) {
      await expect(
        page.locator('.saved-compare-table').getByRole('link', { name: item.title, exact: true })
      ).toHaveAttribute('href', `/alquileres/${item.key}`)
    }
    await expect(page.locator('.saved-compare-table tbody a').first()).toHaveAttribute(
      'href',
      /^https:\/\/example\.com\/rental-test\//
    )
    await page.screenshot({ path: resolve('..', 'rentals-e2e-desktop-compare.png') })
    await page.screenshot({ path: test.info().outputPath('comparar-desktop.png') })
    await saved.getByRole('button', { name: 'Volver a guardados' }).click()
    // Quitar se puede deshacer.
    await saved.getByRole('button', { name: 'Cancelar', exact: true }).click()
    await saved
      .getByRole('button', { name: /^Quitar de guardados:/ })
      .first()
      .click()
    await expect(page.locator('.saved-favorite')).toHaveCount(1)
    await page.getByTestId('rental-saved-undo').click()
    await expect(page.locator('.saved-favorite')).toHaveCount(2)
    await saved.getByRole('button', { name: 'Cerrar', exact: true }).click()
    await expect(saved).toBeHidden()

    await page
      .locator('.rentals-chips')
      .getByRole('button', { name: 'Limpiar filtros', exact: true })
      .click()
    await expect(page).toHaveURL(/\/alquileres-uruguay$/)
    await page.getByRole('button', { name: 'Mis guardados (3)', exact: true }).click()
    await saved.getByRole('tab', { name: 'Búsquedas (1)' }).click()
    await page.getByRole('button', { name: /^Abrir búsqueda:/ }).click()
    await expect(saved).toBeHidden()
    await expect(page).toHaveURL(/monthlyMax=25000/)
    await expect(page.locator('.rental-card')).toHaveCount(2)

    expect(mapRequests.get(page)).toHaveLength(0)
    await page.getByRole('button', { name: 'Mapa', exact: true }).click()
    await expect.poll(() => mapRequests.get(page)?.length).toBe(1)
    await page.getByRole('button', { name: 'Lista', exact: true }).click()
    await applyBudget(page, '24000')
    await expect(page.locator('.rental-card')).toHaveCount(2)
    expect(mapRequests.get(page)).toHaveLength(1)
    await page.getByRole('button', { name: 'Mapa', exact: true }).click()
    await expect.poll(() => mapRequests.get(page)?.length).toBe(2)
    expect(mapRequests.get(page)?.[1].searchParams.get('monthlyMax')).toBe('24000')
  })

  test('opens one rich map detail on demand without prefetching 3000 properties', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await startFixtureSearch(page)
    await applyBudget(page, '25000')
    const matched = fixtureResponse(new URL('https://example.com/?monthlyMax=25000')).items.find(
      item => item.key === 'e2e-multiple'
    )!
    const selected = mapFixturePoint(matched, -34.9005, -56.161)
    const points = [
      selected,
      ...Array.from({ length: 2999 }, (_, index) => ({
        ...selected,
        key: `e2e-unselected-${index}`,
        neighborhood: 'Rivera',
        lat: -30.908,
        lng: -55.551,
      })),
    ]
    await mockMapPoints(page, points, 3500)
    expect(detailRequests.get(page)).toHaveLength(0)
    await page.getByRole('button', { name: 'Mapa', exact: true }).click()
    const marker = page.locator('.casa-pin[title="Pocitos"]')
    await expect(marker).toBeVisible()
    // One tone and the locale's own figure: the library's default wrote «2999» on a rainbow.
    await expect(page.locator('.marker-cluster')).toContainText(['2.999'])
    // The price is written on the point: no tap needed to read it.
    await expect(marker).toHaveText(/\$\s22\.000/)
    expect(detailRequests.get(page)).toHaveLength(0)

    await marker.click()
    const panel = page.getByTestId('rental-map-detail')
    await expect(panel.getByRole('heading', { name: matched.title, exact: true })).toBeVisible()
    await expectSelectedMarkerClear(page, marker, panel)
    await expect.poll(() => detailRequests.get(page)?.length).toBe(1)
    const request = detailRequests.get(page)![0]
    expect(request.pathname).toBe('/api/rentals/propiedad/e2e-multiple')
    expect(request.searchParams.get('monthlyMax')).toBe('25000')
    await expect(page.locator('.leaflet-popup')).toHaveCount(0)
    await expect(panel.locator('.rental-map-detail__price')).toHaveText(/\$\s*22\.000/)
    const cost = panel.locator('.rental-map-detail__cost')
    await expect(cost).toContainText('$ 1.000')
    await expect(cost).toContainText('$ 23.000')
    await expect(panel).toContainText('Dirección de prueba')
    await expect(panel).toContainText('Pocitos')
    await expect(
      panel
        .locator('.rental-map-detail__facts > div')
        .filter({ hasText: 'Dormitorios' })
        .locator('dd')
    ).toHaveText('2')
    await expect(panel).toContainText(/45\s*m²/)
    await expect(panel).toContainText('ANDA')
    await expect(panel).toContainText('Anunciante de prueba')
    await expect(panel).toContainText(/ubicación.*(?:aproximada|orientativa)/i)
    const photo = panel.locator(`img[src="${mapFixturePhoto}"]`)
    await expect(photo).toBeVisible()
    await expect
      .poll(() => photo.evaluate(image => (image as HTMLImageElement).naturalWidth))
      .toBe(1)
    const publisher = panel.locator(`a[href="${matched.matchingOffer!.url}"]`).first()
    await expect(publisher).toHaveAttribute('target', '_blank')
    await expect(publisher).toHaveAttribute('rel', /noopener/)
    await expect(publisher).toHaveAttribute('rel', /noreferrer/)

    await panel.getByTestId('rental-map-detail-save').click()
    await expect
      .poll(() =>
        page.evaluate(
          key =>
            JSON.parse(localStorage.getItem(key) || '{}').favorites?.map(
              (item: { key: string }) => item.key
            ),
          RENTAL_SAVED_STORAGE_ID
        )
      )
      .toEqual(['e2e-multiple'])
    await closeMapDetailPreservingContext(panel, marker)
    expect(detailRequests.get(page)).toHaveLength(1)
  })

  test('keeps zero and unknown expenses distinct in the mobile map detail and restores marker focus', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 740 })
    await startFixtureSearch(page)
    await mockMapPoints(page, [
      // Same latitude, far enough apart (116px at the map's initial zoom cap) not to be grouped:
      // a price pill is about 80px wide and so is the grouping radius.
      mapFixturePoint(fixtureProperties[0], -34.9, -56.15),
      mapFixturePoint(fixtureProperties[1], -34.9, -56.14),
    ])
    await page.getByRole('button', { name: 'Mapa', exact: true }).click()
    const zeroMarker = page.locator('.casa-pin[title="Cordón"]')
    await expect(zeroMarker).toBeVisible()
    expect(detailRequests.get(page)).toHaveLength(0)
    await zeroMarker.click()
    const panel = page.getByTestId('rental-map-detail')
    await expect(
      panel.getByRole('heading', { name: fixtureProperties[0].title, exact: true })
    ).toBeVisible()
    await expectSelectedMarkerClear(page, zeroMarker, panel)
    await expect(panel.locator('.rental-map-detail__cost')).toContainText('Sin gastos comunes')
    await expect(panel.locator('.rental-map-detail__cost')).toContainText('$ 24.000')
    await expect(panel.locator('.rental-map-detail__total dd')).toHaveText('$ 24.000')
    await expectInsideViewport(panel.getByTestId('rental-map-detail-close'), page)
    await expectInsideViewport(panel.getByTestId('rental-map-detail-save'), page)
    await panel.getByTestId('rental-map-detail-save').click()
    await expect
      .poll(() =>
        page.evaluate(
          key => JSON.parse(localStorage.getItem(key) || '{}').favorites?.[0]?.key,
          RENTAL_SAVED_STORAGE_ID
        )
      )
      .toBe('e2e-zero')
    await closeMapDetailPreservingContext(panel, zeroMarker)

    const unknownMarker = page.locator('.casa-pin[title="Malvín"]')
    await unknownMarker.click()
    await expect(
      panel.getByRole('heading', { name: fixtureProperties[1].title, exact: true })
    ).toBeVisible()
    await expectSelectedMarkerClear(page, unknownMarker, panel)
    await expect(panel.locator('.rental-map-detail__cost')).toContainText(
      'Gastos comunes sin informar'
    )
    await expect(panel.locator('.rental-map-detail__cost')).not.toContainText('Sin gastos comunes')
    await expect(panel.locator('.rental-map-detail__price')).toHaveText(/\$\s*18\.000/)
    await expect(panel.locator('.rental-map-detail__total dd')).toHaveText('Sin informar')
    await expectInsideViewport(panel.getByTestId('rental-map-detail-close'), page)
    await expectInsideViewport(panel.getByTestId('rental-map-detail-save'), page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.screenshot({ path: resolve('..', 'rentals-e2e-mobile-map-detail.png') })
    await closeMapDetailPreservingContext(panel, unknownMarker)
    expect(detailRequests.get(page)).toHaveLength(2)
    expect(mapRequests.get(page)).toHaveLength(1)
  })

  test('retries a missing map detail and ignores its late response after another marker is selected', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await startFixtureSearch(page)
    await mockMapPoints(page, [
      // Nearby points stay visible beside the detail after revealing the first selected marker.
      mapFixturePoint(fixtureProperties[0], -34.9, -56.14),
      mapFixturePoint(fixtureProperties[1], -34.9, -56.15),
    ])
    let zeroAttempts = 0
    let finishSlowRequest: () => void = () => undefined
    const slowRequest = new Promise<void>(resolve => {
      finishSlowRequest = resolve
    })
    let slowRequestFinished = false
    await page.route(/\/api\/rentals\/propiedad\/e2e-zero(?:\?|$)/, async route => {
      const url = new URL(route.request().url())
      detailRequests.get(page)!.push(url)
      zeroAttempts++
      if (zeroAttempts === 1) {
        await route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({ statusCode: 404, message: 'Fixture no longer matches' }),
        })
        return
      }
      await slowRequest
      await route
        .fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(detailFixture(url)),
        })
        .catch(() => undefined) // Aborting a superseded request is an equally valid outcome.
      slowRequestFinished = true
    })
    try {
      await page.getByRole('button', { name: 'Mapa', exact: true }).click()
      await page.locator('.casa-pin[title="Cordón"]').click()
      const panel = page.getByTestId('rental-map-detail')
      await expect(panel.getByRole('alert')).toBeVisible()
      await panel.getByRole('button', { name: /Reintentar|Volver a intentar/ }).click()
      await expect.poll(() => zeroAttempts).toBe(2)
      const latestMarker = page.locator('.casa-pin[title="Malvín"]')
      await latestMarker.click()
      const latestHeading = panel.getByRole('heading', {
        name: fixtureProperties[1].title,
        exact: true,
      })
      await expect(latestHeading).toBeVisible()
      finishSlowRequest()
      await expect.poll(() => slowRequestFinished).toBe(true)
      await expect(latestHeading).toBeVisible()
      await expect(
        panel.getByRole('heading', { name: fixtureProperties[0].title, exact: true })
      ).toHaveCount(0)
      await expect.poll(() => detailRequests.get(page)?.length).toBe(3)
      await panel.getByTestId('rental-map-detail-close').click()
      await expect(panel).not.toBeVisible()
      await expect(latestMarker).toBeFocused()
    } finally {
      finishSlowRequest()
    }
  })

  for (const width of [320, 390]) {
    test(`opens mobile filters from deep results at ${width}px and keeps drafts private until applied`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 740 })
      await startFixtureSearch(page, 12)
      const trigger = page.getByTestId('rental-mobile-filters-trigger')
      const dialog = page.getByTestId('rental-mobile-filters-dialog')
      const apply = page.getByTestId('rental-filters-apply')
      const cancel = page.getByTestId('rental-filters-cancel')
      const reset = page.getByTestId('rental-filters-reset')
      const budget = page.getByRole('spinbutton', {
        name: 'Presupuesto mensual máximo ($)',
        exact: true,
        includeHidden: true,
      })
      const area = page.getByRole('spinbutton', { name: 'Superficie desde (m²)', exact: true })
      const pets = page.getByRole('checkbox', { name: 'Admite mascotas', exact: true })
      const neighborhoods = page.getByRole('combobox', {
        name: 'Barrios o localidades',
        exact: true,
      })
      const initialUrl = page.url()
      const requestsBeforeEditing = listRequests.get(page)!.length

      // This is a real page scroll across several cards, not a scroll to the form.
      await page.evaluate(() => window.scrollTo(0, window.innerHeight * 3))
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(740 * 2)
      await siteBarsSettled(page)
      const previousScroll = await page.evaluate(() => window.scrollY)
      const previousHeadingTop = await page
        .locator('.rentals-head')
        .evaluate(element => element.getBoundingClientRect().top)
      await expectInsideViewport(trigger, page)
      await openMobileFilters(page)
      // Expanding the cost group must preserve focus while editing its monthly budget.
      await revealFilterGroup(budget)
      await budget.focus()
      await expect(budget).toBeFocused()
      await budget.fill('25000')
      await expect(budget).toHaveValue('25000')
      await expect(dialog.locator('.v-overlay__content')).not.toHaveClass(/enter-active/)
      await expect(budget).toBeFocused()
      await expect(dialog).toHaveAttribute('role', 'dialog')
      await expect(dialog).toHaveAttribute('aria-modal', 'true')
      // Under 600 px the filters take the whole screen (DESIGN.md, Dialogs; 0 of 15 portals use a
      // side drawer on a phone): no strip of page beside them.
      const drawer = dialog.locator('.rental-search--dialog')
      const drawerBounds = await drawer.boundingBox()
      expect(drawerBounds).not.toBeNull()
      expect(drawerBounds!.x).toBeCloseTo(0, 0)
      expect(drawerBounds!.width).toBeCloseTo(width, 0)
      expect(drawerBounds!.height).toBeCloseTo(740, 0)
      await expect
        .poll(() => dialog.evaluate(element => element.contains(document.activeElement)))
        .toBe(true)
      await expect
        .poll(() =>
          page.locator('.rentals-head').evaluate(element => element.getBoundingClientRect().top)
        )
        .toBeCloseTo(previousHeadingTop, 0)
      await expectInsideViewport(cancel, page)
      await expectInsideViewport(apply, page)

      for (const [typed, label] of [
        ['cordon', 'Cordón'],
        ['pocitos', 'Pocitos'],
      ]) {
        await neighborhoods.fill(typed)
        await page.getByRole('option', { name: label, exact: true }).click()
        await expect(neighborhoods).toHaveValue('')
        await page.keyboard.press('Escape')
        await expect(page.getByRole('listbox')).not.toBeVisible()
      }
      await expect(dialog.locator('.rental-search .v-chip')).toContainText(['Cordón', 'Pocitos'])
      await expectMobileChipTargets(dialog.locator('.v-chip__close'), width)
      await budget.fill('25000')
      await pets.check()
      await openAdvanced(page)
      await area.fill('40')
      await expectInsideViewport(apply, page)
      await expectInsideViewport(cancel, page)
      expect(page.url()).toBe(initialUrl)
      expect(listRequests.get(page)).toHaveLength(requestsBeforeEditing)

      await cancel.click()
      await expect(dialog).not.toBeVisible()
      await expect(trigger).toBeFocused()
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(previousScroll, 0)
      expect(page.url()).toBe(initialUrl)
      await expect(page.locator('.rental-card')).toHaveCount(12)
      expect(listRequests.get(page)).toHaveLength(requestsBeforeEditing)

      await openMobileFilters(page)
      await expect(budget).toHaveValue('')
      await expect(pets).not.toBeChecked()
      await expect(dialog.locator('.rental-search .v-chip')).toHaveCount(0)
      await openAdvanced(page)
      await expect(area).toHaveValue('')

      // Simulate the reduced visible space of a soft keyboard. Desktop Chrome does not show a
      // native phone keyboard, so this checks layout/reachability under an explicit short viewport.
      await revealFilterGroup(budget)
      await budget.focus()
      await page.setViewportSize({ width, height: 360 })
      await budget.fill('25000')
      // A label must stay on one line during its native animation, then settle clear of the value.
      await expectInputLabelClear(budget)
      await expectInsideViewport(budget, page)
      await expectInsideViewport(apply, page)
      await expectInsideViewport(cancel, page)
      await page.setViewportSize({ width, height: 740 })
      for (const [typed, label] of [
        ['cordon', 'Cordón'],
        ['pocitos', 'Pocitos'],
      ]) {
        await neighborhoods.fill(typed)
        await page.getByRole('option', { name: label, exact: true }).click()
        await expect(neighborhoods).toHaveValue('')
        await page.keyboard.press('Escape')
        await expect(page.getByRole('listbox')).not.toBeVisible()
      }
      await pets.check()
      await area.fill('40')
      await expectInputLabelClear(area)
      await page.screenshot({ path: resolve('..', `rentals-e2e-mobile-filters-${width}.png`) })
      await apply.click()
      await expect(dialog).not.toBeVisible()
      await expect(
        page.locator('.rental-card'),
        JSON.stringify(listRequests.get(page)?.map(url => url.search))
      ).toHaveCount(4)
      await expect(page.locator('#rental-results')).toBeFocused()
      await expect
        .poll(() => new URL(page.url()).searchParams.get('neighborhoods'))
        .toBe('Cordón,Pocitos')
      const applied = new URL(page.url()).searchParams
      expect(applied.get('monthlyMax')).toBe('25000')
      expect(applied.get('pets')).toBe('1')
      expect(applied.get('areaMin')).toBe('40')
      expect(listRequests.get(page)).toHaveLength(requestsBeforeEditing + 1)
      expect(mapRequests.get(page)).toHaveLength(0)
      await expectInsideViewport(trigger, page)
      await expectAppliedChipTargets(page)

      const appliedUrl = page.url()
      await openMobileFilters(page)
      await expect(budget).toHaveValue('25000')
      await expect(pets).toBeChecked()
      await expect(dialog.locator('.rental-search .v-chip')).toContainText(['Cordón', 'Pocitos'])
      await reset.click()
      await expect(budget).toHaveValue('')
      expect(page.url()).toBe(appliedUrl)
      await page.keyboard.press('Escape')
      await expect(dialog).not.toBeVisible()
      await expect(trigger).toBeFocused()
      expect(page.url()).toBe(appliedUrl)
      await expect(page.locator('.rental-card')).toHaveCount(4)
      expect(listRequests.get(page)).toHaveLength(requestsBeforeEditing + 1)
    })
  }

  test('keeps the side drawer usable in landscape and discards edits on backdrop close', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 844, height: 390 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await startFixtureSearch(page)
    const initialUrl = page.url()
    const trigger = page.getByTestId('rental-mobile-filters-trigger')
    const dialog = page.getByTestId('rental-mobile-filters-dialog')
    await openMobileFilters(page)
    const budget = page.getByRole('spinbutton', {
      name: 'Presupuesto mensual máximo ($)',
      exact: true,
      includeHidden: true,
    })
    await revealFilterGroup(budget)
    await budget.fill('21000')
    await expectInsideViewport(page.getByTestId('rental-filters-apply'), page)
    await expectInsideViewport(page.getByTestId('rental-filters-cancel'), page)
    const drawer = await dialog.locator('.rental-search--dialog').boundingBox()
    expect(drawer!.width).toBeCloseTo(420, 0)
    expect(drawer!.x + drawer!.width).toBeCloseTo(844, 0)
    await page.mouse.click(20, 180)
    await expect(dialog).not.toBeVisible()
    await expect(trigger).toBeFocused()
    expect(page.url()).toBe(initialUrl)
    await openMobileFilters(page)
    await expect(budget).toHaveValue('')
    await page.keyboard.press('Escape')
    await expect(dialog).not.toBeVisible()
  })

  test('full-screen map on a phone: filters, the count, the point panel, Esc and Back', async ({
    page,
  }, info) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 390, height: 844 })
    await startFixtureSearch(page)
    await mockMapPoints(page, [
      mapFixturePoint(fixtureProperties[0], -34.9, -56.15),
      mapFixturePoint(fixtureProperties[1], -34.9, -56.14),
    ])
    await page.getByRole('button', { name: 'Mapa', exact: true }).click()
    const marker = page.locator('.casa-pin[title="Cordón"]')
    await expect(marker).toBeVisible()
    const frame = page.locator('.locations-map-frame')
    const bar = page.getByTestId('rental-map-bar')
    // Embedded, the page's own toolbar has the filters: the map carries no bar of its own.
    await expect(bar).toHaveCount(0)

    await page.getByRole('button', { name: 'Ver el mapa en pantalla completa' }).click()
    await expect(frame).toHaveClass(/locations-map-frame--fullscreen/)
    await expect(bar).toBeVisible()
    await expect(page.getByTestId('rental-map-count')).toContainText(/^\s*2\s+avisos/)
    await expectInsideViewport(page.getByTestId('rental-map-filters'), page)
    // The bar leaves the exit button reachable.
    const exit = page.getByRole('button', { name: 'Salir de pantalla completa' })
    const [barBox, exitBox] = await Promise.all([bar.boundingBox(), exit.boundingBox()])
    expect(barBox!.x + barBox!.width).toBeLessThanOrEqual(exitBox!.x)
    await page.screenshot({ path: info.outputPath('mapa-completa-390.png') })

    // A point's panel shows INSIDE the full screen (it used to stay under it), fully in view.
    await marker.click()
    const panel = page.getByTestId('rental-map-detail')
    await expect(
      panel.getByRole('heading', { name: fixtureProperties[0].title, exact: true })
    ).toBeVisible()
    const close = panel.getByTestId('rental-map-detail-close')
    await expectInsideViewport(close, page)
    await expect
      .poll(() =>
        close.evaluate(element => {
          const box = element.getBoundingClientRect()
          const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
          return !!top && element.contains(top)
        })
      )
      .toBe(true)
    await page.screenshot({ path: info.outputPath('mapa-completa-aviso-390.png') })
    // Esc closes the panel first; the map stays full screen.
    await page.keyboard.press('Escape')
    await expect(panel).not.toBeVisible()
    await expect(frame).toHaveClass(/locations-map-frame--fullscreen/)

    // The filters open over the map; Back closes them and nothing else.
    const dialog = page.getByTestId('rental-mobile-filters-dialog')
    await page.getByTestId('rental-map-filters').click()
    await expect(dialog).toBeVisible()
    await expectInsideViewport(page.getByTestId('rental-filters-apply'), page)
    await page.goBack()
    await expect(dialog).not.toBeVisible()
    await expect(frame).toHaveClass(/locations-map-frame--fullscreen/)
    await expect(page).toHaveURL(/view=mapa/)

    // Applying a filter keeps the visitor in the full-screen map, with the filter as a chip there.
    const requestsBefore = mapRequests.get(page)!.length
    await page.getByTestId('rental-map-filters').click()
    await expect(dialog).toBeVisible()
    await applyBudget(page, '25000')
    await expect(dialog).not.toBeVisible()
    await expect(frame).toHaveClass(/locations-map-frame--fullscreen/)
    await expect(page).toHaveURL(/view=mapa/)
    await expect
      .poll(() => mapRequests.get(page)!.at(-1)?.searchParams.get('monthlyMax'))
      .toBe('25000')
    expect(mapRequests.get(page)!.length).toBeGreaterThan(requestsBefore)
    const chips = bar.locator('.map-bar__chips .v-chip')
    await expect(chips).toHaveCount(1)
    await expect(page.getByTestId('rental-map-filters')).toContainText('(1)')
    await page.screenshot({ path: info.outputPath('mapa-completa-filtro-390.png') })

    // Taking the chip off from the bar: still on the map, the filter gone from the address.
    await chips.first().getByRole('button').click()
    await expect(page).not.toHaveURL(/monthlyMax/)
    await expect(chips).toHaveCount(0)
    await expect(frame).toHaveClass(/locations-map-frame--fullscreen/)

    // Back leaves the full screen, not the page.
    await page.goBack()
    await expect(frame).not.toHaveClass(/locations-map-frame--fullscreen/)
    await expect(page).toHaveURL(/\/alquileres-uruguay\?/)
    await expect(page.locator('.rentals-map__frame')).toBeVisible()
  })

  test('full-screen map on a desktop: the filters open as a drawer and the list is one click away', async ({
    page,
  }, info) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1280, height: 900 })
    await startFixtureSearch(page)
    await mockMapPoints(page, [
      mapFixturePoint(fixtureProperties[0], -34.9, -56.15),
      mapFixturePoint(fixtureProperties[1], -34.9, -56.14),
    ])
    await page.getByRole('button', { name: 'Mapa', exact: true }).click()
    const marker = page.locator('.casa-pin[title="Cordón"]')
    await expect(marker).toBeVisible()
    const frame = page.locator('.locations-map-frame')
    await page.getByRole('button', { name: 'Ver el mapa en pantalla completa' }).click()
    await expect(frame).toHaveClass(/locations-map-frame--fullscreen/)

    // On a desktop the filters are the page's column, which is now under the map: here they are
    // the drawer, over it.
    const dialog = page.getByTestId('rental-mobile-filters-dialog')
    await page.getByTestId('rental-map-filters').click()
    await expect(dialog).toBeVisible()
    await expect(dialog).not.toHaveClass(/\bv-dialog--fullscreen\b/)
    await expect
      .poll(() => roundedBox(dialog.locator('.rental-search--dialog')))
      .toEqual([1280 - 420, 0, 420, 900])
    await page.screenshot({ path: info.outputPath('mapa-completa-filtros-1280.png') })
    // Esc closes the drawer, not the full screen under it.
    await page.keyboard.press('Escape')
    await expect(dialog).not.toBeVisible()
    await expect(frame).toHaveClass(/locations-map-frame--fullscreen/)

    // The panel sits beside the bar, clear of the exit button.
    await marker.click()
    const panel = page.getByTestId('rental-map-detail')
    await expect(
      panel.getByRole('heading', { name: fixtureProperties[0].title, exact: true })
    ).toBeVisible()
    await expectInsideViewport(panel.getByTestId('rental-map-detail-close'), page)
    const exit = page.getByRole('button', { name: 'Salir de pantalla completa' })
    const [panelBox, exitBox] = await Promise.all([panel.boundingBox(), exit.boundingBox()])
    expect(panelBox!.y).toBeGreaterThanOrEqual(exitBox!.y + exitBox!.height)
    await page.screenshot({ path: info.outputPath('mapa-completa-aviso-1280.png') })
    await panel.getByTestId('rental-map-detail-close').click()

    // «Ver la lista» leaves the full screen and the map view together.
    await page.getByTestId('rental-map-list').click()
    await expect(frame).toHaveCount(0)
    await expect(page).not.toHaveURL(/view=mapa/)
    await expect(page.locator('.rental-card').first()).toBeVisible()
    // Back on the page, the filters are the column again.
    await expect(page.locator('.rental-search--sidebar')).toBeVisible()
  })

  test('frames the map on the searched department and keeps the bar chips on one line', async ({
    page,
  }, info) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 390, height: 844 })
    await startFixtureSearch(page)
    await mockMapPoints(page, [
      mapFixturePoint(fixtureProperties[0], -34.9, -56.15),
      mapFixturePoint(fixtureProperties[1], -34.9, -56.14),
      // A «Montevideo» advert whose pin is in Salto: 3 of 2,387 in production on 2026-12-05.
      mapFixturePoint(fixtureProperties[2], -31.39, -57.96),
    ])
    // The filters through the app's own router: a client navigation, answered by the fixture.
    await page.evaluate(() =>
      (
        document.querySelector('#__nuxt') as unknown as {
          __vue_app__: {
            config: { globalProperties: { $router: { push(to: object): unknown } } }
          }
        }
      ).__vue_app__.config.globalProperties.$router.push({
        path: '/alquileres-uruguay',
        query: {
          department: 'Montevideo',
          monthlyMax: '35000',
          expensesMax: '9000',
          areaMin: '20',
          pets: '1',
        },
      })
    )
    await expect(page).toHaveURL(/department=Montevideo/)
    await page.getByRole('button', { name: 'Mapa', exact: true }).click()

    // Framed on Montevideo, its two adverts are far enough apart to carry their own price. Framed
    // on every pin (Montevideo to Salto, 400 km) they were a single group over the capital.
    await expect(page.locator('.casa-pin[title="Cordón"]')).toBeVisible()
    await expect(page.locator('.casa-pin[title="Malvín"]')).toBeVisible()
    await expect(page.locator('.marker-cluster')).toHaveCount(0)
    expect(mapRequests.get(page)!.at(-1)!.searchParams.get('department')).toBe('Montevideo')

    await page.getByRole('button', { name: 'Ver el mapa en pantalla completa' }).click()
    await expect(page.locator('.locations-map-frame')).toHaveClass(
      /locations-map-frame--fullscreen/
    )
    // Every filter stays on one line and the row slides: wrapped, the bar grew over the map.
    const bar = page.getByTestId('rental-map-bar')
    const budget = bar.locator('.v-chip', { hasText: 'Total hasta $ 35.000' })
    await expect(budget).toBeVisible()
    expect((await budget.boundingBox())!.height).toBeLessThan(40)
    expect(
      await bar.locator('.map-bar__chips').evaluate(row => row.scrollWidth > row.clientWidth)
    ).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.screenshot({ path: info.outputPath('mapa-completa-chips-390.png') })
  })

  test('reframes the map when it changes size, unless the visitor already moved it', async ({
    page,
  }, info) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1280, height: 900 })
    await startFixtureSearch(page)
    // Two adverts 0.197 degrees apart on the same latitude: 1,148 px at zoom 13. That fits a
    // 1,280 px screen with its 24 px margins and no narrower map, so the page's column frames
    // them at zoom 12 or less and the full screen at exactly 13.
    await mockMapPoints(page, [
      mapFixturePoint(fixtureProperties[0], -34.88, -56.3),
      mapFixturePoint(fixtureProperties[1], -34.88, -56.103),
    ])
    await page.getByRole('button', { name: 'Mapa', exact: true }).click()
    await expect(page.locator('.casa-pin[title="Cordón"]')).toBeVisible()
    // Leaflet keeps the scale of the current zoom on its animation proxy: scale = 2^(zoom - 1).
    const frame = page.locator('.locations-map-frame')
    const zoom = () =>
      frame.locator('.leaflet-proxy').evaluate(proxy => {
        const scale = Number(/scale\(([\d.]+)\)/.exec((proxy as HTMLElement).style.transform)?.[1])
        return Math.round(Math.log2(scale)) + 1
      })
    const enter = page.getByRole('button', { name: 'Ver el mapa en pantalla completa' })
    await expect.poll(zoom).toBeLessThan(13)
    const embedded = await zoom()

    // Nobody moved it: the bigger canvas frames the same adverts closer, and leaving it puts the
    // page's framing back.
    await enter.click()
    await expect(frame).toHaveClass(/locations-map-frame--fullscreen/)
    await expect.poll(zoom).toBe(13)
    await expect(page.locator('.casa-pin[title="Cordón"]')).toBeVisible()
    await expect(page.locator('.casa-pin[title="Malvín"]')).toBeVisible()
    await page.screenshot({ path: info.outputPath('mapa-completa-reencuadre-1280.png') })
    await page.keyboard.press('Escape')
    await expect(frame).not.toHaveClass(/locations-map-frame--fullscreen/)
    await expect.poll(zoom).toBe(embedded)

    // The visitor zooms in: that view is theirs, and changing size keeps it.
    await enter.click()
    await expect.poll(zoom).toBe(13)
    await page.getByRole('button', { name: 'Zoom in' }).click()
    await expect.poll(zoom).toBe(14)
    await page.keyboard.press('Escape')
    await expect(frame).not.toHaveClass(/locations-map-frame--fullscreen/)
    await expect.poll(zoom).toBe(14)
  })

  test('opens the filters full screen on a phone and as the end-side drawer on a tablet', async ({
    page,
  }) => {
    // Reduced motion: measured mid-transition the sheet would still be below the fold.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 390, height: 844 })
    await startFixtureSearch(page)
    const dialog = await openMobileFilters(page)
    const panel = dialog.locator('.rental-search--dialog')
    await expect(dialog).toHaveClass(/\bcu-filter-drawer\b/)
    await expect(dialog).toHaveClass(/\brental-filters-drawer\b/)
    await expect(dialog).toHaveClass(/\bv-dialog--fullscreen\b/)
    await expect.poll(() => roundedBox(panel)).toEqual([0, 0, 390, 844])

    // Turning the phone past 600 px with the filters open: they become the drawer, still open.
    await page.setViewportSize({ width: 768, height: 1024 })
    await expect(dialog).toBeVisible()
    await expect(dialog).not.toHaveClass(/\bv-dialog--fullscreen\b/)
    await expect.poll(() => roundedBox(panel)).toEqual([768 - 420, 0, 420, 1024])
    await page.keyboard.press('Escape')
    await expect(dialog).not.toBeVisible()

    // Opened at tablet width from the start, the same drawer.
    await openMobileFilters(page)
    await expect(dialog).not.toHaveClass(/\bv-dialog--fullscreen\b/)
    await expect.poll(() => roundedBox(panel)).toEqual([768 - 420, 0, 420, 1024])
    await page.keyboard.press('Escape')
    await expect(dialog).not.toBeVisible()
  })

  test('keeps mobile filters and a wide comparison inside the viewport', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await startFixtureSearch(page)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({ path: resolve('..', 'rentals-e2e-mobile.png') })
    await expect(page.locator('.v-pagination__next')).toBeVisible()
    for (const nextPage of [2, 3]) {
      const nextResponse = page.waitForResponse(response => {
        const url = new URL(response.url())
        return url.pathname === '/api/rentals' && url.searchParams.get('page') === String(nextPage)
      })
      // Crawlable pagination since 9ce78f9b: prev/next/pages render as links with a real href.
      await page.locator('.v-pagination__next').getByRole('link').click()
      await nextResponse
      await expect(page).toHaveURL(new RegExp(`page=${nextPage}`))
      await expect(page.getByText(`Página ${nextPage} de 100`, { exact: true })).toBeVisible()
    }
    for (const item of fixtureProperties) {
      await page
        .getByRole('button', { name: `Guardar propiedad: ${item.title}`, exact: true })
        .click()
    }
    await page.getByRole('button', { name: 'Guardar o compartir búsqueda', exact: true }).click()
    await page.getByText('Mis guardados (3)', { exact: true }).click()
    // En el teléfono las propiedades van lado a lado, con el rótulo arriba: ninguna tabla se desliza
    // de costado (app/AGENTS.md).
    const saved = page.getByRole('dialog', { name: /^(Guardados|Comparar)$/ })
    await expect(page.locator('.saved-favorite')).toHaveCount(3)
    await page.screenshot({ path: test.info().outputPath('guardados-390.png') })
    await saved.getByRole('button', { name: 'Comparar', exact: true }).click()
    for (const box of await saved.getByRole('checkbox').all()) await box.check()
    await saved.getByRole('button', { name: 'Comparar 3 propiedades' }).click()
    const table = page.locator('.saved-compare-table')
    await expect(table).toContainText('Alquiler + gastos comunes')
    await page.waitForTimeout(400)
    for (const locator of [table, page.locator('.saved-body'), page.locator('html')])
      expect(
        await locator.evaluate(element => element.scrollWidth <= element.clientWidth + 1)
      ).toBe(true)
    await page.screenshot({ path: resolve('..', 'rentals-e2e-mobile-compare.png') })
    await page.screenshot({ path: test.info().outputPath('comparar-390.png') })
    await page.setViewportSize({ width: 320, height: 740 })
    await expect
      .poll(() =>
        page.locator('.rentals').evaluate(element => element.scrollWidth <= element.clientWidth + 1)
      )
      .toBe(true)
    await page.screenshot({ path: resolve('..', 'rentals-e2e-mobile-320.png') })
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.screenshot({ path: resolve('..', 'rentals-e2e-mobile-compare-dark.png') })
  })
})
