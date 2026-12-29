import { expect, test, type Page } from '@playwright/test'
import { cortacespedEmptyList } from '../../utils/cortacesped'
import {
  MOST_VIEWED_PAGES,
  MOST_VIEWED_PATH,
  VIEW_PERIODS,
  type ItemInterest,
  type MostViewedHubResponse,
  type MostViewedResponse,
  type MostViewedRow,
} from '../../utils/mostViewed'

// What people look at (docs/app/MAS_VISTOS.md): the index, one ranking, and the block of each advert,
// which is also what counts the visit. The CI has no database, so each page is opened from another one
// and the browser gets the answers below. With `TABLE_AUDIT_SHOTS=1` it also leaves captures.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const CARS = '/autos-usados-uruguay/mas-vistos'
const MOWERS = '/cortadoras-de-cesped-uruguay'

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const dayOf = (back: number) =>
  new Date(Date.parse('2026-12-26T12:00:00Z') - back * 86_400_000).toISOString().slice(0, 10)

const TITLES = [
  'Volkswagen Gol 1.6 Power Aire y Dirección',
  'Chevrolet Onix Joy',
  'Toyota Hilux 2.8 SRX Doble Cabina 4x4 Automática Full Extra Impecable Único Dueño',
  'Fiat Uno Way',
]
const PIXEL =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="800" height="600"%3E%3Crect width="800" height="600" fill="%23789"/%3E%3C/svg%3E'
const ROWS: MostViewedRow[] = Array.from({ length: 32 }, (_, index) => ({
  id: `mercadolibre-MLU${1000 + index}`,
  title: TITLES[index % TITLES.length]!,
  image: index % 4 === 3 ? null : PIXEL,
  price: index === 4 ? null : 7_500 + index * 900,
  currency: index % 5 ? 'USD' : 'UYU',
  facts: [String(2012 + (index % 12)), '98.000 km', 'Montevideo'],
  path: `/autos-usados-uruguay/mercadolibre-MLU${1000 + index}`,
  url: null,
}))
/** The second place sold, the fourth was taken down: both keep their place. */
const CLOSED: Record<number, MostViewedRow['closed']> = {
  1: { state: 'sold', since: '2026-12-24T15:00:00.000Z', days: 12, exact: true },
  3: { state: 'unlisted', since: '2026-12-20', days: 45, exact: false },
}
for (const [place, closed] of Object.entries(CLOSED)) ROWS[Number(place)]!.closed = closed
const segment = (dim: string, title: string, query: string, labels: string[]) => ({
  dim,
  title,
  rows: labels.map((label, index) => ({
    label,
    query: { [query]: label.toLowerCase().replace(/\W+/g, '-') },
    visits: 400 - index * 60,
    visitsPct: 24 - index * 4,
    listedPct: [8, 21, 15, 12, 9, 6][index]!,
  })),
})
const RANKING: MostViewedResponse = {
  status: 'ok',
  generatedAt: '2026-12-26T14:14:00.000Z',
  since: dayOf(89),
  ownSince: dayOf(3),
  daily: Array.from({ length: 90 }, (_, index) => ({
    day: dayOf(89 - index),
    visits: index % 13 ? 20 + ((index * 37) % 90) : 0,
  })),
  periods: VIEW_PERIODS.map(days => ({
    days,
    visits: 61 * days,
    items: 30 * days,
    exits: 9 * days,
    top: ROWS.slice(0, days === 7 ? 6 : 32).map((row, index) => ({
      id: row.id,
      visits: days === 7 ? 20 - index : 96 - index * 2,
      exits: 3,
      before: days === 7 ? [12, 25, 18, null, 9, 15][index]! : null,
    })),
    segments: [
      segment('modelo', 'Modelo', 'model', ['Gol', 'Onix', 'Hilux', 'Uno', 'Corsa', 'Yaris']),
      segment('marca', 'Marca', 'brand', ['Volkswagen', 'Chevrolet', 'Fiat', 'Toyota']),
      segment('precio', 'Precio', 'priceMax', ['Hasta US$ 5.000', 'US$ 5.000 a 10.000']),
    ],
  })),
  rows: ROWS,
}
/** Adverts without a page of their own: they open in the sheet over the ranking. */
const SOFAS: MostViewedRow[] = ROWS.slice(0, 3).map((row, index) => ({
  ...row,
  image: index < 2 ? PIXEL : null,
  path: null,
  closed: index === 1 ? CLOSED[1] : index === 2 ? { ...CLOSED[1]!, state: 'removed' } : undefined,
  // Whoever took the third one down took its link too.
  url: index === 2 ? null : `https://articulo.mercadolibre.com.uy/MLU-${index + 1}-sofa-_JM`,
}))
const HUB: MostViewedHubResponse = {
  status: 'ok',
  generatedAt: RANKING.generatedAt,
  ownSince: RANKING.ownSince,
  items: MOST_VIEWED_PAGES.slice(0, 15).map((page, index) => ({
    key: page.key,
    visits: 4_200 - index * 270,
    items: 900 - index * 50,
    top: ROWS.slice(index, index + 3).map((row, place) => ({ ...row, visits: 40 - place * 7 })),
  })),
}
const INTEREST: ItemInterest = {
  week: 14,
  month: 47,
  exits: 6,
  days: Array.from({ length: 30 }, (_, index) => (index % 4 ? index % 5 : 0)),
  rank: 12,
  ranked: 340,
}
const MOWER = {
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
}

