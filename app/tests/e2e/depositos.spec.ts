import { expect, test, type Page } from '@playwright/test'
import {
  DEPOSITO_PATHS,
  type DepositoIndex,
  type DepositoOp,
  type StoredDeposito,
  depositoList,
  depositoNormalize,
  depositoOpOf,
  depositoWords,
} from '../../utils/depositos'

// The warehouse directories (rent and sale). CI has no database, so each page is reached by client
// navigation from the other one and the API is answered here with the SAME function the server uses
// (`depositoList`) over invented adverts. With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e
// workflow) every width is captured.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'

test.setTimeout(120_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const HEADINGS: Record<DepositoOp, string> = {
  alquiler: 'Depósitos y galpones en alquiler en Uruguay',
  venta: 'Depósitos y galpones en venta en Uruguay',
}
const TODAY = '2026-12-26'
const PLACES = ['Aguada', 'Paso de la Arena', 'Barros Blancos', 'La Comercial']
const ROWS: StoredDeposito[] = Array.from({ length: 60 }, (_, at) => {
  const op: DepositoOp = at % 2 ? 'venta' : 'alquiler'
  const m2 = 90 + at * 60
  const usdM2 = op === 'venta' ? 800 - at * 5 : 6.4 - at / 20
  const priceUsd = Math.round(m2 * usdM2)
  return {
    listingId: `infocasas:${at}`,
    op,
    kind: at % 8 < 4 ? 'galpon' : at % 8 < 6 ? 'deposito' : 'industrial',
    source: at % 3 ? 'infocasas' : 'casasweb',
    url: `https://example.com/${at}`,
    title:
      'Galpón con oficinas, vestuarios y portón para camiones a metros de la ruta y del puerto',
    description:
      'Nave de techo alto con piso de hormigón, oficinas en planta alta y playa de maniobras.',
    image: null,
    images: [],
    price: at % 9 === 0 ? null : priceUsd,
    currency: 'USD',
    priceUsd: at % 9 === 0 ? null : priceUsd,
    perM2: false,
    plusVat: at % 5 === 0,
    expensesUsd: at % 7 === 0 ? 250 : null,
    m2,
    landM2: null,
    usdM2: at % 9 === 0 ? null : Math.round(usdM2 * 10) / 10,
    department: at % 4 === 2 ? 'Canelones' : 'Montevideo',
    place: PLACES[at % 4]!,
    within: null,
    sellerName: 'Inmobiliaria de Ejemplo',
    ownerDirect: false,
    others: [],
    publishedAt: TODAY,
    since: TODAY,
    firstSeen: TODAY,
    lastSeen: TODAY,
    trucks: at % 3 === 0 ? true : null,
    office: true,
    bathroom: true,
    changingRoom: null,
    guard: at % 5 === 0 ? true : null,
    alarm: null,
    threePhase: true,
    dock: null,
    yard: null,
    mezzanine: null,
    hoist: null,
    coldRoom: null,
    fire: null,
    parking: null,
    park: null,
    brandNew: null,
    toRefurbish: null,
    tenant: null,
    heightM: at % 4 === 0 ? 8 : null,
  }
})
const SIZES = [
  ['150', 'Hasta 150 m²', 6.4, 705],
  ['400', '151 a 400 m²', 5.3, 1_500],
  ['1000', '401 a 1.000 m²', 4.5, 2_900],
  ['3000', '1.001 a 3.000 m²', 4.1, 6_800],
  ['mas', 'Más de 3.000 m²', 3, 15_000],
] as const
const INDEX: DepositoIndex = {
  rows: ROWS,
  texts: new Map(ROWS.map(row => [row.listingId, depositoWords(row)])),
  meta: {
    generatedAt: '2026-12-26T19:20:00.000Z',
    runs: [
      { key: 'infocasas', ok: true, listings: 40 },
      { key: 'casasweb', ok: true, listings: 20 },
      { key: 'mercadolibre', ok: false, listings: 0 },
    ],
    summary: (['alquiler', 'venta'] as const).flatMap(op =>
      SIZES.map(([size, label, median, total]) => ({
        op,
        size,
        label,
        usdM2: { p25: median, median: op === 'venta' ? median * 160 : median, p75: median },
        usd: { p25: total, median: total, p75: total * 2 },
        n: 22,
      }))
    ),
    zones: (['alquiler', 'venta'] as const).flatMap(op =>
      PLACES.map((place, at) => ({
        op,
        department: at === 2 ? 'Canelones' : 'Montevideo',
        place,
        usdM2: op === 'venta' ? 700 : 4.8,
        m2: 520,
        n: 12 - at,
      }))
    ),
    freshDays: 3,
  },
}

async function open(page: Page, op: DepositoOp, theme: 'light' | 'dark' = 'light') {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route('**/api/depositos?*', route => {
    const query = Object.fromEntries(new URL(route.request().url()).searchParams)
    return route.fulfill({
      json: depositoList(INDEX, depositoNormalize(query), depositoOpOf(query.op), TODAY),
    })
  })
  const other = op === 'venta' ? 'alquiler' : 'venta'
  await page.goto(DEPOSITO_PATHS[other], { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await expect(async () => {
    await page.locator('.depositos header').locator(`a[href$="${DEPOSITO_PATHS[op]}"]`).click()
    await expect(page).toHaveURL(new RegExp(`${DEPOSITO_PATHS[op]}$`), { timeout: 5_000 })
  }).toPass({ timeout: 60_000 })
  await expect(page.locator('h1')).toContainText(HEADINGS[op])
  await expect(page.getByTestId('deposito-count')).toContainText('30 avisos')
}

async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const wide = [...document.querySelectorAll('.cu-listing-card, .depositos table, h1, h2')]
      .filter(node => node.getBoundingClientRect().right > width + 1)
      .map(node => node.className || node.tagName)
    const sliding = [...document.querySelectorAll('.depositos .v-table__wrapper')].filter(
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
    path: `test-results/depositos/${name}.png`,
    animations: 'disabled',
    fullPage,
  })
}

for (const op of ['alquiler', 'venta'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const width of [360, 740, 885, 1440]) {
      test(`${op} fits at ${width} px (${theme})`, async ({ page }) => {
        await page.setViewportSize({ width, height: width < 960 ? 800 : 900 })
        await open(page, op, theme)
        await expect(page.getByTestId('deposito-card').first()).toBeVisible()
        await expectNoSideScroll(page)
        await shot(page, `${op}-arriba-${width}-${theme}`)
        await shot(page, `${op}-completa-${width}-${theme}`, true)
      })
    }
  }
}

