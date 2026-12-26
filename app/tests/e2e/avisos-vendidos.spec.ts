import { expect, test, type Page } from '@playwright/test'
import { CLOSED_PAGES, type ClosedHubResponse } from '../../utils/closedPages'
import type { ClosedFacets, ClosedInfo } from '../../utils/closedScope'
import { cortacespedEmptyList } from '../../utils/cortacesped'

// The index of what is no longer for sale and one directory in closed mode (docs/app/AVISOS_VENDIDOS.md):
// same cards and filters as the published one, plus what happened and how long it took. The CI has no
// database, so each page is opened from another one and the browser gets the answers below.
// With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) all ten pages are captured with
// the real rows of their published directory, dressed as closed.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const LIVE = 'https://cambio-uruguay.com'
const HUB = '/avisos-vendidos-uruguay'
const MOWERS = '/cortadoras-de-cesped-uruguay/vendidas'

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const INFO: ClosedInfo[] = [
  { state: 'sold', since: '2026-12-24T15:00:00.000Z', days: 12, exact: true },
  { state: 'reserved', since: '2026-12-22T15:00:00.000Z', days: 5, exact: true },
  { state: 'unlisted', since: '2026-12-20', days: 40, exact: false },
  { state: 'removed', since: '2026-12-19T15:00:00.000Z', days: null, exact: false },
]
const FACETS: ClosedFacets = {
  cells: [
    { state: 'sold', ago: '7', took: 'mes', count: 20 },
    { state: 'reserved', ago: '7', took: 'semana', count: 3 },
    { state: 'unlisted', ago: '7', took: 'trimestre', count: 9 },
    { state: 'removed', ago: '15', took: '', count: 2 },
  ],
  pace: { median: 12, of: 20 },
}
const HUB_ANSWER: ClosedHubResponse = {
  status: 'ok',
  items: CLOSED_PAGES.map((page, index) => ({
    key: page.key,
    total: 1_200 + index,
    sold: index * 40,
    pace: index % 2 ? { median: 9 + index, of: 60 } : null,
  })),
} as ClosedHubResponse

const mower = (over: Record<string, unknown>) => ({
  listingId: 'fb:1',
  brand: 'Husqvarna',
  brandKey: 'husqvarna',
  cc: null,
  collector: true,
  condition: 'used',
  currency: 'USD',
  currencyInferred: false,
  cutCm: 107,
  department: 'Canelones',
  discountPct: null,
  electricStart: true,
  engineBrand: null,
  firstSeen: '2026-12-05',
  freeShipping: false,
  hp: 18,
  image: null,
  kind: 'tractor',
  lastSeen: '2026-12-24',
  listPrice: null,
  location: 'Canelones',
  motor: 'nafta',
  mulching: false,
  officialStore: false,
  price: 1_900,
  priceUsd: 1_900,
  priceUyu: 80_800,
  selfPropelled: true,
  sellerKey: '',
  sellerName: '',
  source: 'facebook',
  title: 'Tractor cortacésped Husqvarna 18 HP',
  url: 'https://www.facebook.com/marketplace/item/1/',
  variant: 'nafta',
  variantLabel: 'Tractor a nafta',
  volts: null,
  watts: null,
  zeroTurn: false,
  ...over,
})
const MOWER_ANSWER = {
  ...cortacespedEmptyList({ pagina: 1 }, 'ok'),
  generatedAt: '2026-12-26T05:55:00.000Z',
  total: 34,
  items: INFO.map((closed, index) =>
    mower({
      listingId: `fb:${index + 1}`,
      url: `https://www.facebook.com/marketplace/item/${index + 1}/`,
      closed,
    })
  ),
  closed: FACETS,
}

/** The published rows of a directory as if each one had stopped being offered. */
async function dressed(path: string, search: string) {
  const answer = await fetch(`${LIVE}${path.replace(/\/(?:vendid[ao]s|alquilados)$/, '')}${search}`)
  const body = (await answer.json()) as { items: Record<string, unknown>[] }
  return {
    ...body,
    items: body.items.map((row, index) => ({ ...row, closed: INFO[index % INFO.length] })),
    closed: FACETS,
  }
}

