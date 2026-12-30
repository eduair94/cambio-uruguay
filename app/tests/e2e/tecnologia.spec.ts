import { expect, test, type Page } from '@playwright/test'
import {
  tecnologiaListInMemory,
  tecnologiaNormalizeQuery,
  type TecnologiaCategory,
  type TecnologiaMetaDoc,
  type TecnologiaPublicListing,
  type TecnologiaSpecs,
} from '../../utils/tecnologia'

// The technology directories and their search pages, over invented adverts filtered by the same
// function as the route (the CI has no database). With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the
// e2e workflow) every state is captured.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const TODAY = new Date().toISOString().slice(0, 10)

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

type Kind = [
  category: TecnologiaCategory,
  variant: string,
  variantLabel: string,
  brand: string,
  modelLabel: string,
  title: string,
  fresh: number,
  used: number,
  specs: TecnologiaSpecs | null,
]
const KINDS: Kind[] = [
  [
    'consola',
    'ps5',
    'PlayStation 5',
    'Sony',
    'PlayStation 5 Slim',
    'Consola PS5 Slim 1 TB con lector',
    38_900,
    26_000,
    { almacenamientoGb: 1024 },
  ],
  [
    'consola',
    'switch',
    'Nintendo Switch',
    'Nintendo',
    'Nintendo Switch OLED',
    'Nintendo Switch OLED 64 GB',
    17_900,
    12_500,
    { almacenamientoGb: 64 },
  ],
  [
    'monitor',
    'gamer',
    'Gamer',
    'Samsung',
    'Samsung LC27G55',
    'Monitor Samsung Odyssey G5 27" QHD 165 Hz curvo',
    14_900,
    8_900,
    { pulgadas: 27, resolucion: 'qhd', hz: 165, modosPantalla: { qhd: 165 }, curvo: true },
  ],
  [
    'monitor',
    'oficina',
    'Para trabajar',
    'LG',
    'LG 24MR400',
    'Monitor LG 24" Full HD IPS 100 Hz',
    5_900,
    3_200,
    { pulgadas: 24, resolucion: 'fhd', hz: 100, modosPantalla: { fhd: 100 }, panel: 'ips' },
  ],
  [
    'smartwatch',
    'apple-watch',
    'Apple Watch',
    'Apple',
    'Apple Watch Series 10',
    'Apple Watch Series 10 46 mm GPS',
    24_900,
    14_900,
    null,
  ],
  [
    'cuatriciclo',
    'cuatriciclo',
    'Cuatriciclos',
    'Honda',
    'Honda TRX 420',
    'Cuatriciclo Honda TRX 420 4x4',
    480_000,
    310_000,
    { cc: 420 },
  ],
  [
    'cuatriciclo',
    'infantil',
    'Infantiles',
    'Yumbo',
    'Yumbo 50',
    'Mini cuatriciclo Yumbo 50 cc a nafta',
    32_000,
    19_000,
    { cc: 50 },
  ],
]
const slug = (text: string) => text.toLowerCase().replaceAll(' ', '-')

const ROWS: TecnologiaPublicListing[] = KINDS.flatMap(
  ([category, variant, variantLabel, brand, modelLabel, title, fresh, used, specs], kind) =>
    Array.from({ length: 14 }, (_, i): TecnologiaPublicListing => {
      const isNew = i % 2 === 0
      const price = (isNew ? fresh : used) + i * 150
      return {
        listingId: `MLU${kind}${String(i).padStart(3, '0')}`,
        category,
        variant,
        variantLabel,
        condition: isNew ? 'new' : 'used',
        source: isNew ? 'store' : 'mercadolibre',
        sellerKey: isNew ? 'zonatecno' : 'ml:unknown',
        sellerName: isNew ? 'Zonatecno' : 'Mercado Libre',
        officialStore: false,
        brand,
        brandKey: slug(brand),
        model: slug(modelLabel),
        modelLabel,
        title,
        url: `https://example.com/${kind}/${i}`,
        image: null,
        price,
        currency: 'UYU',
        priceUyu: price,
        listPrice: null,
        discountPct: null,
        department: isNew ? null : 'Montevideo',
        location: null,
        freeShipping: isNew,
        firstSeen: TODAY,
        lastSeen: TODAY,
        specs,
        unavailable: null,
        suspect: false,
      } as TecnologiaPublicListing
    })
)
const META: TecnologiaMetaDoc = {
  key: 'preview',
  generatedAt: `${TODAY}T05:30:00.000Z`,
  usdUyu: 40,
  listings: ROWS.length,
  counts: {},
  runs: [{ key: 'mercadolibre', label: 'Mercado Libre', ok: true, listings: 35 }],
  summary: KINDS.map(([category, variant, label, , , , newMedianUyu, usedMedianUyu]) => ({
    category,
    variant,
    label,
    newMedianUyu,
    newN: 7,
    usedMedianUyu,
    usedN: 7,
  })),
  freshDays: 3,
}