test('the desktop column takes several neighbourhoods at once', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'alquiler')
  await page.getByTestId('deposito-tipo').locator('.v-field').click()
  await page.getByRole('option', { name: /^Depósitos/ }).click()
  await page.getByRole('option', { name: /^Locales industriales/ }).click()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/tipo=(deposito|industrial)(,|%2C)(deposito|industrial)/)
  await expect(page.getByTestId('deposito-count')).not.toContainText('30 avisos')
  await shot(page, 'filtros-1440-light')
})

test('a zone of the price table filters the list', async ({ page }) => {
  await page.setViewportSize({ width: 885, height: 900 })
  await open(page, 'alquiler')
  await page.getByRole('button', { name: 'Barros Blancos' }).click()
  await expect(page).toHaveURL(/zona=Barros/)
  await expect(page.getByTestId('deposito-count')).toContainText('15 avisos')
})

test('on a phone the filters are a drawer that says how many adverts are left', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page, 'venta')
  await page.getByTestId('car-filters-trigger').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByTestId('deposito-q').getByRole('textbox').fill('nadaquever')
  await shot(page, 'filtros-360-light')
  await dialog.getByTestId('car-filters-apply').click()
  await expect(page.getByTestId('deposito-count')).toContainText('0 avisos')
  await expectNoSideScroll(page)
})
