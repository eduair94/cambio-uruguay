import { expect, test, type Page } from '@playwright/test'
import type { CarsResponse } from '../../utils/cars'
import type { PublicCarListing, PublicCarReviewReport } from '../../utils/carsPublic'

// The owners' score of a car model with a mocked API (the CI has no database, so the page is reached
// with a client navigation): the line of the card, the filter and the order in the URL, the block of
// the quick view and of the listing page, and the vote. With `TABLE_AUDIT_SHOTS=1` (the `shots` input
// of the e2e workflow) every step is captured.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const LIST = '/autos-usados-uruguay'
/** sha256('e2e' + 0): the proof of work of the mock. */
const CHALLENGE = '4f81644bfab7f01d1991551a23614b9c52cdbf3cdbca368c916a781d1f8827bc'

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const car = (id: number, over: Partial<PublicCarListing> = {}): PublicCarListing => ({
  // Una clave corta es un 404 antes de pedir nada (carKeyValid).
  key: `ml-MLU${600_000_000 + id}`,
  source: 'mercadolibre',
  sourceName: 'Mercado Libre',
  brand: 'Peugeot',
  brandSlug: 'peugeot',
  model: '208',
  modelSlug: '208',
  marketSlug: 'peugeot-208',
  title: 'Peugeot 208 1.2 Active',
  year: 2020,
  km: 61_000,
  price: 13_900,
  listedPrice: null,
  currency: 'USD',
  priceUsd: 13_900,
  priceConverted: false,
  currencyInferred: false,
  transmission: 'manual',
  fuel: 'nafta',
  fuelEconomy: null,
  body: { type: 'hatchback', basis: 'advert' },
  doors: 5,
  color: 'gris',
  dimensions: null,
  size: null,
  modelFacts: null,
  safety: null,
  engine: '1.2',
  trim: 'Active',
  department: 'Montevideo',
  neighborhood: null,
  sellerType: 'dealer',
  dealerName: null,
  picture: `https://http2.mlstatic.com/e2e-car-${id}.jpg`,
  pictureCount: 1,
  pictures: [],
  permalink: `https://auto.mercadolibre.com.uy/MLU-${id}-auto-_JM`,
  firstSeen: '2026-12-20T12:00:00.000Z',
  lastSeen: '2026-12-26T12:00:00.000Z',
  priceDrop: null,
  flags: [],
  risks: [],
  opportunity: null,
  reference: null,
  specs: null,
  review: { score: 3.8, people: 41 },
  ...over,
})
const report: PublicCarReviewReport = {
  marketSlug: 'peugeot-208',
  brand: 'Peugeot',
  model: '208',
  score: 3.8,
  people: 41,
  histogram: [1, 7, 1, 23, 9],
  likes: [
    { theme: 'confiabilidad', people: 14 },
    { theme: 'consumo', people: 9 },
    { theme: 'manejo', people: 7 },
    { theme: 'confort', people: 7 },
    { theme: 'tecnologia', people: 4 },
  ],
  dislikes: [
    { theme: 'confiabilidad', people: 7 },
    { theme: 'repuestos', people: 4 },
    { theme: 'terminacion', people: 4 },
  ],
  countries: { br: 17, ar: 12, cl: 7, uy: 5 },
  site: 0,
  threads: [
    {
      title: '¿Qué tal salió el Peugeot 208 para uso diario en Montevideo y algún viaje largo?',
      sub: 'AutosUy',
      url: 'https://www.reddit.com/r/AutosUy/comments/abc123/x/',
      people: 6,
    },
  ],
  updatedAt: '2026-12-26T04:40:00.000Z',
}
const cars = [
  car(1),
  // Un modelo con pocas opiniones no dice nada en la tarjeta.
  car(2, { model: 'Rifter', marketSlug: 'peugeot-rifter', review: null }),
  ...Array.from({ length: 5 }, (_, index) => car(index + 3)),
]
const list = {
  generatedAt: '2026-12-26T12:00:00.000Z',
  usdUyu: 40,
  total: 20_015,
  page: 1,
  perPage: 24,
  items: cars,
  facets: {
    brands: [{ slug: 'peugeot', name: 'Peugeot', count: 1900 }],
    models: [],
    departments: [],
    sources: [],
    bodies: [],
    ratings: [
      { slug: 'alto', name: '4 o más', count: 2100 },
      { slug: 'medio', name: 'De 3,5 a 3,9', count: 6400 },
    ],
  },
  coverage: { listings: 20_015, lastReadAt: '2026-12-26T12:00:00.000Z', models: [], sources: [] },
} as unknown as CarsResponse

async function open(page: Page, path: string, theme: 'light' | 'dark') {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route('https://http2.mlstatic.com/**', route =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#8fa3b0"/></svg>',
    })
  )
  await page.route(
    url => url.pathname === '/api/cars',
    route => route.fulfill({ json: list })
  )
  await page.route(
    url => url.pathname.startsWith('/api/cars/ficha/'),
    route =>
      route.fulfill({
        json: {
          car: cars[0],
          cohort: null,
          market: null,
          similar: [],
          opportunity: null,
          priceHistory: null,
          insight: null,
          modelInfo: null,
        },
      })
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
}

