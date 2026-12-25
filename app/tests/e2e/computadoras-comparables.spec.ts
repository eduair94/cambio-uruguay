import { expect, test, type Page } from '@playwright/test'
import { computerListInMemory, computerNormalizeQuery } from '../../utils/computadoras'
import type { ComputerPublicListing, ComputerPublicMeta } from '../../utils/computadorasPublic'
import type { ComparableAdvert, ComparablesResponse } from '../../utils/listingComparables'

// «Pide 52 % menos que la mediana de AMD Ryzen 5 5600X usada (6 avisos)» and, one tap below, those
// six adverts (components/directory/ComparablesDialog.vue): from the quick view on a phone and on a
// desktop. The same advert is on Marketplace, so the view also says how long ago it was published.
// With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) each state is captured.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const TODAY = new Date().toISOString().slice(0, 10)
const PATH = '/computadoras-usadas-uruguay'
const SLUG = 'fb-900000001'
const TITLE = 'Procesador AMD Ryzen 5 5600x'
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const ROW = {
  slug: SLUG,
  source: 'facebook',
  url: 'https://www.facebook.com/marketplace/item/900000001/',
  title: TITLE,
  image: null,
  kind: 'cpu',
  kindGroup: 'part',
  price: 3800,
  currency: 'UYU',
  priceUsd: 95,
  priceUyu: 3800,
  currencyInferred: false,
  department: 'Montevideo',
  city: 'Montevideo',
  condition: 'good',
  sellerType: null,
  brand: null,
  cpu: null,
  cpuBrand: null,
  cpuFamily: null,
  gpu: null,
  gpuSlug: null,
  gpuModel: null,
  gpuDedicated: null,
  ramGb: null,
  ramType: null,
  storage: [],
  storageGb: null,
  hasSsd: null,
  screenInches: null,
  psuWatts: null,
  chipset: null,
  includes: { monitor: false, monitorInches: null, peripherals: false },
  faults: [],
  detailRead: true,
  specCount: 1,
  valuation: {
    parts: [
      {
        role: 'cpu',
        slug: 'cpu:ryzen-5-5600x',
        usedSlug: 'cpu:ryzen-5-5600x',
        label: 'AMD Ryzen 5 5600X',
        usedUsd: 197,
        usedN: 6,
        newUsd: 260,
        newN: 5,
        estimated: false,
      },
    ],
    newTotalUsd: 260,
    usedTotalUsd: 197,
    newPartialUsd: 260,
    usedPartialUsd: 197,
    missingNew: [],
    missingUsed: [],
    ratio: 0.48,
    reference: 'used',
    verdict: 'muy-por-debajo',
    newEquivalent: null,
  },
  comparables: null,
  opportunity: {
    tier: 'solida',
    reference: 'part',
    referenceUsd: 197,
    referenceLabel: 'AMD Ryzen 5 5600X usada',
    n: 6,
    savingsUsd: 102,
    savingsPct: 0.52,
  },
  performance: null,
  firstSeen: TODAY,
  lastSeen: TODAY,
  publishedAt: TODAY,
} as unknown as ComputerPublicListing

const META = {
  generatedAt: new Date().toISOString(),
  freshDays: 4,
  usdUyu: 40,
  counts: { total: 1, computers: 0, parts: 1, facebook: 1, mercadolibre: 0 },
  sources: [],
  partsPriced: 1,
  presets: [],
} as unknown as ComputerPublicMeta

const compared = (id: number, over: Partial<ComparableAdvert>): ComparableAdvert => ({
  id: `fb-90000001${id}`,
  title: `Ryzen 5 5600X impecable, con cooler original y caja (${id})`,
  image: null,
  price: 7000 + id * 400,
  currency: 'UYU',
  priceUsd: 175 + id * 10,
  facts: 'Montevideo',
  sourceName: 'Facebook Marketplace',
  to: `${PATH}/aviso/fb-90000001${id}`,
  href: `https://www.facebook.com/marketplace/item/90000001${id}/`,
  publishedAt: daysAgo(id * 9),
  lastSeen: TODAY,
  own: false,
  ...over,
})
const ANSWER: ComparablesResponse = {
  priceUsd: 95,
  groups: [
    {
      id: 'cpu:ryzen-5-5600x',
      label: 'AMD Ryzen 5 5600X usada',
      medianUsd: 197,
      n: 6,
      all: {
        path: '/componentes-pc-uruguay',
        query: { modelo: 'cpu:ryzen-5-5600x', estado: 'usado', orden: 'precio_asc' },
        total: 8,
      },
      items: [
        compared(1, {}),
        compared(2, {}),
        // Out of the directory since: it links to the original and says when it was last seen.
        compared(3, { to: null, lastSeen: daysAgo(12).slice(0, 10) }),
        compared(4, { price: 210, currency: 'USD', priceUsd: 210, sourceName: 'Mercado Libre' }),
        compared(5, { publishedAt: null }),
        compared(6, {}),
      ],
    },
  ],
}

