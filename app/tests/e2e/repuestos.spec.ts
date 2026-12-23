import { expect, test, type Page } from '@playwright/test'
import type {
  CarPartPublicListing,
  CarPartsListResponse,
  CarPartsSummary,
} from '../../utils/carPartsDirectory'

// The car-parts directory (/repuestos-de-autos-uruguay and its brand pages) with a mocked API: the
// CI has no database, so the page is reached with a client navigation. It checks that nothing
// scrolls sideways at phone, tablet and desktop widths, that the filters reach the API, and that a
// brand is its own page. With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) every
// width is captured in both themes.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const HUB = '/repuestos-de-autos-uruguay'
const WIDTHS = [360, 740, 1440, 2560]

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const row = (id: number, over: Partial<CarPartPublicListing> = {}): CarPartPublicListing => ({
  listingId: `gil-${id}`,
  kind: 'pieza',
  source: 'gil',
  sellerName: 'Autopartes Gil',
  title: 'PUERTA DELANTERA IZQUIERDA',
  url: `https://autopartesgil.com/producto/${id}/`,
  image: `https://autopartesgil.com/e2e-part-${id}.jpg`,
  system: 'carroceria',
  piece: 'puerta',
  side: 'izquierdo',
  position: 'delantero',
  condition: 'usado',
  price: 8500,
  currency: 'UYU',
  priceUyu: 8500,
  brandSlug: 'chevrolet',
  brand: 'Chevrolet',
  modelSlugs: ['chevrolet-corsa'],
  modelNames: ['Corsa'],
  modelLabel: null,
  yearFrom: 2002,
  yearTo: 2010,
  oem: null,
  department: 'Montevideo',
  ...over,
})
const items: CarPartPublicListing[] = [
  row(1),
  row(2, {
    source: 'aler',
    sellerName: 'Grupo Aler',
    url: 'https://www.grupoaler.com/producto/2/',
    title: 'Semióptica Chevrolet Onix 2013 en adelante con luz diurna, lado derecho completo',
    system: 'iluminacion',
    piece: 'faro-delantero',
    side: 'derecho',
    condition: 'nuevo',
    price: 120,
    currency: 'USD',
    priceUyu: 4800,
    modelSlugs: ['chevrolet-onix'],
    modelNames: ['Onix'],
    yearFrom: 2013,
    yearTo: null,
    oem: '94737342/94737344',
  }),
  row(3, {
    source: 'mercadolibre',
    sellerName: null,
    url: 'https://articulo.mercadolibre.com.uy/MLU-3',
    title: 'Caja De Cambios Chevrolet Corsa Agile Celta Prisma 1.4',
    system: 'transmision',
    piece: 'caja-de-cambios',
    side: null,
    position: null,
    price: null,
    priceUyu: null,
    image: null,
    modelSlugs: ['chevrolet-corsa', 'chevrolet-agile', 'chevrolet-celta', 'chevrolet-prisma'],
    modelNames: ['Corsa', 'Agile', 'Celta', 'Prisma'],
    yearFrom: null,
    yearTo: null,
    department: null,
  }),
  ...Array.from({ length: 9 }, (_, index) => row(index + 4)),
]
const facet = (value: string, label: string, count: number) => ({ value, label, count })
const brands = [
  facet('chevrolet', 'Chevrolet', 3120),
  facet('volkswagen', 'Volkswagen', 2804),
  facet('fiat', 'Fiat', 2650),
  facet('mercedes-benz', 'Mercedes-Benz', 410),
  ...Array.from({ length: 14 }, (_, i) => facet(`marca-${i}`, `Marca ${i}`, 200 - i)),
]
const list = (params: URLSearchParams): CarPartsListResponse => {
  const empty = params.get('q') === 'nadaquever'
  return {
    status: 'ok',
    generatedAt: '2026-12-21T12:00:00.000Z',
    total: empty ? 0 : 31_245,
    page: Number(params.get('pagina') || 1),
    perPage: 24,
    items: empty ? [] : items,
    facets: {
      kinds: [facet('pieza', 'Piezas sueltas', 31_245), facet('vehiculo', 'Autos por partes', 412)],
      brands,
      models: params.get('marca')
        ? [facet('chevrolet-corsa', 'Corsa', 804), facet('chevrolet-onix', 'Onix', 212)]
        : [],
      systems: [
        facet('carroceria', 'Carrocería', 9000),
        facet('iluminacion', 'Faros y luces', 4000),
      ],
      pieces: [
        facet('puerta', 'Puerta', 2100),
        facet('faro-delantero', 'Faro delantero u óptica', 1900),
      ],
      conditions: [facet('usado', 'Usado', 25_000), facet('nuevo', 'Nuevo', 6245)],
      sides: [facet('izquierdo', 'Izquierdo', 5000), facet('derecho', 'Derecho', 5100)],
      positions: [facet('delantero', 'Delantero', 7000), facet('trasero', 'Trasero', 6000)],
      sources: [
        facet('gil', 'Autopartes Gil', 24_000),
        facet('aler', 'Grupo Aler', 5000),
        facet('mercadolibre', 'Mercado Libre', 2245),
      ],
    },
    coverage: {
      generatedAt: '2026-12-21T12:00:00.000Z',
      total: 31_657,
      brands,
      sources: [
        { id: 'gil', listings: 24_000, ok: true, lastReadAt: '2026-12-21T12:00:00.000Z' },
        { id: 'mercadolibre', listings: 2245, ok: false, lastReadAt: null },
      ],
    },
  }
}
const summary: CarPartsSummary = {
  brand: 'Chevrolet',
  brandSlug: 'chevrolet',
  model: null,
  modelSlug: null,
  year: null,
  total: 3120,
  used: 2700,
  fresh: 420,
  vehicles: 38,
  carsForSale: 2210,
  pieces: [
    { piece: 'puerta', label: 'Puerta', count: 310, usedMedian: 8500, newMedian: null },
    {
      piece: 'faro-delantero',
      label: 'Faro delantero u óptica',
      count: 260,
      usedMedian: 4200,
      newMedian: 6900,
    },
    ...Array.from({ length: 14 }, (_, i) => ({
      piece: 'capot',
      label: `Capot ${i}`,
      count: 90 - i,
      usedMedian: 9000 + i * 100,
      newMedian: null,
    })),
  ],
}

