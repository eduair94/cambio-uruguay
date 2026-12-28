import { expect, test, type Page, type Route } from '@playwright/test'
import {
  LAND_DEALS_PATH,
  LAND_PATH,
  LAND_PER_PAGE,
  landKeys,
  landNormalizeQuery,
  landPath,
  type LandCard,
} from '../../utils/land'
import { landComparison } from '../../utils/landDetail'
import { landMap, landPageOf, landSearch } from '../../utils/landSearch'
import { landCompareLine, landGapText } from '../../utils/landText'
import {
  landCard,
  landCoverage,
  landListing,
  landZone,
  type StoredLandMeta,
} from '../../server/utils/landPublic'
import { landRow } from '../unit/helpers/landRows'
import fixture from './fixtures/land.json' with { type: 'json' }

// The land directory (/terrenos-en-venta-uruguay), its opportunities, its map and the page of an advert,
// over 64 adverts with the shape of the real ones (fixtures/land.json: invented sellers and addresses).
// CI has no database, so the pages are reached by client navigation and the API is answered here with the
// SAME functions the server uses: a filter really filters. With `TABLE_AUDIT_SHOTS=1` (the `shots` input
// of the e2e workflow) every width is captured.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const PHOTO = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#9cc3e6"/><path d="M0 470q300-90 600-30t600-20v380H0z" fill="#7fa35a"/><path d="M0 600q400-70 1200 10v190H0z" fill="#5d8142"/></svg>`
const NOW = new Date().toISOString()
// Every `key` is an `id` in the file: the secret scan reads a field called «key» as a credential.
const { rows, meta: META } = JSON.parse(JSON.stringify(fixture).replaceAll('"id":', '"key":')) as {
  rows: NonNullable<Parameters<typeof landRow>[0]>[]
  meta: StoredLandMeta
}
// Real adverts bring several photos; one with a hidden street publishes a zone, and one brings a video.
const ROWS = rows.map((row, index) =>
  landRow({
    ...row,
    lastSeen: NOW,
    images: row.image ? [0, 1, 2, 3].map(n => `https://example.com/foto/${index}-${n}.jpg`) : [],
  })
)
const AROUND = ROWS.find(({ geo }) => geo?.precision === 'approximate')!
AROUND.geo = { ...AROUND.geo!, around: true }
AROUND.videoId = 'ldS4kkHqvjA'
const CARDS: LandCard[] = [...ROWS].sort((a, b) => b.rank - a.rank).map(landCard)
const CATALOG = {
  rows: CARDS,
  zones: new Map(META.zones.map(zone => [zone.key, landZone(zone)])),
}
const BY_KEY = new Map(CARDS.map(card => [card.key, card]))
const FIRST = CARDS.find(card => card.opportunity?.reasons.length === 3)!

// An advert people look at (in the light theme) and one of today (in the dark one).
const days = Array.from({ length: 30 }, (_, index) => (index * 7) % 13)
const MANY_VISITS = { week: 47, month: 171, exits: 12, days, rank: 12, ranked: 340 }
const FEW_VISITS = {
  week: 2,
  month: 2,
  exits: 0,
  days: days.map((_, index) => (index === 29 ? 2 : 0)),
  rank: null,
  ranked: null,
}

