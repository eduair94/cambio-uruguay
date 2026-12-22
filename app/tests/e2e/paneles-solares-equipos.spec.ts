import { expect, test, type Page } from '@playwright/test'
import {
  type SolarEquipment,
  type SolarEquipmentKind,
  type SolarMetaDoc,
  solarEquipmentList,
  solarEquipmentNormalize,
} from '../../utils/solarEquipment'

// The solar equipment directory (/paneles-solares-uruguay/equipos). CI has no database, so the page
// is reached by client navigation from the installers directory and its API is answered here with the
// SAME function the server uses (`solarEquipmentList`) over invented adverts. With
// `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) every width is captured.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'

test.setTimeout(120_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const TITLES: Record<SolarEquipmentKind, string> = {
  panel: 'Panel Solar Monocristalino Bifacial 550w Half Cell 144 Celdas Alta Eficiencia',
  inversor: 'Inversor Híbrido 5kw 48v Con Wifi Para Sistema Fotovoltaico',
  bateria: 'Batería De Litio LiFePO4 48v 100ah 5.12kwh Rack',
  kit: 'Kit Solar Fotovoltaico On Grid 5 Kw Con 10 Paneles E Inversor',
  instalado: 'Sistema Solar Fotovoltaico Instalado Llave En Mano 5 Kwp',
}
const LABELS: Record<SolarEquipmentKind, string> = {
  panel: 'Panel de más de 500 W',
  inversor: 'Inversor híbrido o para batería',
  bateria: 'Batería de litio de 48 V',
  kit: 'Kit conectado a la red',
  instalado: 'Sistema con instalación',
}
const BASE_USD: Record<SolarEquipmentKind, number> = {
  panel: 150,
  inversor: 800,
  bateria: 1100,
  kit: 3200,
  instalado: 6900,
}
const KINDS = Object.keys(TITLES) as SolarEquipmentKind[]
const ROWS: SolarEquipment[] = Array.from({ length: 40 }, (_, at) => {
  const kind = KINDS[at % KINDS.length]!
  const priceUsd = BASE_USD[kind] + at * 7
  const inPesos = at % 4 === 0
  const store = at % 3 === 0
  return {
    listingId: `demo:${at}`,
    kind,
    variantLabel: '',
    condition: at % 9 === 0 ? 'used' : 'new',
    source: store ? 'store' : 'mercadolibre',
    sellerKey: store ? 'nexolar' : `ml:${at}`,
    sellerName: store ? 'Nexolar' : 'Vendedor',
    brand: at % 2 ? 'Growatt' : '',
    brandKey: at % 2 ? 'growatt' : '',
    title: TITLES[kind],
    url: `https://example.com/${at}`,
    image: null,
    price: inPesos ? priceUsd * 40 : priceUsd,
    currency: inPesos ? 'UYU' : 'USD',
    priceUsd,
    listPrice: null,
    discountPct: null,
    unitUsd: { panel: 0.31, inversor: 180, bateria: 240, kit: null, instalado: null }[kind],
    department: at % 5 === 0 ? 'Montevideo' : null,
    freeShipping: at % 6 === 0,
    firstSeen: '2026-12-21',
    system: kind === 'inversor' ? 'hibrido' : kind === 'kit' ? 'ongrid' : null,
    watts: kind === 'panel' ? 550 : null,
    kw: kind === 'panel' || kind === 'bateria' ? null : 5,
    kwh: kind === 'bateria' ? 5.1 : null,
    volts: kind === 'bateria' ? 48 : null,
    chemistry: kind === 'bateria' ? 'litio' : null,
    kwhMonth: null,
  }
})
const META: SolarMetaDoc = {
  key: 'demo',
  generatedAt: '2026-12-21T23:40:00.000Z',
  usdUyu: 40,
  listings: ROWS.length,
  runs: [
    { key: 'mercadolibre', ok: true, listings: 27 },
    { key: 'nexolar', ok: true, listings: 13 },
  ],
  summary: KINDS.map(kind => ({
    kind,
    variant: 'demo',
    label: LABELS[kind],
    medianUsd: BASE_USD[kind],
    p25Usd: BASE_USD[kind] - 20,
    p75Usd: BASE_USD[kind] + 300,
    n: 8,
    unitUsd: kind === 'panel' ? 0.31 : kind === 'inversor' ? 180 : null,
  })),
  freshDays: 3,
}

async function open(page: Page, theme: 'light' | 'dark' = 'light') {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route('**/api/solar/equipos*', route => {
    const query = Object.fromEntries(new URL(route.request().url()).searchParams)
    return route.fulfill({ json: solarEquipmentList(ROWS, META, solarEquipmentNormalize(query)) })
  })
  await page.goto('/paneles-solares-uruguay', { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await expect(async () => {
    await page.getByRole('link', { name: 'Equipos en venta' }).click()
    await expect(page).toHaveURL(/\/equipos$/, { timeout: 5_000 })
  }).toPass({ timeout: 60_000 })
  await expect(page.locator('h1')).toContainText('Precios de paneles solares')
  await expect(page.getByTestId('solar-eq-count')).toContainText('40 avisos')
}

async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const wide = [...document.querySelectorAll('.cu-listing-card, .sol-eq table, h1, h2')]
      .filter(node => node.getBoundingClientRect().right > width + 1)
      .map(node => node.className || node.tagName)
    const sliding = [...document.querySelectorAll('.sol-eq .v-table__wrapper')].filter(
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
    path: `test-results/paneles-solares-equipos/${name}.png`,
    animations: 'disabled',
    fullPage,
  })
}

for (const theme of ['light', 'dark'] as const) {
  for (const width of [360, 740, 1024, 1440]) {
    test(`fits at ${width} px (${theme})`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 960 ? 800 : 900 })
      await open(page, theme)
      await expect(page.getByTestId('solar-eq-card').first()).toBeVisible()
      await expectNoSideScroll(page)
      await shot(page, `arriba-${width}-${theme}`)
      await shot(page, `completa-${width}-${theme}`, true)
    })
  }
}

test('the desktop column filters by itself and the chip takes it back', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page)
  await page.getByTestId('solar-eq-tipo').locator('.v-field').click()
  await page.getByRole('option', { name: /^Baterías/ }).click()
  await page.getByRole('option', { name: /^Inversores/ }).click()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/tipo=inversor(,|%2C)bateria/)
  await expect(page.getByTestId('solar-eq-count')).toContainText('16 avisos')
  await shot(page, 'filtros-1440-light')
})

test('on a phone the filters are a drawer that says how many adverts are left', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page)
  await page.getByTestId('car-filters-trigger').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByTestId('solar-eq-q').getByRole('textbox').fill('nadaquever')
  await shot(page, 'filtros-360-light')
  await dialog.getByTestId('car-filters-apply').click()
  await expect(page.getByText('Ningún aviso con estos filtros')).toBeVisible()
  await expectNoSideScroll(page)
})
