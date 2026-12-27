import { expect, test, type Page } from '@playwright/test'
import {
  CONTENEDOR_PATHS,
  type ContenedorListing,
  type ContenedorMetaDoc,
  type ContenedorScope,
  contenedorList,
  contenedorNormalize,
  contenedorScopeOf,
} from '../../utils/contenedores'

// The container directories (/casas-contenedor-uruguay and /contenedores-uruguay). CI has no
// database, so each page is reached by client navigation from the other one and the API is answered
// here with the SAME function the server uses (`contenedorList`) over invented adverts. With
// `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) every width is captured.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'

test.setTimeout(120_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const HEADINGS: Record<ContenedorScope, string> = {
  casas: 'Casas contenedor en Uruguay',
  contenedores: 'Contenedores en Uruguay',
}
const ROWS: ContenedorListing[] = Array.from({ length: 60 }, (_, at) => {
  const home = at % 2 === 0
  const rent = at % 10 === 4 || at % 10 === 5
  const store = at % 6 === 0
  const bedrooms = (at / 2) % 4
  const big = at % 4 > 1
  const priceUsd = home ? (rent ? 380 + at : 9_000 + at * 400) : rent ? 120 + at : 1_600 + at * 60
  const kind = home ? 'casa' : at % 8 === 3 ? 'modulo' : at % 8 === 7 ? 'refrigerado' : 'maritimo'
  return {
    listingId: `demo:${at}`,
    kind,
    op: rent ? 'alquiler' : 'venta',
    source: store ? 'store' : at % 3 === 1 ? 'facebook' : 'mercadolibre',
    sellerKey: store ? 'multicontainer' : `ml:${at}`,
    sellerName: store ? 'Multicontainer' : 'Vendedor',
    officialStore: false,
    title: home
      ? 'Casa Contenedor Vivienda Modular Con Aislación, Baño Completo Y Kitchenette Lista Para Instalar'
      : 'Contenedor Marítimo Dry High Cube Excelente Estado Con Certificado',
    url: `https://example.com/${at}`,
    image: null,
    price: rent ? priceUsd * 40 : priceUsd,
    currency: rent ? 'UYU' : 'USD',
    priceUsd,
    currencyInferred: false,
    fromPrice: store,
    plusVat: store,
    department: at % 5 === 0 ? null : 'Canelones',
    neighborhood: at % 7 === 0 ? 'Ciudad de la Costa' : null,
    location: null,
    firstSeen: '2026-12-26',
    feet: big ? 40 : 20,
    modules: null,
    highCube: big,
    state: home ? null : 'usado',
    oneTrip: false,
    m2: home ? (big ? 30 : 15) : null,
    bedrooms: home ? bedrooms : null,
    bathrooms: home ? 1 : null,
    uses: kind === 'modulo' ? ['oficina'] : [],
    insulated: home,
    equipped: at % 12 === 0,
    financing: at % 9 === 0,
    delivery: false,
    unfinished: false,
    land: null,
    sited: false,
  }
})
const cut = (over: Partial<ContenedorMetaDoc['summary'][number]>) => ({
  kind: 'casa' as const,
  op: 'venta' as const,
  dim: 'dormitorios' as const,
  key: '1',
  label: '1 dormitorio',
  medianUsd: 14_900,
  p25Usd: 11_900,
  p75Usd: 17_350,
  minUsd: 9_000,
  n: 14,
  ...over,
})
const META: ContenedorMetaDoc = {
  key: 'demo',
  generatedAt: '2026-12-26T23:20:00.000Z',
  usdUyu: 40,
  listings: ROWS.length,
  counts: {},
  runs: [
    { key: 'mercadolibre', ok: true, listings: 30 },
    { key: 'facebook', ok: true, listings: 20 },
    { key: 'empresas', ok: true, listings: 10 },
  ],
  summary: [
    cut({ key: '0', label: 'Monoambiente', medianUsd: 9_590 }),
    cut({}),
    cut({ key: '2', label: '2 dormitorios', medianUsd: 20_900 }),
    cut({ op: 'alquiler', dim: 'total', key: 'total', label: 'Todos', medianUsd: 390 }),
    cut({ kind: 'maritimo', dim: 'tamano', key: '20', label: '20 pies', medianUsd: 1_800 }),
    cut({ kind: 'maritimo', dim: 'tamano', key: '40', label: '40 pies', medianUsd: 3_100 }),
    cut({ kind: 'modulo', dim: 'total', key: 'total', label: 'Todos', medianUsd: 8_200 }),
  ],
  freshDays: 3,
}

async function open(page: Page, scope: ContenedorScope, theme: 'light' | 'dark' = 'light') {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route('**/api/contenedores?*', route => {
    const query = Object.fromEntries(new URL(route.request().url()).searchParams)
    return route.fulfill({
      json: contenedorList(ROWS, META, contenedorNormalize(query), contenedorScopeOf(query.ambito)),
    })
  })
  const other = scope === 'casas' ? 'contenedores' : 'casas'
  await page.goto(CONTENEDOR_PATHS[other], { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await expect(async () => {
    await page
      .locator('.contenedores header')
      .locator(`a[href$="${CONTENEDOR_PATHS[scope]}"]`)
      .click()
    await expect(page).toHaveURL(new RegExp(`${CONTENEDOR_PATHS[scope]}$`), { timeout: 5_000 })
  }).toPass({ timeout: 60_000 })
  await expect(page.locator('h1')).toContainText(HEADINGS[scope])
  await expect(page.getByTestId('contenedor-count')).toContainText('30 avisos')
}

async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const wide = [...document.querySelectorAll('.cu-listing-card, .contenedores table, h1, h2')]
      .filter(node => node.getBoundingClientRect().right > width + 1)
      .map(node => node.className || node.tagName)
    const sliding = [...document.querySelectorAll('.contenedores .v-table__wrapper')].filter(
      node => node.scrollWidth > node.clientWidth + 1
    ).length
    return { page: document.documentElement.scrollWidth - width, wide, sliding }
  })
  expect(overflow.wide).toEqual([])
  expect(overflow.sliding).toBe(0)
  expect(overflow.page).toBeLessThanOrEqual(1)
}