const search = (raw: Record<string, string>) => {
  const query = landNormalizeQuery(raw)
  const words = query.q
    ? new Set(
        CARDS.filter(card => card.title.toLowerCase().includes(query.q.toLowerCase())).map(
          ({ key }) => key
        )
      )
    : null
  return { query, ...landSearch(CATALOG, query, { now: Date.now(), words }) }
}
function answer(route: Route) {
  const url = new URL(route.request().url())
  const raw = Object.fromEntries(url.searchParams)
  const path = url.pathname.replace('/api/land', '')
  if (path === '') {
    const { query, rows, facets } = search(raw)
    const pages = Math.max(1, Math.ceil(rows.length / LAND_PER_PAGE))
    const page = Math.min(query.pagina, pages)
    return route.fulfill({
      json: {
        status: 'ok',
        items: landPageOf(rows, page),
        total: rows.length,
        page,
        pages,
        perPage: LAND_PER_PAGE,
        facets,
        zone: CATALOG.zones.get(query.zona) ?? null,
        coverage: landCoverage(META, CARDS),
      },
    })
  }
  if (path === '/mapa') return route.fulfill({ json: landMap(CATALOG, search(raw).rows) })
  if (path === '/tarjetas')
    return route.fulfill({
      json: { items: landKeys(raw.claves, 24).flatMap(key => BY_KEY.get(key) ?? []) },
    })
  if (path === '/zonas') {
    const zones = [...CATALOG.zones.values()].filter(zone => zone.lots)
    return route.fulfill({
      json: { zones, without: CATALOG.zones.size - zones.length, generatedAt: META.generatedAt },
    })
  }
  const row = ROWS.find(({ key }) => path === `/ficha/${key}`)
  if (!row) return route.fulfill({ status: 404, json: { statusCode: 404, data: { zone: null } } })
  const cards = (keys: readonly string[]) => keys.flatMap(key => BY_KEY.get(key) ?? [])
  return route.fulfill({
    json: {
      land: landListing(row),
      zone: (row.zone && CATALOG.zones.get(row.zone)) || null,
      comparables: cards(row.compare?.keys ?? []).slice(0, 8),
      twins: cards(row.twins),
      nearby: row.compare
        ? []
        : CARDS.filter(card => card.zone === row.zone && card.key !== row.key).slice(0, 6),
    },
  })
}

async function open(
  page: Page,
  path: string,
  heading: string | RegExp,
  theme: 'light' | 'dark' = 'light'
) {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route(url => /^\/api\/land(?:\/|$)/.test(url.pathname), answer)
  await page.route('https://example.com/foto/**', route =>
    route.fulfill({ contentType: 'image/svg+xml', body: PHOTO })
  )
  await page.route('**/api/directorios/**', route =>
    route.fulfill({ json: theme === 'light' ? MANY_VISITS : FEW_VISITS })
  )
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
  await expect(page.locator('h1')).toContainText(heading, { timeout: 30_000 })
}

/** Nothing sticks out of the page; a map clips its own tiles and pins. */
async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const wide = [...document.querySelectorAll('main h1, main h2, main p, main .v-btn, main td')]
      .filter(node => !node.closest('.leaflet-container, .cu-sr-only, [class*="gallery"]'))
      .filter(node => {
        const box = node.getBoundingClientRect()
        return box.width > 0 && (box.right > width + 1 || box.left < -1)
      })
      .map(node => `${node.tagName} ${node.className} ${node.textContent?.trim().slice(0, 40)}`)
    return { page: document.documentElement.scrollWidth - width, wide }
  })
  expect(overflow.wide).toEqual([])
  expect(overflow.page).toBeLessThanOrEqual(1)
}

async function shot(page: Page, name: string, fullPage = false) {
  if (!SHOTS) return
  await page.waitForTimeout(600)
  await page.screenshot({
    path: `test-results/terrenos/${name}.png`,
    animations: 'disabled',
    fullPage,
  })
}
const size = (width: number) => ({ width, height: width < 960 ? 800 : 900 })
const card = (page: Page) => page.locator('[data-land-key]')
/** What an advert draws on its map: its point, its place or the circle of a zone. */
const SPOT = '.leaflet-marker-icon, path.leaflet-interactive, .leaflet-overlay-pane path'

for (const theme of ['light', 'dark'] as const) {
  for (const width of [360, 740, 1024, 1440]) {
    test(`the directory fits at ${width} px (${theme})`, async ({ page }) => {
      await page.setViewportSize(size(width))
      await open(page, LAND_PATH, 'Terrenos, chacras y campos en venta', theme)
      await expect(page.getByTestId('land-count')).toContainText(String(CARDS.length))
      await expect(card(page).first()).toBeVisible()
      await expectNoSideScroll(page)
      await shot(page, `directorio-${width}-${theme}`)
      await shot(page, `directorio-completo-${width}-${theme}`, true)
    })
  }
}

