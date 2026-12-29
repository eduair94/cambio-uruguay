import { expect, test, type Page } from '@playwright/test'
import {
  phoneHubGroups,
  phoneModelProjection,
  type PhoneBandDoc,
  type PhoneModelDoc,
  type PhoneOfferDoc,
} from '../../utils/phones'

// What a phone costs new and used, and how far apart the two are: on its card, in the filters and on
// its own page. Over an invented catalogue shaped by the functions the routes use (the CI has no
// database). With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) it is captured.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const TODAY = new Date().toISOString().slice(0, 10)

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const band = (min: number, median: number, n: number): PhoneBandDoc => ({
  min,
  p25: Math.round((min + median) / 2),
  median,
  p75: Math.round(median * 1.1),
  n,
  sellers: n,
})
const offer = (
  condition: 'new' | 'used',
  name: string,
  priceUyu: number,
  index: number
): PhoneOfferDoc => ({
  seller: condition === 'new' ? `Tienda ${index + 1}` : 'Mercado Libre',
  sellerKey: condition === 'new' ? `tienda-${index}` : 'ml:unknown',
  source: condition === 'new' ? 'store' : 'mercadolibre',
  officialStore: false,
  title: `${name} - Azul, batería ${90 - index} %`,
  url: `https://example.com/${condition}/${index}`,
  price: priceUyu,
  currency: 'UYU',
  priceUyu,
  listPrice: null,
  condition,
  esimOnly: false,
  observedAt: `${TODAY}T12:00:00.000Z`,
})

function phone(
  [brand, brandLabel]: [string, string],
  familyLabel: string,
  storageGb: number,
  fresh: PhoneBandDoc | null,
  used: PhoneBandDoc | null
): PhoneModelDoc {
  const family = familyLabel.toLowerCase().replaceAll(' ', '-')
  const id = `${brand}-${family}-${storageGb}gb`
  const name = `${brandLabel} ${familyLabel} ${storageGb} GB`
  const day = (back: number) =>
    new Date(Date.parse(TODAY) - back * 86_400_000).toISOString().slice(0, 10)
  return {
    key: id,
    slug: id,
    brand,
    brandLabel,
    family,
    familyLabel,
    storageGb,
    name,
    image: null,
    bands: { ...(fresh ? { new: fresh } : {}), ...(used ? { used } : {}) },
    offers: [
      ...(fresh ? [0, 1, 2].map(i => offer('new', name, fresh.min + i * 900, i)) : []),
      ...(used ? [0, 1, 2, 3].map(i => offer('used', name, used.min + i * 700, i)) : []),
    ],
    newSellers: fresh?.n ?? 0,
    esimOnlySeen: false,
    suspectDropped: 0,
    ambiguousDropped: 0,
    ambiguousConditions: [],
    observedAt: `${TODAY}T12:00:00.000Z`,
    history: [3, 2, 1, 0].map(back => ({
      date: day(back),
      newMin: fresh ? fresh.min + back * 100 : null,
      newMedian: fresh ? fresh.median + back * 100 : null,
      sellers: fresh?.n ?? 0,
      ...(used ? { usedMedian: used.median + back * 150 } : {}),
    })),
    firstSeen: day(30),
    lastSeen: TODAY,
  }
}

const APPLE: [string, string] = ['apple', 'Apple']
const SAMSUNG: [string, string] = ['samsung', 'Samsung']
const MODELS = [
  phone(APPLE, 'iPhone 12', 128, null, band(8000, 12950, 32)),
  phone(APPLE, 'iPhone 15', 128, band(33990, 36500, 4), band(15500, 24560, 52)),
  phone(APPLE, 'iPhone 16 Pro Max', 256, band(58900, 62000, 5), band(30000, 40000, 42)),
  phone(APPLE, 'iPhone 17', 256, band(53990, 56000, 6), null),
  phone(SAMSUNG, 'Galaxy A17', 128, band(7990, 8900, 1), band(6500, 7850, 5)),
  phone(SAMSUNG, 'Galaxy S24', 256, band(24900, 27000, 3), band(16000, 26500, 7)),
]

async function open(page: Page, path: string, theme: 'light' | 'dark') {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route(
    url => /^\/api\/phones(?:\/|$)/.test(url.pathname),
    async route => {
      const slug = new URL(route.request().url()).pathname.split('/')[3]
      const answer = { generatedAt: `${TODAY}T12:00:00.000Z`, usdUyu: 40 }
      if (!slug)
        return route.fulfill({ json: { ...answer, brands: phoneHubGroups(MODELS, TODAY) } })
      const model = MODELS.find(row => row.slug === slug)
      if (!model) return route.fulfill({ status: 404, json: {} })
      return route.fulfill({
        json: {
          ...answer,
          model: phoneModelProjection(model),
          stale: false,
          publishable: !!model.bands.new,
          siblings: [],
        },
      })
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
}

const fits = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

for (const [width, theme] of [
  [360, 'light'],
  [360, 'dark'],
  [1440, 'light'],
] as const) {
  test(`the card says both prices and the difference, ${width} px ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 })
    await open(page, '/celulares-uruguay', theme)
    const card = (name: string) => page.locator('.phone-card', { hasText: name })
    await expect(card('iPhone 15')).toContainText(/Nuevo desde\s*\$\s33\.990\s*4 vendedores/, {
      timeout: 45_000,
    })
    await expect(card('iPhone 15')).toContainText(/Usado, unos\s*\$\s24\.560\s*52 avisos/)
    await expect(card('iPhone 15')).toContainText(/Usado: 28\s% menos/)
    await expect(card('iPhone 12')).not.toContainText('Nuevo')
    await expect(card('iPhone 17')).not.toContainText('Usado')
    await expect(card('Galaxy A17')).toContainText('casi lo mismo')
    expect(await fits(page)).toBeLessThanOrEqual(1)
    if (SHOTS) await page.screenshot({ path: test.info().outputPath('lista.png'), fullPage: true })
  })

  test(`its page gives the used price next to the new one, ${width} px ${theme}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 860 })
    await open(page, '/celulares-uruguay/apple-iphone-15-128gb', theme)
    await expect(page.getByTestId('precio-usado')).toContainText(
      /\$\s24\.560 \(52 avisos\), 28\s% menos que el nuevo más barato \(\$\s9\.430 de diferencia\)/,
      { timeout: 45_000 }
    )
    await expect(page.getByText('La mitad pide entre')).toBeVisible()
    expect(await fits(page)).toBeLessThanOrEqual(1)
    if (SHOTS) await page.screenshot({ path: test.info().outputPath('ficha.png'), fullPage: true })
  })
}

test('the condition filter and the order by saving', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, '/celulares-uruguay?orden=ahorro', 'light')
  const names = page.locator('.phone-card__name')
  await expect(names.first()).toHaveText('Apple iPhone 16 Pro Max 256 GB', { timeout: 45_000 })
  await page.getByTestId('filtro-estado').locator('.v-field').click()
  await page.getByRole('option', { name: /^Usado/ }).click()
  await expect(page).toHaveURL(/estado=usado/)
  await expect(names).toHaveCount(5)
  // En la lista: la tabla de «traerlo de afuera», más abajo, lo nombra con cualquier filtro.
  await expect(names.filter({ hasText: 'Apple iPhone 17 256 GB' })).toHaveCount(0)
})
