import { expect, test, type Page } from '@playwright/test'
import type { CarBrandResponse, CarModelsIndexResponse } from '../../utils/carBrandPage'
import type { CarModelIndexRow } from '../../utils/carModelPage'
import type { CarMarketResponse } from '../../utils/cars'
import type { PublicCarListing } from '../../utils/carsPublic'

// The hub of used cars by make and model, the page of a make and the page of a model, with a mocked API:
// the CI has no database, so each page is reached with a client navigation. It checks that nothing scrolls sideways, that the
// search box narrows the hub and that every button opens the directory on this model. With
// `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) every width is captured in both themes.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const HUB = '/autos-usados-uruguay/precios'
const BRANDS = '/autos-usados-uruguay/marcas'
const WIDTHS = [360, 740, 1280]

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const car = (id: number, over: Partial<PublicCarListing> = {}): PublicCarListing =>
  ({
    key: `ml-MLU70000000${id}`,
    source: 'mercadolibre',
    sourceName: 'Mercado Libre',
    brand: 'Ford',
    brandSlug: 'ford',
    model: 'Focus',
    modelSlug: 'focus',
    marketSlug: 'ford-focus',
    title: 'Ford Focus 2.0 Sedan Titanium At',
    year: 2017,
    km: 112_000 + id * 1000,
    price: 10_900 + id * 100,
    listedPrice: null,
    currency: 'USD',
    priceUsd: 10_900 + id * 100,
    priceConverted: false,
    currencyInferred: false,
    transmission: 'automatica',
    fuel: 'nafta',
    fuelEconomy: null,
    body: { type: 'sedan', basis: 'advert' },
    doors: 4,
    color: 'gris',
    engine: '2.0',
    trim: 'Titanium',
    department: 'Montevideo',
    neighborhood: null,
    sellerType: 'private',
    dealerName: null,
    picture: `https://http2.mlstatic.com/e2e-model-${id}.jpg`,
    pictureCount: 9,
    pictures: [],
    permalink: `https://auto.mercadolibre.com.uy/MLU-70000000${id}-x-_JM`,
    firstSeen: '2026-12-01T12:00:00Z',
    lastSeen: '2026-12-26T10:00:00Z',
    priceDrop: null,
    flags: [],
    risks: [],
    opportunity: null,
    reference: null,
    specs: null,
    ...over,
  }) as unknown as PublicCarListing

const model = (brand: string, name: string, listings: number, fromUsd: number | null) =>
  ({
    slug: `${brand}-${name}`.toLowerCase().replaceAll(' ', '-'),
    brand,
    brandSlug: brand.toLowerCase(),
    model: name,
    listings,
    fromUsd,
    medianUsd: fromUsd && fromUsd * 2,
    body: listings > 200 ? 'hatchback' : 'sedan',
    // One without a photo: its tile keeps the shape.
    photo: listings === 18 ? null : `https://http2.mlstatic.com/e2e-model-${listings}.jpg`,
    yearFrom: 2009,
    yearTo: 2024,
  }) satisfies CarModelIndexRow

const index: CarModelsIndexResponse = {
  generatedAt: '2026-12-26T12:29:00.000Z',
  models: [
    model('Volkswagen', 'Gol', 730, 1763),
    ...['Onix', 'Corsa', 'Spark', 'Cruze', 'Celta', 'Tracker', 'S10', 'Aveo'].map((name, i) =>
      model('Chevrolet', name, 400 - i * 40, 4000 + i * 500)
    ),
    model('Ford', 'Fiesta', 120, 3900),
    model('Ford', 'Focus', 24, 5490),
    model('Ford', 'Ka', 18, null),
  ],
  brands: [
    ['Volkswagen', 21, 2799],
    ['Chevrolet', 29, 2597],
    ['Renault', 18, 1723],
    ['Peugeot', 16, 1353],
    ['Suzuki', 11, 1326],
    ['Fiat', 14, 1266],
    ['Nissan', 11, 1059],
    ['Hyundai', 14, 998],
    ['Ford', 11, 667],
    ['Toyota', 11, 595],
    ['Citroën', 11, 587],
    ['BMW', 13, 434],
    ['Mercedes-Benz', 9, 307],
    ['BYD', 5, 226],
    ['GWM', 3, 56],
  ].map(([name, models, listings]) => ({
    slug: String(name).toLowerCase().replace('ë', 'e'),
    name: String(name),
    models: Number(models),
    listings: Number(listings),
  })),
}
const brand: CarBrandResponse = {
  generatedAt: index.generatedAt,
  brand: index.brands[1]!,
  models: index.models.filter(row => row.brandSlug === 'chevrolet'),
  small: [
    { slug: 'chevrolet-agile', name: 'Agile', listings: 4 },
    { slug: 'chevrolet-blazer', name: 'Blazer', listings: 2 },
  ],
  listings: Array.from({ length: 8 }, (_, id) => car(id, { title: 'Chevrolet Onix 1.0 Turbo' })),
  others: index.brands.filter(row => row.slug !== 'chevrolet'),
  indexable: true,
}