async function open(page: Page, path: string, theme: 'light' | 'dark', real = false) {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  const asked: string[] = []
  await page.route(
    url => url.pathname === '/api/avisos-cerrados',
    route => route.fulfill({ json: HUB_ANSWER })
  )
  await page.route(
    url => /^\/api\/.+\/(?:vendid[ao]s|alquilados)$/.test(url.pathname),
    async route => {
      const url = new URL(route.request().url())
      asked.push(url.search)
      await route.fulfill({ json: real ? await dressed(url.pathname, url.search) : MOWER_ANSWER })
    }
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
  // A client navigation makes the mock apply to useAsyncData.
  await page.evaluate(
    to =>
      (
        document.querySelector('#__nuxt') as unknown as {
          __vue_app__: { config: { globalProperties: { $router: { push(to: string): unknown } } } }
        }
      ).__vue_app__.config.globalProperties.$router.push(to),
    path
  )
  return asked
}
const noSideScroll = async (page: Page) =>
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    )
  ).toBeLessThanOrEqual(1)
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: true })
}

const VIEWS = [
  [360, 'light'],
  [820, 'dark'],
  [1440, 'light'],
] as const

for (const [width, theme] of VIEWS) {
  test(`the index leads to each directory, ${width} px ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 })
    await open(page, HUB, theme)
    const cards = page.getByTestId('closed-hub-card')
    await expect(cards).toHaveCount(CLOSED_PAGES.length, { timeout: 30_000 })
    for (const [index, item] of CLOSED_PAGES.entries())
      await expect(cards.nth(index)).toHaveAttribute('href', item.path)
    await expect(cards.nth(0)).toContainText('1.200')
    // A panel, not text over the page: the owner's first complaint about this page.
    const [card, body] = await cards
      .first()
      .evaluate(node => [
        getComputedStyle(node).backgroundColor,
        getComputedStyle(node.closest('.v-main') ?? document.body).backgroundColor,
      ])
    expect(card).not.toBe('rgba(0, 0, 0, 0)')
    expect(card).not.toBe(body)
    await noSideScroll(page)
    await shot(page, `indice-${width}-${theme}`)
  })

  test(`a closed directory says what happened, ${width} px ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 })
    await open(page, MOWERS, theme)
    const marks = page.getByTestId('closed-mark')
    await expect(marks).toHaveCount(INFO.length, { timeout: 30_000 })
    await expect(page.getByTestId('closed-pace')).toContainText('La mitad se vendió en 12 días')
    await expect(marks.nth(0)).toContainText('Se vendió en 12 días')
    await expect(marks.nth(1)).toContainText('Estuvo publicado 5 días')
    await expect(marks.nth(2)).toContainText('Estuvo publicado 40 días o más')
    await expect(marks.nth(3)).toContainText('Ya no está publicado')
    await noSideScroll(page)
  })
}

test('the filters of closed adverts search with the others', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const asked = await open(page, MOWERS, 'light')
  await expect(page.getByTestId('closed-mark')).toHaveCount(INFO.length, { timeout: 30_000 })
  await page.getByTestId('filtro-cierre').click()
  await page.getByRole('option', { name: /^Vendido/ }).click()
  await expect(page).toHaveURL(/cierre=vendido/)
  await expect.poll(() => asked.some(search => search.includes('cierre=vendido'))).toBe(true)
})

// The link to the closed adverts shares the line of «Fuentes y cobertura»: on a line of its own it
// pushed the first price of cars (412 px) and rentals (400 px) down (2026-12-25).
for (const path of [
  '/autos-usados-uruguay',
  '/motos-usadas-uruguay',
  '/computadoras-usadas-uruguay',
  '/cortadoras-de-cesped-uruguay',
  '/alquileres-uruguay',
  '/venta-viviendas-uruguay',
  '/repuestos-de-autos-uruguay',
])
  test(`${path}: the link to the closed adverts takes no line on a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    const link = page.getByTestId('closed-link').first()
    const coverage = page.getByTestId('coverage-open').first()
    for (const width of [360, 412]) {
      await page.setViewportSize({ width, height: 780 })
      await expect(link).toBeVisible()
      const [closed, sources] = [await link.boundingBox(), await coverage.boundingBox()]
      expect(Math.abs(closed!.y - sources!.y), `${width} px`).toBeLessThanOrEqual(1)
      await noSideScroll(page)
    }
  })

test.describe('every page with real rows', () => {
  test.skip(!SHOTS, 'reads the published directories: only for captures')
  for (const item of CLOSED_PAGES)
    for (const [width, theme] of [
      [360, 'dark'],
      [1440, 'light'],
    ] as const)
      test(`${item.path} ${width} px ${theme}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 860 })
        await open(page, item.path, theme, true)
        await expect(page.getByTestId('closed-mark').first()).toBeVisible({ timeout: 40_000 })
        await noSideScroll(page)
        await shot(page, `${item.key}-${width}-${theme}`)
      })
})
