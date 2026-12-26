import { expect, test, type Page } from '@playwright/test'
import type { ClosedListResponse, ClosedPublicListing } from '../../utils/closedListings'

// /avisos-vendidos-uruguay: what each card may claim. An advert that left its portal is never called
// sold, and one Facebook took down links nowhere. The rows are invented: the page is opened from
// another one, so the browser asks for the list and the answer below is the one drawn.
// With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) each width is captured.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const PATH = '/avisos-vendidos-uruguay'

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const row = (over: Partial<ClosedPublicListing>): ClosedPublicListing => ({
  id: 'fb:1',
  rubro: 'computadoras',
  state: 'sold',
  since: '2026-12-24T15:00:00.000Z',
  title: 'PC gamer gama media, Ryzen 5 y RTX 3060',
  price: 55_000,
  currency: 'UYU',
  image: null,
  url: 'https://www.facebook.com/marketplace/item/1/',
  place: 'Maldonado',
  source: 'facebook',
  facts: {},
  ...over,
})
const ITEMS: ClosedPublicListing[] = [
  row({}),
  row({
    id: 'fb:2',
    rubro: 'alquileres',
    title: 'Apartamento de un dormitorio en Pocitos con balcón al frente',
    price: 28_000,
    place: 'Pocitos, Montevideo',
    facts: { propertyType: 'apartamento', bedrooms: 1, area: 45 },
  }),
  row({ id: 'fb:3', rubro: 'motos', state: 'reserved', title: 'Yumbo GS 200', price: null }),
  row({
    id: 'MLU-4',
    rubro: 'autos',
    state: 'unlisted',
    since: '2026-12-20',
    title: 'Volkswagen Gol 1.6 Trendline',
    price: 9_800,
    currency: 'USD',
    url: 'https://auto.mercadolibre.com.uy/MLU-4',
    source: 'mercadolibre',
    facts: { year: 2015, km: 98_000 },
  }),
  row({ id: 'fb:5', rubro: 'equipar', state: 'removed', title: 'Heladera James', url: null }),
]
const ANSWER: ClosedListResponse = {
  status: 'ok',
  generatedAt: '2026-12-25T15:55:00.000Z',
  total: ITEMS.length,
  page: 1,
  perPage: 24,
  items: ITEMS,
  counts: {
    computadoras: { sold: 1 },
    alquileres: { sold: 1 },
    motos: { reserved: 1 },
    autos: { unlisted: 1 },
    equipar: { removed: 1 },
  },
}

async function open(page: Page, theme: 'light' | 'dark') {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route(
    url => url.pathname === '/api/avisos-cerrados',
    route => route.fulfill({ json: ANSWER })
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
  // A client navigation makes the mock apply to useAsyncData; the CI has no database for the SSR.
  await page.evaluate(
    path =>
      (
        document.querySelector('#__nuxt') as unknown as {
          __vue_app__: { config: { globalProperties: { $router: { push(to: string): unknown } } } }
        }
      ).__vue_app__.config.globalProperties.$router.push(path),
    PATH
  )
  await expect(page.getByTestId('closed-card')).toHaveCount(ITEMS.length, { timeout: 30_000 })
}

for (const [width, theme] of [
  [360, 'light'],
  [390, 'dark'],
  [820, 'light'],
  [1440, 'dark'],
  [1440, 'light'],
] as const) {
  test(`cards say only what is known, ${width} px ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 })
    await open(page, theme)
    const cards = page.getByTestId('closed-card')
    await expect(page.getByTestId('closed-state')).toHaveText([
      'Vendido',
      'Alquilado',
      'Reservado',
      'Ya no está publicado',
      'Ya no está publicado',
    ])
    await expect(cards.nth(0)).toContainText('Pedía $ 55.000')
    await expect(cards.nth(2)).not.toContainText('Pedía')
    await expect(cards.nth(3)).toContainText('Publicado por última vez: 20 de diciembre')
    await expect(cards.nth(3)).toContainText('2015 · 98.000 km')
    await expect(cards.nth(4).getByRole('link')).toHaveCount(0)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    )
    expect(overflow).toBeLessThanOrEqual(1)
    if (SHOTS)
      await page.screenshot({
        path: test.info().outputPath(`avisos-vendidos-${width}-${theme}.png`),
        fullPage: true,
      })
  })
}