for (const width of [360, 1440]) {
  test(`the opportunities show their reason and their method at ${width} px`, async ({ page }) => {
    await page.setViewportSize(size(width))
    await open(page, LAND_DEALS_PATH, 'Oportunidades de terrenos')
    // The same land offered twice is one opportunity.
    const deals = CARDS.filter(({ opportunity, repeated }) => opportunity && !repeated)
    await expect(page.getByTestId('land-count')).toContainText(String(deals.length))
    await expect(card(page).first()).toBeVisible()
    await expectNoSideScroll(page)
    await shot(page, `oportunidades-${width}-light`)
    await shot(page, `oportunidades-completo-${width}-light`, true)
    const growing = deals.filter(({ opportunity }) => opportunity!.reasons.includes('growth'))
    await page.getByTestId('land-quick-crece').click()
    await expect(page).toHaveURL(/motivo=crece/)
    await expect(page.getByTestId('land-count')).toContainText(String(growing.length))
  })
}

test('the filters take several values, live in the address and one chip takes them back', async ({
  page,
}) => {
  await page.setViewportSize(size(1440))
  await open(page, LAND_PATH, 'Terrenos, chacras y campos en venta')
  const of = (...departments: string[]) =>
    CARDS.filter(({ department }) => departments.includes(department)).length
  await page.getByTestId('land-department').locator('.v-field').click()
  await page.getByRole('option', { name: /^Rocha/ }).click()
  await page.getByRole('option', { name: /^Montevideo/ }).click()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/departamento=/)
  await expect(page.getByTestId('land-count')).toContainText(String(of('Rocha', 'Montevideo')))
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  await shot(page, 'filtros-1440-light')
})

test('on the phone the filters are a drawer, and an empty search says so', async ({ page }) => {
  await page.setViewportSize(size(360))
  await open(page, LAND_PATH, 'Terrenos, chacras y campos en venta')
  await page.getByTestId('car-filters-trigger').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByTestId('land-q')).toBeVisible()
  await shot(page, 'cajon-360-light')
  await dialog.getByTestId('land-q').getByRole('textbox').fill('nadaquever')
  await dialog.getByTestId('car-filters-apply').click()
  await expect(page.getByText('Ningún aviso con estos filtros')).toBeVisible()
  await expectNoSideScroll(page)
  await shot(page, 'vacio-360-light')
})

for (const width of [360, 1440]) {
  test(`the map draws every advert and opens one inside at ${width} px`, async ({ page }) => {
    await page.setViewportSize(size(width))
    await open(page, `${LAND_PATH}?vista=mapa`, 'Terrenos, chacras y campos en venta')
    const located = CARDS.filter(({ geo }) => geo).length
    expect(located).toBeGreaterThan(5)
    await expect(page.getByTestId('land-map-summary')).toBeVisible()
    await expect(page.locator('.leaflet-marker-icon').first()).toBeVisible()
    // From the opening zoom, every advert without a point of its own is counted by a badge or by the
    // group its place is under.
    const zones = landMap(CATALOG, search({}).rows).zones
    await expect
      .poll(() =>
        page.locator('.leaflet-container').evaluate(map => {
          const sum = (selector: string, value: (element: HTMLElement) => number) =>
            [...map.querySelectorAll<HTMLElement>(selector)].reduce((all, el) => all + value(el), 0)
          return (
            sum('.location-zone-badge', el => Number(el.textContent)) +
            sum('[data-own]', el => Number(el.textContent) - Number(el.dataset.own))
          )
        })
      )
      .toBe(zones.reduce((sum, { count }) => sum + count, 0))
    await page.locator('.leaflet-container').scrollIntoViewIfNeeded()
    await shot(page, `mapa-${width}-light`)
    await page.getByTestId('map-aerial').getByText('Foto aérea').click()
    await shot(page, `mapa-foto-${width}-light`)
    await expectNoSideScroll(page)
  })
}

for (const width of [360, 1440]) {
  test(`the quick view of an advert at ${width} px`, async ({ page }) => {
    await page.setViewportSize(size(width))
    await open(page, LAND_PATH, 'Terrenos, chacras y campos en venta')
    await card(page).first().getByRole('heading').getByRole('link').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('Cuánto se mira')
    await shot(page, `vista-rapida-${width}-light`)
    // Where it is, without leaving the quick view: its point, or the place it says.
    const where = dialog.getByTestId('land-location')
    await where.scrollIntoViewIfNeeded()
    await expect(where.locator(SPOT).first()).toBeVisible()
    await expectNoSideScroll(page)
    await shot(page, `vista-rapida-mapa-${width}-light`)
    await dialog.getByTestId('directory-interest').scrollIntoViewIfNeeded()
    await expect(dialog.getByTestId('directory-interest-rank')).toContainText('Puesto')
    await expect(dialog.getByTestId('directory-interest')).toContainText(
      '12 clics al aviso original'
    )
    await shot(page, `vista-rapida-visitas-${width}-light`)
  })
}