interface Asked {
  visits: unknown[]
  interest: string[]
}
async function open(page: Page, path: string, theme: 'light' | 'dark' = 'light', counts = false) {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(
    ([value, measured]) => {
      localStorage.setItem('cu_theme', value as string)
      // A browser driven by a program is not counted unless it asks to (utils/automatedClient.ts).
      if (measured) localStorage.setItem('cu_measure_automation', '1')
    },
    [theme, counts] as const
  )
  const asked: Asked = { visits: [], interest: [] }
  const answer = (pathname: string, json: unknown) =>
    page.route(
      url => url.pathname === pathname,
      route => route.fulfill({ json })
    )
  await answer('/api/directorios/mas-vistos', HUB)
  await answer('/api/directorios/mas-vistos/autos', RANKING)
  await answer('/api/directorios/mas-vistos/equipar', {
    ...RANKING,
    periods: RANKING.periods.map(period => ({ ...period, top: period.top.slice(0, 3) })),
    rows: SOFAS,
  })
  await answer('/api/cortacesped', {
    ...cortacespedEmptyList({ pagina: 1 }, 'ok'),
    generatedAt: RANKING.generatedAt,
    total: 2,
    items: [MOWER, { ...MOWER, listingId: 'fb:2', url: MOWER.url.replace('/1/', '/2/') }],
  })
  await page.route(
    url => url.pathname.startsWith('/api/directorios/interes/'),
    route => {
      asked.interest.push(decodeURIComponent(new URL(route.request().url()).pathname))
      return route.fulfill({ json: INTEREST })
    }
  )
  await page.route(
    url => url.pathname === '/api/directorios/visita',
    route => {
      asked.visits.push(route.request().postDataJSON())
      return route.fulfill({ status: 204 })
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
const shot = async (page: Page, name: string, fullPage = true) => {
  if (SHOTS) await page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage })
}

for (const [width, theme] of [
  [360, 'light'],
  [390, 'dark'],
  [740, 'light'],
  [1280, 'dark'],
  [1440, 'light'],
] as const) {
  test(`the index leads to each ranking, ${width} px ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await open(page, MOST_VIEWED_PATH, theme)
    const hub = page.getByTestId('most-viewed-hub')
    await expect(hub.locator('ol')).toHaveCount(HUB.items.length, { timeout: 30_000 })
    for (const item of MOST_VIEWED_PAGES)
      await expect(hub.locator(`a[href="${item.path}"]`).first()).toBeAttached()
    // On a phone, the first of each directory and no more.
    await expect(hub.locator('ol').first().locator('> li:visible')).toHaveCount(width < 600 ? 1 : 3)
    await noSideScroll(page)
    await shot(page, `indice-${width}-${theme}`)
  })

  test(`a ranking and what is looked at most, ${width} px ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await open(page, CARS, theme)
    const places = page.getByTestId('most-viewed-ranking').locator('> li')
    await expect(places).toHaveCount(20, { timeout: 30_000 })
    await expect(places.first()).toContainText(TITLES[0]!)
    await expect(places.first()).toContainText('96 visitas')
    // What sold keeps its place, its page and what it asked.
    const marks = page.getByTestId('most-viewed-ranking').getByTestId('closed-state')
    await expect(marks).toHaveText(['Vendido', 'Ya no está publicado'])
    await expect(places.nth(1)).toContainText('Se vendió en 12 días')
    await expect(places.nth(1)).toContainText('Pedía US$ 8.400')
    await expect(places.nth(1).locator('a')).toHaveAttribute('href', ROWS[1]!.path!)
    await noSideScroll(page)
    await shot(page, `autos-${width}-${theme}`)

    await page.getByTestId('most-viewed-more').click()
    await expect(places).toHaveCount(32)
    await page.getByTestId('most-viewed-periods').getByRole('button', { name: '7 días' }).click()
    await expect(places).toHaveCount(6)
    await expect(places.first()).toContainText('8 más que antes')
    await expect(places.nth(1)).toContainText('6 menos que antes')
    await expect(page.locator('#que-se-mira-mas a', { hasText: 'Onix' })).toHaveAttribute(
      'href',
      '/autos-usados-uruguay?model=onix'
    )
    await noSideScroll(page)
  })
}