/** The report, and what a vote sends; the proof of work is the real one, solved in the browser. */
async function mockReviews(page: Page, body: { report: PublicCarReviewReport | null }) {
  const votes: Array<Record<string, unknown>> = []
  await page.route(
    url => url.pathname.startsWith('/api/cars/opiniones/'),
    async route => {
      if (route.request().method() === 'POST') {
        votes.push(route.request().postDataJSON())
        return route.fulfill({ json: { ok: true } })
      }
      return route.fulfill({ json: body })
    }
  )
  await page.route(
    url => url.pathname === '/api/pow/challenge',
    route =>
      route.fulfill({
        json: {
          algorithm: 'SHA-256',
          challenge: CHALLENGE,
          maxnumber: 1,
          salt: 'e2e',
          signature: 'e2e',
        },
      })
  )
  return votes
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return
  await page.waitForTimeout(400)
  await page.screenshot({
    path: `test-results/puntaje-duenos/${name}.png`,
    animations: 'disabled',
  })
}
const noSideScroll = async (page: Page) =>
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    )
  ).toBeLessThanOrEqual(1)

for (const [width, theme] of [
  [360, 'dark'],
  [1440, 'light'],
] as const) {
  test(`la tarjeta, la vista rápida, la ficha y el voto (${width} px, ${theme})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 })
    const votes = await mockReviews(page, { report })
    await open(page, LIST, theme)
    const cards = page.locator('.cu-listing-card')
    await expect(cards.first().getByTestId('car-review-line')).toContainText('3,8 de 5', {
      timeout: 30_000,
    })
    await expect(cards.nth(1).getByTestId('car-review-line')).toHaveCount(0)
    await cards.first().scrollIntoViewIfNeeded()
    await noSideScroll(page)
    await shot(page, `tarjeta-${width}`)

    await cards.first().locator('.cu-stretched-link').click()
    const quick = page.getByRole('dialog').getByTestId('car-reviews')
    await expect(quick.getByTestId('car-reviews-likes')).toContainText('Confiabilidad')
    // El voto va en la ficha: un popup adentro de otro no.
    await expect(quick.getByTestId('car-reviews-vote')).toHaveCount(0)
    await quick.scrollIntoViewIfNeeded()
    await shot(page, `vista-rapida-${width}`)
    await page.getByRole('dialog').getByTestId('quick-view-detail').click()

    await expect(page).toHaveURL(new RegExp(`${LIST}/ml-MLU600000001$`))
    const block = page.locator('#seguridad-y-medidas').getByTestId('car-reviews')
    await expect(block).toContainText('32 de 41 están conformes con el modelo')
    await block.getByRole('button', { name: 'De dónde salen' }).click()
    await expect(block.getByRole('link', { name: /Peugeot 208 para uso diario/ })).toHaveAttribute(
      'rel',
      'noopener nofollow'
    )
    await block.scrollIntoViewIfNeeded()
    await noSideScroll(page)
    await shot(page, `ficha-${width}`)

    await block.getByTestId('car-reviews-vote').click()
    const dialog = page.getByTestId('car-review-dialog')
    await expect(dialog).toContainText('Peugeot 208')
    await expect(dialog.getByTestId('car-review-send')).toBeDisabled()
    await dialog.getByRole('button', { name: '4 de 5 estrellas' }).click()
    await dialog.getByText('Consumo', { exact: true }).first().click()
    await shot(page, `voto-${width}`)
    await dialog.getByTestId('car-review-send').click()
    await expect(dialog.getByTestId('car-review-sent')).toBeVisible({ timeout: 20_000 })
    expect(votes[0]).toMatchObject({ rating: 4, likes: ['consumo'], dislikes: [], website: '' })
  })
}

test('filtra por tramos y ordena por puntaje, y las dos cosas quedan en la dirección', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await mockReviews(page, { report })
  await open(page, `${LIST}?puntaje=alto,medio&sort=rating`, 'light')
  await expect(page.locator('.cu-listing-card').first()).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('#main')).toContainText('Puntaje de dueños: 4 o más o de 3,5 a 3,9')
  await expect(page.locator('#main')).toContainText('Mejor puntuados por sus dueños')
  await page.getByTestId('car-filter-puntaje').scrollIntoViewIfNeeded()
  await shot(page, 'filtro-1440')
})

test('un modelo sin puntaje lo dice y deja votar', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await mockReviews(page, { report: { ...report, score: null, people: 3, threads: [] } })
  await open(page, `${LIST}/ml-MLU600000001`, 'light')
  const block = page.locator('#seguridad-y-medidas').getByTestId('car-reviews')
  await expect(block).toBeVisible({ timeout: 30_000 })
  await expect(block.getByTestId('car-reviews-none')).toBeVisible()
  await expect(block.getByTestId('car-reviews-vote')).toBeVisible()
  await noSideScroll(page)
  await shot(page, 'sin-puntaje-360')
})
