import { expect, test, type Page } from '@playwright/test'
import type { PublicCarListing } from '../../utils/carsPublic'
import type { FacebookItemView } from '../../utils/facebookItem'

// The photo gallery of a listing page (components/directory/Gallery.vue), on the car page: one
// photo at a time, whole (contain) on a dark stage, a strip of thumbnails that scrolls sideways
// without a native scrollbar, with chevrons only when it overflows and only where there is hover.
// With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) it is captured in both themes.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const KEY = 'carone-901'
const PHOTOS = 14

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const photo = (n: number) => `https://http2.mlstatic.com/e2e-gallery-${n}.jpg`
const car: PublicCarListing = {
  key: KEY,
  source: 'carone',
  sourceName: 'Car One',
  brand: 'Toyota',
  brandSlug: 'toyota',
  model: 'Corolla',
  modelSlug: 'corolla',
  marketSlug: 'toyota-corolla',
  title: 'Toyota Corolla XEi 2018',
  year: 2018,
  km: 68000,
  price: 15900,
  listedPrice: null,
  currency: 'USD',
  priceUsd: 15900,
  priceConverted: false,
  currencyInferred: false,
  transmission: 'automatica',
  fuel: 'nafta',
  fuelEconomy: {
    litersPer100Km: 7,
    city: null,
    highway: null,
    combined: null,
    basis: 'model_engine',
    sellers: 6,
  },
  body: null,
  doors: 4,
  color: 'gris',
  engine: '1.8',
  trim: 'XEi',
  department: 'Montevideo',
  neighborhood: null,
  sellerType: 'dealer',
  dealerName: 'Car One',
  picture: photo(1),
  pictureCount: PHOTOS,
  pictures: Array.from({ length: PHOTOS }, (_, index) => photo(index + 1)),
  permalink: 'https://carone.com.uy/toyota-corolla-901',
  firstSeen: '2026-11-01T12:00:00Z',
  lastSeen: '2026-11-05T10:00:00Z',
  priceDrop: null,
  flags: [],
  risks: [],
  opportunity: null,
  reference: null,
  specs: null,
}

