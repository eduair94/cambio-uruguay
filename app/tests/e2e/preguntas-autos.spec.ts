import { expect, test, type Page } from '@playwright/test'
import type { PublicCarListing } from '../../utils/carsPublic'
import type { CarQuestionResponse, CarQuestionsIndexResponse } from '../../utils/carQuestions'
import { compareQuestion, searchQuestion } from '../fixtures/carQuestions'

// The used-car questions (/autos-usados-uruguay/preguntas and its pages) with a mocked API: the CI
// has no database, so each page is reached with a client navigation. It checks that nothing scrolls
// sideways and that the answer's buttons open the directory with the same requirements. With
// `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) every width is captured in both themes.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const HUB = '/autos-usados-uruguay/preguntas'
const WIDTHS = [360, 740, 1280]

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const car = (id: number): PublicCarListing =>
  ({
    key: `carone-${id}`,
    source: 'carone',
    sourceName: 'Car One',
    brand: 'Renault',
    brandSlug: 'renault',
    model: 'Kwid',
    modelSlug: 'kwid',
    marketSlug: 'renault-kwid',
    title: 'Renault Kwid Intense Automático',
    year: 2021,
    km: 48_000 + id * 1000,
    price: 9_000 + id * 100,
    listedPrice: null,
    currency: 'USD',
    priceUsd: 9_000 + id * 100,
    priceConverted: false,
    currencyInferred: false,
    transmission: 'automatica',
    fuel: 'nafta',
    fuelEconomy: null,
    body: { type: 'hatchback', basis: 'advert' },
    doors: 5,
    color: 'gris',
    engine: '1.0',
    trim: 'Intense',
    department: 'Montevideo',
    neighborhood: null,
    sellerType: 'dealer',
    dealerName: 'Car One',
    picture: `https://http2.mlstatic.com/e2e-question-${id}.jpg`,
    pictureCount: 1,
    pictures: [],
    permalink: `https://carone.com.uy/renault-kwid-${id}`,
    firstSeen: '2026-12-01T12:00:00Z',
    lastSeen: '2026-12-22T10:00:00Z',
    priceDrop: null,
    flags: [],
    risks: [],
    opportunity: null,
    reference: null,
    specs: null,
  }) as unknown as PublicCarListing

const search = searchQuestion({ listings: Array.from({ length: 8 }, (_, id) => car(id)) })
const compare = compareQuestion()
const index: CarQuestionsIndexResponse = {
  analyzedAt: search.analyzedAt,
  searches: [
    {
      slug: search.slug,
      label: 'Autos automáticos usados hasta US$\u00A010.000, desde 2020',
      total: 27,
    },
    { slug: 'autos-hibridos', label: 'Autos híbridos usados', total: 512 },
    { slug: 'autos-electricos', label: 'Autos eléctricos usados', total: 340 },
  ],
  compares: [
    {
      slug: compare.slug,
      label: '¿Chevrolet Onix o Hyundai HB20? Cuál conviene usado',
      total: null,
    },
  ],
}

async function open(page: Page, path: string, theme: 'light' | 'dark') {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route('https://http2.mlstatic.com/e2e-question-*', route =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900"><rect width="1200" height="900" fill="hsl(210 20% 55%)"/></svg>',
    })
  )
  const answers: Record<string, CarQuestionResponse> = {
    [search.slug]: search,
    [compare.slug]: compare,
  }
  await page.route(
    url => url.pathname.startsWith('/api/cars/questions'),
    route => {
      const slug = new URL(route.request().url()).pathname.split('/questions/')[1]
      return route.fulfill({ json: slug ? answers[slug] : index })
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
      ...document.querySelectorAll('main table, main h1, main h2, main .cu-listing-card'),
    ]
      .filter(node => node.getBoundingClientRect().right > width + 1)
      .map(node => node.className || node.tagName)
    return { page: document.documentElement.scrollWidth - width, wide }
  })
  expect(overflow.wide).toEqual([])
  expect(overflow.page).toBeLessThanOrEqual(1)
}

const PAGES = [
  { name: 'portada', path: HUB, heading: '¿Qué auto usado compro?' },
  { name: 'busqueda', path: `${HUB}/${search.slug}`, heading: 'Autos automáticos usados' },
  {
    name: 'comparacion',
    path: `${HUB}/${compare.slug}`,
    heading: '¿Chevrolet Onix o Hyundai HB20?',
  },
] as const

for (const target of PAGES)
  for (const theme of ['light', 'dark'] as const)
    test(`${target.name} (${theme}): the answer, without side scroll`, async ({ page }) => {
      await page.setViewportSize({ width: WIDTHS[0]!, height: 800 })
      await open(page, target.path, theme)
      await expect(page.getByRole('heading', { level: 1 })).toContainText(target.heading)
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 })
        await page.waitForTimeout(300)
        await expectNoSideScroll(page)
        if (SHOTS)
          await page.screenshot({
            path: `test-results/preguntas/${target.name}-${width}-${theme}.png`,
            fullPage: true,
            animations: 'disabled',
          })
      }
    })

test('the answer opens the directory with the same requirements', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, `${HUB}/${search.slug}`, 'light')
  const all = page.getByRole('link', { name: 'Ver todos en el directorio' })
  await expect(all).toHaveAttribute('href', /priceMax=10000/)
  await expect(all).toHaveAttribute('href', /yearMin=2020/)
  await expect(page.getByRole('link', { name: /Si aceptás desde 2017/ })).toHaveAttribute(
    'href',
    /yearMin=2017/
  )
})