async function shot(page: Page, name: string, fullPage = false) {
  if (!SHOTS) return
  await page.waitForTimeout(400)
  await page.screenshot({
    path: `test-results/contenedores/${name}.png`,
    animations: 'disabled',
    fullPage,
  })
}

for (const scope of ['casas', 'contenedores'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const width of [360, 740, 885, 1440]) {
      test(`${scope} fits at ${width} px (${theme})`, async ({ page }) => {
        await page.setViewportSize({ width, height: width < 960 ? 800 : 900 })
        await open(page, scope, theme)
        await expect(page.getByTestId('contenedor-card').first()).toBeVisible()
        await expectNoSideScroll(page)
        await shot(page, `${scope}-arriba-${width}-${theme}`)
        await shot(page, `${scope}-completa-${width}-${theme}`, true)
      })
    }
  }
}

test('the desktop column takes several bedrooms at once', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'casas')
  await page.getByTestId('contenedor-dormitorios').locator('.v-field').click()
  await page.getByRole('option', { name: /^Monoambiente/ }).click()
  await page.getByRole('option', { name: /^2 dormitorios/ }).click()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/dormitorios=0(,|%2C)2/)
  await expect(page.getByTestId('contenedor-count')).toContainText('15 avisos')
  await shot(page, 'filtros-1440-light')
})

test('on a phone the filters are a drawer that says how many adverts are left', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page, 'contenedores')
  await page.getByTestId('car-filters-trigger').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByTestId('contenedor-q').getByRole('textbox').fill('nadaquever')
  await shot(page, 'filtros-360-light')
  await dialog.getByTestId('car-filters-apply').click()
  await expect(page.getByTestId('contenedor-count')).toContainText('0 avisos')
  await expectNoSideScroll(page)
})