for (const [width, theme] of [
  [360, 'light'],
  [360, 'dark'],
  [1440, 'light'],
] as const) {
  test(`the map of the quick view fills the screen at ${width} px (${theme})`, async ({ page }) => {
    await page.setViewportSize(size(width))
    await open(page, LAND_PATH, 'Terrenos, chacras y campos en venta', theme)
    await card(page).first().getByRole('heading').getByRole('link').click()
    const where = page.getByRole('dialog').getByTestId('land-location')
    await where.scrollIntoViewIfNeeded()
    await expect(where.locator(SPOT).first()).toBeVisible()
    const button = where.getByRole('button', { name: 'Ver el mapa en pantalla completa' })
    const stage = page.locator('.land-location__stage')

    await button.click()
    await expect(stage.locator(SPOT).first()).toBeVisible()
    const box = (await stage.boundingBox())!
    expect(box.width).toBeGreaterThan(width - 2)
    expect(box.height).toBeGreaterThan(size(width).height * 0.6)
    // On top of the quick view, not under it.
    const onTop = await stage.evaluate(node => {
      const { x, y, width, height } = node.getBoundingClientRect()
      return node.contains(document.elementFromPoint(x + width / 2, y + height / 2))
    })
    expect(onTop).toBe(true)
    await shot(page, `mapa-entero-${width}-${theme}`)

    // Esc and «Atrás» close the map and leave the quick view open.
    await page.keyboard.press('Escape')
    await expect(stage).toBeHidden()
    await expect(where).toBeVisible()
    await button.click()
    await expect(stage).toBeVisible()
    await page.goBack()
    await expect(stage).toBeHidden()
    await expect(where).toBeVisible()

    // And from there to the map of the search, on this advert or on its place.
    await where.getByTestId('land-location-search').click()
    await expect(page).toHaveURL(/vista=mapa/)
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(page.locator('.map-detail')).toBeVisible()
    await expect(page.locator('.map-detail')).toBeInViewport()
    await shot(page, `vista-rapida-al-mapa-${width}-${theme}`)
  })

  test(`an advert opens on the map of the search at ${width} px (${theme})`, async ({ page }) => {
    await page.setViewportSize(size(width))
    await open(page, landPath(AROUND.key), new RegExp(AROUND.place, 'i'), theme)
    await page.locator('#ubicacion').scrollIntoViewIfNeeded()
    await expect(page.locator('#ubicacion .leaflet-overlay-pane path').first()).toBeVisible()
    await expect(page.locator('#ubicacion')).not.toContainText('no publica')
    await shot(page, `ficha-ubicacion-${width}-${theme}`)
    await expect(page.locator('#video')).toBeVisible()
    await page.locator('#video').scrollIntoViewIfNeeded()
    await shot(page, `ficha-video-${width}-${theme}`)
    await page.getByTestId('land-location-search').click()
    await expect(page).toHaveURL(/vista=mapa/)
    await expect(page.getByTestId('land-map-summary')).toBeVisible()
    await expect(
      page.locator(`.locations-map-frame a[href*="${AROUND.key}"]`).first()
    ).toBeVisible()
    await shot(page, `ficha-al-mapa-${width}-${theme}`)
  })
}