const photo = (id: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#fff"/><rect x="180" y="90" width="440" height="420" rx="40" fill="hsl(${(Number(id) * 47) % 360} 30% 45%)"/></svg>`

async function open(page: Page, path: string, theme: 'light' | 'dark') {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route('https://autopartesgil.com/e2e-part-*', route =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: photo(/e2e-part-(\d+)/.exec(route.request().url())?.[1] ?? '1'),
    })
  )
  await page.route(
    url => url.pathname === '/api/repuestos',
    route => route.fulfill({ json: list(new URL(route.request().url()).searchParams) })
  )
  await page.route(
    url => url.pathname === '/api/repuestos/resumen',
    route => route.fulfill({ json: summary })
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

/** Nothing may be wider than the screen: neither the page nor a card or table inside it. */
async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const wide = [...document.querySelectorAll('.cu-listing-card, table, .cr-brands, h1, h2')]
      .filter(node => node.getBoundingClientRect().right > width + 1)
      .map(node => node.className || node.tagName)
    return { page: document.documentElement.scrollWidth - width, wide }
  })
  expect(overflow.wide).toEqual([])
  expect(overflow.page).toBeLessThanOrEqual(1)
}

/** A wide screen is for the grid: its right edge is the frame's, not the 1224px of the text. */
async function expectGridFillsFrame(page: Page) {
  const gap = await page.evaluate(() => {
    const right = (selector: string) =>
      document.querySelector(selector)!.getBoundingClientRect().right
    const container = document.querySelector('.container_custom--wide > .v-container')!
    const inner = right('.container_custom--wide > .v-container')
    return inner - parseFloat(getComputedStyle(container).paddingRight) - right('.cars-layout')
  })
  expect(Math.abs(gap)).toBeLessThanOrEqual(1)
}

/** Which car, which side and which OEM number decide whether a part fits: never cut with an ellipsis. */
async function expectFitLinesWhole(page: Page) {
  const cut = await page.evaluate(() =>
    [...document.querySelectorAll('.cr-card__fit')]
      .filter(node => node.scrollWidth > node.clientWidth + 1)
      .map(node => node.textContent?.trim())
  )
  expect(cut).toEqual([])
}

