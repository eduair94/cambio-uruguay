import { expect, test, type Page } from '@playwright/test'
import type { ComputerAvisoResponse } from '../../utils/computadoras'
import { pcGameVerdict } from '../../utils/pcGames'
import { PC_GAMES } from './support/pcGames'

// La ficha de una computadora usada (pages/computadoras-usadas-uruguay/aviso/[slug].vue) y el
// renglón de arriba que comparte con autos, motos y viviendas (components/listing/Topbar.vue): el
// botón de compartir va en la esquina superior derecha, a la altura de las migas, en escritorio y en
// el teléfono. Con `TABLE_AUDIT_SHOTS=1` (la entrada `shots` del workflow) guarda las capturas.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const TODAY = new Date().toISOString().slice(0, 10)
const SLUG = 'fb-900000001'
const TITLE = 'PC Gamer i5-12400F | RTX 5050 8GB | 16GB DDR4 | SSD 500GB | Lista para jugar'

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const piece = (
  role: string,
  slug: string,
  label: string,
  newUsd: number,
  usedUsd: number,
  estimated = false
) => ({ role, slug, usedSlug: slug, label, estimated, newUsd, usedUsd, newN: 16, usedN: 4 })

const ANSWER = {
  computer: {
    slug: SLUG,
    source: 'facebook',
    url: 'https://www.facebook.com/marketplace/item/900000001/',
    title: TITLE,
    image: '/img/og-autos.png',
    kind: 'desktop',
    kindGroup: 'computer',
    price: 39800,
    currency: 'UYU',
    priceUsd: 935,
    priceUyu: 39800,
    currencyInferred: false,
    department: 'Montevideo',
    city: 'Montevideo',
    condition: 'good',
    sellerType: null,
    brand: null,
    cpu: {
      brand: 'intel',
      family: 'core-i5',
      model: '12400F',
      slug: 'cpu:i5-12400f',
      label: 'Intel Core i5-12400F',
      generation: 12,
      socket: 'LGA1700',
      ramType: null,
      mobile: false,
      year: 2021,
      basis: 'title',
    },
    cpuBrand: 'intel',
    cpuFamily: 'core-i5',
    gpu: {
      brand: 'nvidia',
      model: 'RTX 5050',
      slug: 'gpu:rtx-5050',
      label: 'NVIDIA RTX 5050 8 GB',
      vramGb: 8,
      integrated: false,
      year: 2025,
      basis: 'title',
    },
    gpuSlug: 'gpu:rtx-5050',
    gpuModel: 'rtx-5050',
    gpuDedicated: true,
    ramGb: 16,
    ramType: 'ddr4',
    storage: [{ type: 'ssd', gb: 500 }],
    storageGb: 500,
    hasSsd: true,
    screenInches: null,
    psuWatts: null,
    chipset: 'h610',
    includes: { monitor: false, monitorInches: null, peripherals: false },
    faults: ['falla'],
    detailRead: true,
    specCount: 5,
    valuation: {
      parts: [
        piece('cpu', 'cpu:i5-12400f', 'Intel Core i5-12400F', 228, 188),
        piece('gpu', 'gpu:rtx-5050', 'NVIDIA RTX 5050 8 GB', 615, 455),
        piece('ram', 'ram:ddr4:16', '16 GB DDR4', 210, 165),
        piece('storage', 'storage:ssd:512', 'SSD 480–512 GB', 115, 71),
        piece('motherboard', 'motherboard:h610', 'Mother H610 (LGA1700)', 104, 235),
        piece('psu', 'psu:550', 'Fuente 550 W (supuesta por la placa de video)', 53, 51, true),
        { ...piece('case', 'case:basico', 'Gabinete (supuesto)', 89, 89, true), usedFromNew: true },
      ],
      newTotalUsd: 1414,
      usedTotalUsd: 1254,
      newPartialUsd: 1414,
      usedPartialUsd: 1254,
      missingNew: [],
      missingUsed: [],
      ratio: 0.746,
      reference: 'used',
      verdict: 'por-debajo',
      sameNew: null,
    },
    comparables: null,
    line: null,
    lineLabel: null,
    model: null,
    modelYear: null,
    opportunity: {
      tier: 'solida',
      reference: 'used',
      referenceUsd: 1165,
      referenceLabel: 'sus piezas usadas, sin contar mother, fuente ni gabinete',
      n: 0,
      savingsUsd: 230,
      savingsPct: 0.197,
    },
    performance: { score: 53, cpu: 54, gpu: 47, ram: 60, storage: 85, approx: false },
    photoRead: null,
    firstSeen: TODAY,
    lastSeen: TODAY,
    publishedAt: TODAY,
  },
  parts: [],
  similar: [],
  facebook: null,
  generatedAt: new Date().toISOString(),
  usdUyu: 42.55,
} as unknown as ComputerAvisoResponse

async function openAdvert(page: Page, theme: 'light' | 'dark', locale = '') {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route('**/api/computadoras/aviso/**', route => route.fulfill({ json: ANSWER }))
  await page.route(
    url => url.pathname === '/api/computadoras/juegos',
    route =>
      route.fulfill({
        json: {
          status: 'ok',
          items: PC_GAMES.map(game => ({ ...game, verdict: pcGameVerdict(ANSWER.computer, game) })),
        },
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
        publishedAt: null,
        readAt: null,
      },
    })
  )
  // Una navegación del cliente hace valer las respuestas de arriba: la CI no tiene base para el SSR.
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
    `${locale}/computadoras-usadas-uruguay/aviso/${SLUG}`
  )
  await expect(page.getByRole('heading', { level: 1, name: TITLE })).toBeVisible({
    timeout: 60_000,
  })
}