for (const width of [360, 412]) {
  test(`an advert opened from the list starts near the top at ${width} px`, async ({ page }) => {
    await page.setViewportSize(size(width))
    await open(page, LAND_PATH, 'Terrenos, chacras y campos en venta')
    // The photos of a result go by without leaving the list.
    const carousel = card(page).first().getByRole('group').first()
    await expect(carousel.locator('.photo-carousel__slide')).not.toHaveCount(1)
    await shot(page, `lista-carrusel-${width}-light`)
    const key = await card(page).first().getAttribute('data-land-key')
    await page.evaluate(
      to =>
        (
          document.querySelector('#__nuxt') as unknown as {
            __vue_app__: {
              config: { globalProperties: { $router: { push(to: string): unknown } } }
            }
          }
        ).__vue_app__.config.globalProperties.$router.push(to),
      landPath(key!)
    )
    await expect(page.getByTestId('land-price')).toBeVisible()
    await expect(page.getByTestId('listing-sequence-back').first()).toBeVisible()
    await page.evaluate(() => scrollTo(0, 0))
    await shot(page, `ficha-desde-lista-${width}-light`)
    // One line each: «Volver a los resultados», and «Anterior», «1 de 64», «Siguiente».
    const lines = (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate(node => {
          const range = document.createRange()
          range.selectNodeContents(node)
          return new Set([...range.getClientRects()].map(({ bottom }) => Math.round(bottom / 8)))
            .size
        })
    expect(await lines('.listing-topbar__back .v-btn__content')).toBe(1)
    expect(await lines('.listing-seq__where > span:last-child')).toBe(1)
    // The first photo began at 292 px (owner, 2026-12-27).
    const photo = (await page.locator('main img[src*="example.com/foto"]').first().boundingBox())!
    expect(photo.y).toBeLessThan(200)
    await expectNoSideScroll(page)
  })
}

// Every directory with this head drew 46 px of air between its last line and «Filtros».
test('on the phone the filters start right under the head', async ({ page }) => {
  await page.setViewportSize(size(384))
  await open(page, LAND_DEALS_PATH, 'Oportunidades de terrenos')
  const text = page.getByTestId('directory-lead-more').locator('.v-btn__content')
  const above = (await text.boundingBox())!
  const filters = (await page.getByTestId('car-filters-trigger').boundingBox())!
  const air = filters.y - (above.y + above.height)
  expect(air).toBeGreaterThan(16)
  expect(air).toBeLessThan(30)
})

for (const theme of ['light', 'dark'] as const) {
  for (const width of [360, 740, 1440]) {
    test(`the page of an advert fits at ${width} px (${theme})`, async ({ page }) => {
      await page.setViewportSize(size(width))
      await open(page, landPath(FIRST.key), FIRST.place, theme)
      await expect(page.getByTestId('land-price')).toContainText('US$')
      await expect(page.getByTestId('land-reasons')).toBeVisible()
      await expect(page.locator('#precio')).toBeVisible()
      await expect(page.locator('#construir')).toBeVisible()
      // The map draws itself when the reader gets there, as in rentals.
      await page.locator('#ubicacion').scrollIntoViewIfNeeded()
      await expect(page.locator('#ubicacion').locator(SPOT).first()).toBeVisible()
      await page.evaluate(() => scrollTo(0, 0))
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
      await expectNoSideScroll(page)
      await shot(page, `ficha-${width}-${theme}`)
      await shot(page, `ficha-completa-${width}-${theme}`, true)
    })
  }
}

// A list keeps quiet about a gap this odd; the page draws the comparison, so its sentence has to be there.
test('the page says how much more an advert asks, however much it is', async ({ page }) => {
  const odd = CARDS.find(card => landComparison(card) && !landCompareLine(card))!
  await page.setViewportSize(size(360))
  await open(page, landPath(odd.key), new RegExp(odd.place, 'i'))
  const sentence = landGapText(landComparison(odd)!)
  await expect(page.locator('#precio')).toContainText(`${sentence}.`)
})

test('a map with nothing to draw says what to do', async ({ page }) => {
  await page.setViewportSize(size(360))
  await open(page, `${LAND_PATH}?vista=mapa&q=nadaquever`, 'Terrenos, chacras y campos en venta')
  await expect(page.getByTestId('land-map-summary')).toContainText('Ningún aviso cumple')
  await page.getByRole('button', { name: 'Ver la lista' }).click()
  await expect(page.getByText('Ningún aviso con estos filtros')).toBeVisible()
})

test('an advert that left says so and leads back', async ({ page }) => {
  await page.setViewportSize(size(360))
  await open(page, landPath('infocasas-1'), 'ya no está en el directorio')
  await expect(page.getByRole('link', { name: 'Ver todos los terrenos' })).toBeVisible()
  await expectNoSideScroll(page)
  await shot(page, 'ficha-baja-360-light')
})