async function shot(page: Page, name: string, fullPage = false) {
  if (!SHOTS) return
  await page.waitForTimeout(400)
  await page.screenshot({
    path: `test-results/repuestos/${name}.png`,
    animations: 'disabled',
    fullPage,
  })
}

for (const theme of ['light', 'dark'] as const) {
  for (const width of WIDTHS) {
    test(`hub and brand page fit at ${width} px (${theme})`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 960 ? 800 : 900 })
      await open(page, HUB, theme)
      await expect(page.locator('h1')).toHaveText('Repuestos de autos en Uruguay, usados y nuevos')
      await expect(page.locator('.cu-listing-card')).toHaveCount(items.length)
      await expect(page.getByText('Desde 2013')).toBeVisible()
      await expect(page.getByText('A consultar', { exact: true })).toBeVisible()
      await expect(page.getByTestId('rental-alert-trigger').first()).toBeVisible()
      await expectNoSideScroll(page)
      await expectGridFillsFrame(page)
      await expectFitLinesWhole(page)
      await shot(page, `hub-${width}-${theme}`, true)

      await page
        .getByRole('link', { name: /^Chevrolet/ })
        .first()
        .click()
      await expect(page).toHaveURL(new RegExp(`${HUB}/chevrolet$`))
      await expect(page.locator('h1')).toHaveText('Repuestos Chevrolet en Uruguay')
      await expect(page.getByTestId('cr-cars-link')).toContainText('2.210')
      await expect(page.getByTestId('cr-piece-prices')).toBeVisible()
      await expectGridFillsFrame(page)
      await expectNoSideScroll(page)
      await shot(page, `marca-${width}-${theme}`, true)
    })
  }
}

test('the photo opens the quick view and the parts toggle reaches the API', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, HUB, 'light')
  const asked = page.waitForRequest(request =>
    /\/api\/repuestos\?.*tipo=vehiculos/.test(request.url())
  )
  await page
    .getByTestId('cr-kinds')
    .getByRole('button', { name: /Autos por partes/ })
    .click()
  await asked
  await expect(page).toHaveURL(/tipo=vehiculos/)

  await page.locator('.cu-listing-card').nth(1).locator('.cu-stretched-link').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Semióptica Chevrolet Onix')
  await expect(dialog.getByRole('link', { name: /Ver en Grupo Aler/ })).toHaveAttribute(
    'href',
    /grupoaler\.com/
  )
  await shot(page, 'vista-rapida-1440-light')
})

test('a list filter takes several values at once', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, `${HUB}/chevrolet`, 'light')
  await page.getByTestId('filtro-pieza').getByRole('combobox').click()
  await page.getByRole('option', { name: /^Puerta/ }).click()
  const asked = page.waitForRequest(request =>
    decodeURIComponent(request.url()).includes('pieza=puerta,faro-delantero')
  )
  await page.getByRole('option', { name: /^Faro delantero/ }).click()
  await asked
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/pieza=puerta(,|%2C)faro-delantero/)
  // El renglón que resume los filtros en el teléfono también lo dice, oculto en escritorio.
  await expect(
    page.getByText('Puerta o Faro delantero u óptica').filter({ visible: true }).first()
  ).toBeVisible()
  await expectNoSideScroll(page)
  await shot(page, 'varias-piezas-1440-light')
})

test('the phone filters are a drawer, and an empty search says so', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page, HUB, 'light')
  await page
    .getByRole('button', { name: /^Filtros/ })
    .first()
    .click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await shot(page, 'filtros-360-light')
  await open(page, `${HUB}/chevrolet`, 'light')
  await page.evaluate(
    to =>
      (
        document.querySelector('#__nuxt') as unknown as {
          __vue_app__: { config: { globalProperties: { $router: { push(to: string): unknown } } } }
        }
      ).__vue_app__.config.globalProperties.$router.push(to),
    `${HUB}/chevrolet?q=nadaquever`
  )
  await expect(page.getByText('Ningún aviso con estos filtros')).toBeVisible()
  await shot(page, 'vacio-360-light')
})