const year = (value: number, n: number, median: number) => ({
  year: value,
  trim: null,
  engine: null,
  transmission: null,
  n,
  sellers: n,
  p25: median - 900,
  median,
  p75: median + 1100,
  kmMedian: 118_000,
})
const market: CarMarketResponse = {
  market: {
    version: 1,
    slug: 'ford-focus',
    brand: 'Ford',
    model: 'Focus',
    brandSlug: 'ford',
    modelSlug: 'focus',
    generatedAt: '2026-12-26T12:29:00.000Z',
    listings: 24,
    offer: {
      n: 19,
      fromUsd: 5490,
      medianUsd: 12_500,
      toUsd: 19_000,
      yearFrom: 2001,
      yearTo: 2020,
      body: 'sedan',
      cheapestKey: 'ml-MLU700000001',
      lowestKmKey: 'ml-MLU700000002',
      newestKey: 'ml-MLU700000003',
      trims: [
        { name: 'Titanium', n: 14, fromUsd: 9900, yearFrom: 2017, yearTo: 2020, searchable: true },
        { name: 'Ambiente', n: 2, fromUsd: 5490, yearFrom: 2009, yearTo: 2009, searchable: true },
        { name: 'se plus', n: 2, fromUsd: 12_800, yearFrom: 2017, yearTo: 2017, searchable: false },
      ],
    },
    photo: 'https://http2.mlstatic.com/e2e-model-24.jpg',
    byYear: [2020, 2019, 2018, 2017, 2016, 2014, 2013, 2011, 2009, 2001].map((value, i) => ({
      year: value,
      n: i === 3 ? 11 : 1 + (i % 3),
      fromUsd: i === 5 ? null : 19_000 - i * 1500,
      photo: i === 5 ? null : `https://http2.mlstatic.com/e2e-model-y${value}.jpg`,
    })),
    years: [year(2018, 5, 13_900), year(2017, 11, 12_800)],
    rows: [],
    guide: [],
    guideUpdatedAt: null,
  },
  listings: Array.from({ length: 9 }, (_, id) => car(id)),
  picks: [
    {
      kind: 'cheapest',
      car: car(1, {
        title: 'Ford Focus 1.6 One Ambiente Mp3',
        year: 2009,
        price: 5490,
        priceUsd: 5490,
      }),
    },
    { kind: 'lowest-km', car: car(2, { km: 30_000, price: 19_000, priceUsd: 19_000 }) },
    { kind: 'newest', car: car(3, { year: 2020, price: 12_500, priceUsd: 12_500 }) },
  ],
  related: {
    sameBrand: [model('Ford', 'Fiesta', 120, 3900), model('Ford', 'Ka', 18, null)],
    similar: [model('Chevrolet', 'Cruze', 280, 5500)],
  },
  opportunities: [],
  indexable: true,
  modelInfo: null,
  care: null,
}

async function open(page: Page, path: string, theme: 'light' | 'dark') {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route('https://http2.mlstatic.com/e2e-model-*', route =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900"><rect width="1200" height="900" fill="hsl(210 20% 55%)"/></svg>',
    })
  )
  await page.route('**/api/cars/modelos', route => route.fulfill({ json: index }))
  await page.route('**/api/cars/marcas/chevrolet', route => route.fulfill({ json: brand }))
  await page.route('**/api/cars/market/ford-focus', route => route.fulfill({ json: market }))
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
  await expect(page).toHaveURL(new RegExp(`${path}$`), { timeout: 30_000 })
}

async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const wide = [
      ...document.querySelectorAll(
        'main table, main h1, main h2, main .cu-listing-card, main .cu-row, main .cu-surface, main .stat-row > *'
      ),
    ]
      .filter(node => node.getBoundingClientRect().right > width + 1)
      .map(node => node.className || node.tagName)
    return { page: document.documentElement.scrollWidth - width, wide }
  })
  expect(overflow.wide).toEqual([])
  expect(overflow.page).toBeLessThanOrEqual(1)
}

const PAGES = [
  { name: 'portada', path: HUB, heading: 'Autos usados por marca y modelo' },
  {
    name: 'marca',
    path: `${BRANDS}/chevrolet`,
    heading: 'Chevrolet usados en venta en Uruguay',
  },
  { name: 'modelo', path: `${HUB}/ford-focus`, heading: 'Ford Focus usados en venta en Uruguay' },
] as const

for (const target of PAGES)
  for (const theme of ['light', 'dark'] as const)
    test(`${target.name} (${theme}): without side scroll`, async ({ page }) => {
      await page.setViewportSize({ width: WIDTHS[0]!, height: 800 })
      await open(page, target.path, theme)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(target.heading)
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 })
        // Photos wait until they are near the screen: walk the page before looking at it whole.
        if (SHOTS)
          await page.evaluate(async () => {
            for (let y = 0; y < document.body.scrollHeight; y += 700) {
              window.scrollTo(0, y)
              await new Promise(resolve => setTimeout(resolve, 60))
            }
            window.scrollTo(0, 0)
          })
        await page.waitForTimeout(300)
        await expectNoSideScroll(page)
        if (SHOTS)
          await page.screenshot({
            path: `test-results/modelos/${target.name}-${width}-${theme}.png`,
            fullPage: true,
            animations: 'disabled',
          })
      }
    })