/** A flat "photo": its number on a band of colour; the third one is portrait (contain, not crop). */
function svg(n: number): string {
  const [width, height] = n === 3 ? [600, 800] : [1200, 900]
  const hue = (n * 37) % 360
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="hsl(${hue} 32% 46%)"/><rect y="${height * 0.62}" width="${width}" height="${height * 0.38}" fill="hsl(${hue} 22% 30%)"/><text x="50%" y="46%" font-family="sans-serif" font-size="${height / 6}" fill="#fff" text-anchor="middle">${n}</text></svg>`
}

async function openCar(
  page: Page,
  theme: 'light' | 'dark',
  advert: { car?: Partial<PublicCarListing>; facebook?: FacebookItemView } = {}
) {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route('https://http2.mlstatic.com/e2e-gallery-*', route => {
    const n = Number(/e2e-gallery-(\d+)/.exec(route.request().url())?.[1] ?? 1)
    return route.fulfill({ contentType: 'image/svg+xml', body: svg(n) })
  })
  await page.route(
    url => url.pathname === `/api/cars/ficha/${KEY}`,
    route =>
      route.fulfill({
        json: {
          car: { ...car, ...advert.car },
          facebook: advert.facebook ?? null,
          cohort: null,
          market: null,
          similar: [],
          opportunity: null,
          priceHistory: null,
          insight: null,
          modelInfo: null,
          care: null,
        },
      })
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
    path =>
      (
        document.querySelector('#__nuxt') as unknown as {
          __vue_app__: { config: { globalProperties: { $router: { push(to: string): unknown } } } }
        }
      ).__vue_app__.config.globalProperties.$router.push(path),
    `/autos-usados-uruguay/${KEY}`
  )
  await expect(page).toHaveURL(new RegExp(`/autos-usados-uruguay/${KEY}`))
  const gallery = page.getByTestId('car-gallery')
  await expect(gallery).toBeVisible({ timeout: 30_000 })
  return gallery
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return
  await page
    .getByTestId('car-gallery')
    .evaluate(node => window.scrollTo(0, window.scrollY + node.getBoundingClientRect().top - 96))
  await page.waitForTimeout(400)
  await page.screenshot({ path: `test-results/gallery/${name}.png`, animations: 'disabled' })
}

for (const theme of ['light', 'dark'] as const) {
  test(`car page gallery on desktop (${theme}): strip without scrollbar, chevrons, keyboard`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    const gallery = await openCar(page, theme)
    const counter = gallery.locator('.dir-gallery__counter')
    const track = gallery.getByTestId('gallery-thumbs')
    const thumbs = track.locator('.dir-gallery__thumb')
    const next = gallery.locator('.dir-gallery__page--next')
    const prev = gallery.locator('.dir-gallery__page--prev')

    await expect(counter).toHaveText(`Foto 1 de ${PHOTOS}`)
    await expect(thumbs).toHaveCount(PHOTOS)
    await expect(thumbs.first()).toHaveAttribute('aria-pressed', 'true')
    // No native scrollbar under the thumbnails, and nothing on the page scrolls sideways.
    const bar = await track.evaluate(node => node.offsetHeight - node.clientHeight)
    expect(bar).toBe(0)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true)
    // Fourteen thumbnails overflow: the strip pages forward, not backward, from the start.
    await expect(next).toBeVisible()
    await expect(prev).toBeHidden()
    await shot(page, `car-desktop-${theme}`)

    await next.click()
    await expect(prev).toBeVisible()
    const scrolled = await track.evaluate(node => node.scrollLeft)
    expect(scrolled).toBeGreaterThan(0)

    // The last thumbnail selects the last photo and stays wholly inside the strip.
    await thumbs.last().click()
    await expect(counter).toHaveText(`Foto ${PHOTOS} de ${PHOTOS}`)
    await expect(thumbs.last()).toHaveAttribute('aria-pressed', 'true')
    const inside = async (index: number) =>
      track.evaluate((node, i) => {
        const box = node.getBoundingClientRect()
        const thumb = node.querySelectorAll('.dir-gallery__thumb')[i]!.getBoundingClientRect()
        return thumb.left >= box.left - 1 && thumb.right <= box.right + 1
      }, index)
    expect(await inside(PHOTOS - 1)).toBe(true)
    await expect(next).toBeHidden()

    // Arrow keys move through the photos and bring the active thumbnail back into view.
    await thumbs.first().click()
    await expect(counter).toHaveText(`Foto 1 de ${PHOTOS}`)
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await expect(counter).toHaveText(`Foto 3 de ${PHOTOS}`)
    expect(await inside(2)).toBe(true)
    // The portrait photo is shown whole, not cropped to the stage.
    const fit = await gallery
      .locator('.v-window-item--active .dir-gallery__photo')
      .evaluate(node => getComputedStyle(node).objectFit)
    expect(fit).toBe('contain')
    await shot(page, `car-desktop-portrait-${theme}`)

    // The full-screen viewer opens on the same photo.
    await gallery.getByTestId('gallery-fullscreen').click()
    await expect(page.getByRole('dialog')).toBeVisible()
    if (SHOTS)
      await page.screenshot({
        path: `test-results/gallery/car-viewer-${theme}.png`,
        animations: 'disabled',
      })
  })

  test(`car page gallery on a phone (${theme}): swipeable strip, no chevrons`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      serviceWorkers: 'block',
      extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' },
      baseURL: test.info().project.use.baseURL,
    })
    const page = await context.newPage()
    const gallery = await openCar(page, theme)
    const track = gallery.getByTestId('gallery-thumbs')
    await expect(track.locator('.dir-gallery__thumb')).toHaveCount(PHOTOS)
    // No hover on a phone: the strip is swiped, the chevrons never show.
    await expect(gallery.locator('.dir-gallery__page--next')).toBeHidden()
    expect(await track.evaluate(node => node.offsetHeight - node.clientHeight)).toBe(0)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true)
    await shot(page, `car-phone-${theme}`)
    // A centered overflowing flex row stranded the first thumbnails left of scrollLeft = 0.
    await gallery.getByTestId('gallery-fullscreen').click()
    const strip = page.locator('.photo-viewer__thumbs')
    await expect(strip.locator('.photo-viewer__thumb')).toHaveCount(PHOTOS)
    const reachable = await strip.evaluate(node => {
      const box = node.getBoundingClientRect()
      node.scrollLeft = 0
      const first = node.firstElementChild!.getBoundingClientRect().left >= box.left
      node.scrollLeft = node.scrollWidth
      const last = node.lastElementChild!.getBoundingClientRect().right <= box.right
      return { first, last }
    })
    expect(reachable).toEqual({ first: true, last: true })
    await context.close()
  })
  test(`car page head on a phone (${theme}): share at the top right corner, consumption in either unit`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 })
    await openCar(page, theme)
    const head = page.locator('.car-page__heading')
    const share = page.locator('.listing-topbar').getByRole('button', { name: 'Compartir' })
    await expect(share).toBeVisible()
    // It shares the breadcrumbs' line (components/listing/Topbar.vue), at the right edge
    // and above the photos and the title.
    const [button, title] = await Promise.all([
      share.boundingBox(),
      head.locator('h1').boundingBox(),
    ])
    expect(button!.x + button!.width).toBeGreaterThanOrEqual(title!.x + title!.width - 1)
    expect(button!.y + button!.height).toBeLessThanOrEqual(title!.y)
    const crumbs = (await page.locator('.listing-topbar__lead').boundingBox())!
    expect(button!.x).toBeGreaterThanOrEqual(crumbs.x + crumbs.width)
    const middle = button!.y + button!.height / 2
    expect(Math.abs(middle - (crumbs.y + crumbs.height / 2))).toBeLessThanOrEqual(2)
    await head.scrollIntoViewIfNeeded()
    if (SHOTS)
      await page.screenshot({
        path: `test-results/gallery/car-head-${theme}.png`,
        fullPage: true,
        animations: 'disabled',
      })

    const cell = page.locator('.car-page__facts')
    const unit = cell.getByTestId('economy-unit-switch')
    await expect(cell).toContainText('14,3 km/L')
    // The button sits in the cell's corner without covering its label or its figure.
    const overlaps = await unit.evaluate(node => {
      const box = node.getBoundingClientRect()
      const range = document.createRange()
      const texts = document.createTreeWalker(
        node.closest('.facts-grid__fact')!,
        NodeFilter.SHOW_TEXT,
        text => (node.contains(text) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
      )
      while (texts.nextNode()) {
        range.selectNodeContents(texts.currentNode)
        for (const r of range.getClientRects())
          if (
            r.left < box.right - 1 &&
            r.right > box.left + 1 &&
            r.top < box.bottom - 1 &&
            r.bottom > box.top + 1
          )
            return true
      }
      return false
    })
    expect(overlaps).toBe(false)
    await cell.evaluate(node => node.scrollIntoView({ block: 'center' }))
    if (SHOTS) await page.screenshot({ path: `test-results/gallery/car-facts-${theme}.png` })
    await unit.click()
    await expect(cell).toContainText('7,0 L/100 km')
    expect(await page.evaluate(() => localStorage.getItem('cu-car-economy-unit'))).toBe('per100')

    await share.click()
    await expect(page.getByRole('dialog')).toContainText('WhatsApp')
    if (SHOTS)
      await page.screenshot({
        path: `test-results/gallery/car-share-${theme}.png`,
        animations: 'disabled',
      })
  })
}

test('a Facebook advert opens with every copied photo: nothing is asked and nothing moves', async ({
  page,
}) => {
  const id = '1883127002865431'
  const copied = Array.from({ length: 6 }, (_, index) => ({
    url: `https://fotos.cambio-uruguay.com/fb/${id}/${String(index + 1).repeat(16)}.jpg`,
    width: 960,
    height: 720,
  }))
  const asked: string[] = []
  page.on('request', request => {
    if (request.url().includes('/api/facebook/aviso/')) asked.push(request.url())
  })
  await page.route('https://fotos.cambio-uruguay.com/fb/**', route =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: svg(Number(route.request().url().split('/').at(-1)?.charAt(0))),
    })
  )
  await page.setViewportSize({ width: 390, height: 844 })
  const gallery = await openCar(page, 'light', {
    car: {
      permalink: `https://www.facebook.com/marketplace/item/${id}/`,
      picture: photo(1),
      pictureCount: 1,
      pictures: undefined,
    },
    facebook: {
      status: 'ok',
      state: null,
      photos: copied,
      description: null,
      condition: null,
      brand: null,
      readAt: '2026-12-20T12:00:00.000Z',
    },
  })
  // Read at once, without waiting: the strip is part of the first paint, not something that arrives.
  expect(await gallery.locator('.dir-gallery__thumb').count()).toBe(copied.length)
  await expect(gallery.locator('.dir-gallery__counter')).toHaveText(`Foto 1 de ${copied.length}`)
  const height = await gallery.evaluate(node => node.getBoundingClientRect().height)
  await page.waitForTimeout(1500)
  expect(await gallery.evaluate(node => node.getBoundingClientRect().height)).toBe(height)
  expect(asked).toEqual([])
  await shot(page, 'car-facebook-phone')
})