async function open(page: Page, path: string, theme: 'light' | 'dark', rows = ROWS) {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route(
    url => url.pathname === '/api/tecnologia',
    route => {
      const asked = Object.fromEntries(new URL(route.request().url()).searchParams)
      const query = tecnologiaNormalizeQuery(asked, asked.categoria as TecnologiaCategory)
      return route.fulfill({ json: tecnologiaListInMemory(rows, META, query, TODAY) })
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
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: true })
}

for (const [width, theme] of [
  [360, 'light'],
  [360, 'dark'],
  [1440, 'light'],
] as const) {
  test(`new and used prices, and the list, ${width} px ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 })
    await open(page, '/consolas-uruguay', theme)
    const heading = page.locator('#tec-resultados')
    await expect(heading).toContainText('28 avisos', { timeout: 45_000 })
    await expect(page.getByText(/Usada:\s*\$\s26\.000/)).toBeVisible()
    // Cheapest first: the used Switch.
    await expect(page.locator('.cu-listing-card').first()).toContainText(
      'Nintendo Switch OLED · Usada'
    )
    expect(await fits(page)).toBeLessThanOrEqual(1)
    await shot(page, 'consolas')
  })

  test(`a search page is the directory with its filter set, ${width} px ${theme}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 860 })
    await open(page, '/monitores-uruguay/gamer', theme)
    await expect(page.locator('#tec-resultados')).toContainText('14 avisos', { timeout: 45_000 })
    await expect(page.locator('h1')).toHaveText('Monitores gamer')
    await expect(page.locator('.cu-listing-card').first()).toContainText('165 Hz')
    expect(await fits(page)).toBeLessThanOrEqual(1)
    await shot(page, 'monitores-gamer')
  })
}

test('the filters take several values and the model search finds a model', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, '/monitores-uruguay?marca=samsung,lg&estado=usado', 'light')
  const heading = page.locator('#tec-resultados')
  await expect(heading).toContainText('14 avisos', { timeout: 45_000 })
  const search = page.getByLabel('Modelo o palabra').first()
  await search.fill('odyssey')
  await search.press('Enter')
  await expect(page).toHaveURL(/q=odyssey/)
  await expect(heading).toContainText('7 avisos')
})

for (const width of [360, 1440]) {
  test(`quads filter by engine and keep their own notes, ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 })
    await open(page, '/cuatriciclos-uruguay?cilindrada=600', 'light')
    await expect(page.locator('#tec-resultados')).toContainText('14 avisos', { timeout: 45_000 })
    await expect(page.locator('.cu-listing-card').first()).toContainText('420 cc')
    expect(await fits(page)).toBeLessThanOrEqual(1)
    await shot(page, 'cuatriciclos')
  })
}

test('a filter added to a search page stays in its address', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, '/smartwatches-uruguay/apple-watch?estado=usado', 'light')
  await expect(page.locator('#tec-resultados')).toContainText('7 avisos', { timeout: 45_000 })
  await expect(page).toHaveURL(/\/smartwatches-uruguay\/apple-watch\?estado=usado/)
})

for (const width of [360, 1440]) {
  test(`4K and 240 Hz must be the same monitor mode, ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 })
    const base = ROWS.find(row => row.category === 'monitor')!
    const displayRows: TecnologiaPublicListing[] = [
      {
        ...base,
        listingId: 'mode-msi',
        title: 'MSI MAG 275UPD E14 UHD 144 Hz FHD 288 Hz',
        specs: { resolucion: '4k', hz: 288, modosPantalla: { '4k': 144, fhd: 288 } },
      },
      {
        ...base,
        listingId: 'mode-gigabyte',
        title: 'Gigabyte M27UP 4K 160 Hz FHD 320 Hz',
        specs: { resolucion: '4k', hz: 320, modosPantalla: { '4k': 160, fhd: 320 } },
      },
      {
        ...base,
        listingId: 'mode-samsung',
        title: 'Samsung Odyssey G8 G80SH 4K 240 Hz',
        specs: { resolucion: '4k', hz: 240, modosPantalla: { '4k': 240 } },
      },
    ]
    await open(page, '/monitores-uruguay?resolucion=4k&hzMin=240', 'light', displayRows)
    await expect(page.locator('#tec-resultados')).toContainText('1 aviso', { timeout: 45_000 })
    const cards = page.locator('.cu-listing-card')
    await expect(cards).toHaveCount(1)
    await expect(cards.first()).toContainText('Samsung Odyssey G8 G80SH')
    await expect(cards.first()).toContainText('4K / 240 Hz')
    await expect(page.getByText('MSI MAG 275UPD E14 UHD 144 Hz FHD 288 Hz')).toHaveCount(0)
    expect(await fits(page)).toBeLessThanOrEqual(1)
  })
}