test('the model page opens the directory on this model and on a version', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page, `${HUB}/ford-focus`, 'light')
  const main = page.locator('main')
  await expect(main.getByRole('link', { name: 'Ver los 24 avisos' }).first()).toHaveAttribute(
    'href',
    /\/autos-usados-uruguay\?brand=ford&model=ford-focus$/
  )
  await expect(main.getByRole('link', { name: /Ford Focus Titanium.*14 avisos/ })).toHaveAttribute(
    'href',
    /model=ford-focus&q=Titanium/
  )
  // Buscar «SE Plus» traería otros avisos: la fila informa y no enlaza.
  await expect(main.getByText('Ford Focus SE Plus')).toBeVisible()
  await expect(main.getByRole('link', { name: /Ford Focus SE Plus/ })).toHaveCount(0)
})

test('the share button never covers the title beside the photo', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 })
  await open(page, `${HUB}/ford-focus`, 'light')
  const gap = await page.locator('main .page-head').evaluate(head => {
    const range = document.createRange()
    range.selectNodeContents(head.querySelector('h1')!)
    return (
      head.querySelector('.share-trigger')!.getBoundingClientRect().left -
      range.getBoundingClientRect().right
    )
  })
  expect(gap).toBeGreaterThan(0)
})

test('the filters of a make start as close to its title as any other section', async ({ page }) => {
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    await open(page, `${BRANDS}/chevrolet`, 'light')
    const gap = await page.locator('#modelos').evaluate(section => {
      const range = document.createRange()
      range.selectNodeContents(section.querySelector('h2')!)
      return (
        section.querySelector('.v-chip')!.getBoundingClientRect().top -
        range.getBoundingClientRect().bottom
      )
    })
    // 16px of the section; on a wide screen the field beside the chips is 17px taller, half of it above.
    expect(gap).toBeGreaterThan(12)
    expect(gap).toBeLessThan(width < 600 ? 20 : 28)
  }
})

test('the hub finds a model by name and opens its page', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page, HUB, 'light')
  const main = page.locator('main')
  const search = main.getByTestId('car-models-search').locator('input')
  // Without a search each make shows four; a search shows every match.
  await expect(main.getByRole('link', { name: /Chevrolet Aveo/ })).toHaveCount(0)
  await search.fill('aveo')
  await expect(main.getByRole('link', { name: /Chevrolet Aveo/ })).toBeVisible()
  await search.fill('chevrolet')
  await expect(main.getByRole('link', { name: /Chevrolet .* avisos/ })).toHaveCount(8)
  await search.fill('focus')
  await expect(main.getByRole('heading', { name: 'Volkswagen' })).toHaveCount(0)
  await expect(main.getByRole('heading', { name: 'Elegí la marca' })).toHaveCount(0)
  await main.getByRole('link', { name: /Ford Focus.*24 avisos/ }).click()
  await expect(page).toHaveURL(new RegExp(`${HUB}/ford-focus$`))
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Ford Focus')
})

test('the hub filters by body and leads to a make, and the make to a model', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page, HUB, 'light')
  const main = page.locator('main')
  await main.getByTestId('car-bodies').getByText('Sedán').click()
  await expect(main.getByRole('heading', { name: 'Volkswagen' })).toHaveCount(0)
  await main.getByTestId('car-bodies').getByText('Hatchback').click()
  await expect(main.getByRole('heading', { name: 'Volkswagen', exact: true })).toBeVisible()
  await main.getByRole('link', { name: 'Ver los 29 modelos de Chevrolet' }).click()
  await expect(page).toHaveURL(new RegExp(`${BRANDS}/chevrolet$`))
  await expect(main.getByRole('link', { name: /Agile/ })).toHaveAttribute(
    'href',
    /brand=chevrolet&model=chevrolet-agile$/
  )
  await main.getByTestId('car-brand-sort').click()
  await page.getByRole('option', { name: 'Más baratos' }).click()
  await expect(main.locator('#modelos a').first()).toContainText('Chevrolet Onix')
  await expect(main.locator('#modelos a').first()).toHaveAttribute(
    'href',
    /\/precios\/chevrolet-onix$/
  )
})

test('each year opens the directory on that year, and the old ones wait folded', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page, `${HUB}/ford-focus`, 'light')
  const years = page.locator('#anios')
  await expect(years.getByRole('link', { name: /Focus 2017.*11 avisos/ })).toHaveAttribute(
    'href',
    /model=ford-focus&yearMin=2017&yearMax=2017$/
  )
  await expect(years.getByRole('link', { name: /Focus 2001/ })).toBeHidden()
  await years.getByRole('button', { name: 'Ver los años anteriores' }).click()
  await expect(years.getByRole('link', { name: /Focus 2001/ })).toBeVisible()
})