for (const [width, theme] of [
  [360, 'light'],
  [360, 'dark'],
  [740, 'light'],
  [1280, 'light'],
  [1280, 'dark'],
  [1920, 'light'],
] as const) {
  test(`compartir arriba a la derecha y la ficha entera sin desborde (${width}px, ${theme})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await openAdvert(page, theme)

    const topbar = page.locator('.listing-topbar')
    const share = topbar.locator('.share-buttons').getByRole('button').first()
    const crumbs = topbar.locator('.v-breadcrumbs')
    const [bar, button, trail, title] = await Promise.all(
      [topbar, share, crumbs, page.getByRole('heading', { level: 1 })].map(
        async node => (await node.boundingBox())!
      )
    )
    if (!bar || !button || !trail || !title)
      throw new Error('falta una pieza del renglón de arriba')
    // En el borde derecho de la ficha, a la altura de las migas y por encima del título.
    expect(Math.abs(button.x + button.width - (bar.x + bar.width))).toBeLessThanOrEqual(1)
    expect(button.x).toBeGreaterThanOrEqual(trail.x + trail.width - 1)
    expect(button.y).toBeLessThan(trail.y + trail.height)
    expect(button.y + button.height).toBeLessThanOrEqual(title.y)
    expect(Math.min(button.width, button.height)).toBeGreaterThanOrEqual(44)

    // Todo lo que la ficha dice del aviso sigue estando.
    await expect(page.getByTestId('pc-price-block')).toContainText('39.800')
    await expect(page.getByTestId('pc-faults')).toBeVisible()
    await expect(page.getByTestId('pc-specs')).toContainText('H610')
    await expect(page.getByTestId('pc-price-position')).toContainText('Oportunidad')
    await expect(page.getByTestId('pc-valuation-section')).toContainText('Gabinete')
    await expect(page.getByTestId('pc-advert-facts')).toContainText('Montevideo')

    // «¿Cómo está el precio?» va justo debajo de los botones, en la misma columna que el precio que
    // explica: en una segunda fila quedaba colgado lejos de él (27/12/2026). Las especificaciones van
    // bajo las fotos.
    const specs = (await page.getByTestId('pc-specs').boundingBox())!
    const position = (await page.getByTestId('pc-price-position').boundingBox())!
    const summary = (await page.locator('.pc-page__summary').boundingBox())!
    const actions = (await page.locator('.pc-page__summary .cu-actions').boundingBox())!
    expect(Math.abs(position.x - summary.x)).toBeLessThanOrEqual(1)
    expect(position.y - (actions.y + actions.height)).toBeLessThan(120)
    if (width >= 960) expect(position.x).toBeGreaterThan(specs.x + specs.width)
    else expect(specs.y).toBeGreaterThan(position.y + position.height)

    // Cada total va bajo la columna que suma; en el teléfono, a todo el ancho de la tabla.
    const table = page.locator('.pc-parts__table')
    const right = async (selector: string) => {
      const box = (await table.locator(selector).boundingBox())!
      return box.x + box.width
    }
    const total = page.getByTestId('pc-parts-new-total')
    await expect(total).toContainText('1.414')
    if (width >= 600) {
      expect(
        Math.abs(
          (await right('tfoot tr:first-child td.num')) - (await right('thead th:nth-child(2)'))
        )
      ).toBeLessThanOrEqual(1)
      expect(
        Math.abs(
          (await right('tfoot tr:last-child td.num')) - (await right('thead th:nth-child(3)'))
        )
      ).toBeLessThanOrEqual(1)
    } else {
      const outer = (await table.boundingBox())!
      expect((await total.boundingBox())!.width).toBeGreaterThanOrEqual(outer.width - 3)
    }

    const root = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }))
    expect(root.scroll).toBeLessThanOrEqual(root.client)
    if (SHOTS) {
      await page.waitForTimeout(500)
      await page.screenshot({
        path: test.info().outputPath(`ficha-${width}-${theme}.png`),
        fullPage: true,
      })
    }
  })
}

for (const [width, theme, locale] of [
  [360, 'dark', ''],
  [360, 'light', '/ar'],
  [740, 'light', ''],
  [1280, 'light', ''],
] as const) {
  test(`«¿Corre tu juego?» (${width}px, ${theme}${locale})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await openAdvert(page, theme, locale)
    const section = page.getByTestId('pc-games')
    await section.scrollIntoViewIfNeeded()
    const rows = section.locator('.v-expansion-panel')
    await expect(rows).toHaveCount(PC_GAMES.length)
    const states = section.locator('[data-state]')
    expect(await states.evaluateAll(all => all.map(chip => chip.dataset.state))).toEqual([
      'rec',
      'min',
      'no',
    ])
    // El porqué y los requisitos, adentro del renglón que se abre.
    await rows.nth(1).getByRole('button').click()
    await expect(rows.nth(1).locator('table')).toContainText('RTX 4070')
    if (!locale) {
      await expect(rows.nth(1)).toContainText('No llega a lo recomendado por:')
      await expect(rows.nth(1)).toContainText('El juego no lo escribe de un modo comparable:')
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    )
    expect(overflow).toBeLessThanOrEqual(0)
    if (SHOTS) {
      await page.waitForTimeout(500)
      await section.screenshot({
        path: test.info().outputPath(`juegos-${width}-${theme}${locale.replace('/', '-')}.png`),
      })
    }
  })
}