async function openAdvert(page: Page, theme: 'light' | 'dark') {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route(
    url => url.pathname === '/api/computadoras',
    route =>
      route.fulfill({
        json: computerListInMemory([ROW], META, computerNormalizeQuery({ tipo: 'cpu' }), TODAY),
      })
  )
  await page.route('**/api/facebook/aviso/**', route =>
    route.fulfill({
      json: {
        status: 'pending',
        state: null,
        photos: [],
        description: null,
        condition: null,
        brand: null,
        publishedAt: daysAgo(80),
        readAt: null,
      },
    })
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
    path =>
      (
        document.querySelector('#__nuxt') as unknown as {
          __vue_app__: { config: { globalProperties: { $router: { push(to: string): unknown } } } }
        }
      ).__vue_app__.config.globalProperties.$router.push(path),
    `${PATH}?tipo=cpu`
  )
  await page.locator('.pc-card__title').getByRole('link', { name: TITLE }).click()
  await expect(page.getByTestId('quick-view-price')).toBeVisible({ timeout: 30_000 })
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return
  await page.waitForTimeout(400)
  await page.screenshot({ path: test.info().outputPath(`${name}.png`) })
}

for (const [width, theme] of [
  [360, 'light'],
  [360, 'dark'],
  [1280, 'light'],
] as const) {
  test(`the adverts behind the median, one tap from the quick view (${width}px, ${theme})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 })
    let asked = 0
    await page.route('**/api/computadoras/comparables**', route => {
      asked++
      expect(new URL(route.request().url()).searchParams.get('aviso')).toBe(SLUG)
      return route.fulfill({ json: ANSWER })
    })
    await openAdvert(page, theme)
    const view = page.getByTestId('quick-view-price')
    const facts = page.locator('.quick-view .facts-grid')
    await expect(facts).toContainText('Publicado')
    await expect(facts).toContainText('hace 11 semanas')

    const button = page.getByTestId('comparables-open')
    await expect(button).toHaveText('Ver los 6 avisos')
    await button.scrollIntoViewIfNeeded()
    await shot(page, `line-${width}-${theme}`)
    expect(asked).toBe(0)
    await button.click()

    const popup = page.getByTestId('comparables-dialog')
    const items = popup.getByRole('listitem')
    await expect(items).toHaveCount(6)
    // The two figures are drawn, not squashed to a line by the popup's height.
    await expect(popup.locator('.facts-grid')).toContainText('US$ 197')
    expect((await popup.locator('.facts-grid').boundingBox())!.height).toBeGreaterThan(40)
    const all = popup.getByTestId('comparables-all')
    await expect(all).toHaveText('Ver todos en el directorio (8)')
    await expect(all).toHaveAttribute('target', '_blank')
    const { pathname, searchParams } = new URL((await all.getAttribute('href'))!, page.url())
    expect([pathname, searchParams.get('modelo'), searchParams.get('estado')]).toEqual([
      '/componentes-pc-uruguay',
      'cpu:ryzen-5-5600x',
      'usado',
    ])
    await expect(items.nth(0).getByRole('link')).toHaveAttribute(
      'href',
      `${PATH}/aviso/fb-900000011`
    )
    await expect(items.nth(2).getByRole('link')).toHaveAttribute('href', /facebook\.com/)
    await expect(items.nth(2)).toContainText('Lo vimos por última vez')
    const box = await popup
      .locator('.v-card')
      .evaluate(node => ({ scroll: node.scrollWidth, client: node.clientWidth }))
    expect(box.scroll).toBeLessThanOrEqual(box.client + 1)
    await shot(page, `popup-${width}-${theme}`)
    await items.nth(5).scrollIntoViewIfNeeded()
    await shot(page, `popup-end-${width}-${theme}`)

    // A tap inside, Back and Escape act on this popup alone: the quick view stays.
    await popup.getByText('Mediana', { exact: true }).click()
    await page.waitForTimeout(700)
    await expect(items).toHaveCount(6)
    await page.goBack()
    await expect(popup.locator('.v-card')).toBeHidden()
    await expect(view).toBeVisible()
    await expect(button).toBeFocused()
    await button.click()
    await expect(items).toHaveCount(6)
    await page.keyboard.press('Escape')
    await expect(popup.locator('.v-card')).toBeHidden()
    await page.waitForTimeout(700)
    await expect(view).toBeVisible()
    expect(asked).toBe(1)
  })
}