// Owner, 2026-12-26: on a phone a card leads with its picture, and a tap opens the sheet of the advert.
test('on a phone the picture leads and an advert without a page opens here', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await open(page, '/equipar-casa-uruguay/productos/mas-vistos', 'dark')
  const places = page.getByTestId('most-viewed-ranking').locator('> li')
  await expect(places).toHaveCount(3, { timeout: 30_000 })
  const picture = (await places.first().locator('img').boundingBox())!
  const card = (await places.first().boundingBox())!
  expect(picture.width).toBeGreaterThan(card.width - 4)
  expect(picture.y - card.y).toBeLessThan(4)
  // Without a picture it stays a row: an empty frame says nothing.
  expect((await places.nth(2).boundingBox())!.height).toBeLessThan(220)
  await noSideScroll(page)
  await shot(page, 'equipar-390-dark')
  await places.nth(1).getByRole('link').click()
  const sheet = page.getByTestId('quick-view')
  await expect(sheet.getByRole('heading', { name: TITLES[1]! })).toBeVisible()
  await expect(sheet.getByTestId('quick-view-external')).toHaveAttribute('href', SOFAS[1]!.url!)
  // It sold: what became of it leads its facts, and nobody counts who looks at it.
  await expect(sheet).toContainText('Vendido')
  await expect(sheet).toContainText('Pedía')
  await expect(sheet.getByTestId('directory-interest')).toHaveCount(0)
  await shot(page, 'equipar-ficha-390-dark', false)
  await sheet.getByTestId('quick-view-close').click()
  await expect(places.first()).toBeVisible()
  // Without a link it still opens here, and says what became of it.
  await places.nth(2).getByRole('button').click()
  await expect(sheet).toContainText('Ya no está publicado')
  await expect(sheet.getByTestId('quick-view-external')).toHaveCount(0)
  await sheet.getByTestId('quick-view-close').click()
  await expect(page).toHaveURL(/mas-vistos$/)
})

test('a bar tells the visits of its day', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page, CARS)
  const bars = page.locator('#por-dia .mv-bars')
  await expect(bars).toBeVisible({ timeout: 30_000 })
  await expect(bars.locator('figcaption')).toContainText('Hoy')
  const plot = bars.locator('.mv-bars__plot')
  await plot.scrollIntoViewIfNeeded()
  const box = (await plot.boundingBox())!
  await page.mouse.move(box.x + 3, box.y + box.height / 2)
  await expect(bars.locator('figcaption')).toContainText('27 de noviembre')
})

// The translated pages come whole from the server, which has no database here: this is the layout
// that Arabic and Hebrew get.
test('the ranking fits from right to left', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page, CARS)
  await expect(page.getByTestId('most-viewed-ranking').locator('> li')).toHaveCount(20, {
    timeout: 30_000,
  })
  await page.evaluate(() => (document.documentElement.dir = 'rtl'))
  await noSideScroll(page)
  await shot(page, 'autos-rtl-360')
})

for (const [width, theme] of [
  [360, 'light'],
  [1280, 'dark'],
] as const)
  test(`an advert shows and counts its visits, ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    const asked = await open(page, MOWERS, theme, true)
    const card = page.locator('[data-listing-id="fb:1"]')
    await expect(card).toBeVisible({ timeout: 30_000 })
    await card.getByRole('link', { name: MOWER.title }).last().click()
    const block = page.getByTestId('directory-interest')
    await expect(block).toBeVisible()
    await block.scrollIntoViewIfNeeded()
    await expect(page.getByTestId('directory-interest-rank')).toContainText('Puesto 12 de 340')
    await expect(block).toContainText('47')
    expect(asked.interest).toEqual(['/api/directorios/interes/cortadoras/fb:1'])
    // Three seconds in front of it is one visit, and only one.
    await expect
      .poll(() => asked.visits, { timeout: 15_000 })
      .toEqual([{ d: 'cortadoras', id: 'fb:1', k: 'visita' }])
    await noSideScroll(page)
    await shot(page, `vista-rapida-${width}-${theme}`, false)
  })
