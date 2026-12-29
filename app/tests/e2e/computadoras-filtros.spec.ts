import { expect, test, type Page } from '@playwright/test'
import {
  computerListInMemory,
  computerNormalizeQuery,
  type ComputerQuery,
} from '../../utils/computadoras'
import type {
  ComputerPublicGpu,
  ComputerPublicListing,
  ComputerPublicMeta,
} from '../../utils/computadorasPublic'
import { pcGameNeeds } from '../../utils/pcGames'
import { expectSteadyToggle } from './support/controlBox'
import { PC_GAMES } from './support/pcGames'
import { pickOption } from './support/vuetifySelect'

// The filter panel of /computadoras-usadas-uruguay in a real browser, with real Vuetify controls:
// several options per filter, the video card filter (which has to find a notebook's card too) and
// the "best performance" sort. The CI has no database, so the list API is answered here with the
// page's own in-memory evaluator (`computerListInMemory`, the dev preview's): same filter, same
// facets and same sort as the route sends to Mongo, over six adverts written below.
// With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) each state is captured.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const TODAY = new Date().toISOString().slice(0, 10)
const PATH = '/computadoras-usadas-uruguay'

test.setTimeout(180_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const card = (model: string): ComputerPublicGpu => ({
  brand: 'nvidia',
  model,
  slug: null,
  label: `NVIDIA ${model}`,
  vramGb: 8,
  integrated: false,
  year: 2025,
  basis: 'title',
})

const performance = (score: number) => ({
  score,
  cpu: score,
  gpu: score,
  ram: 60,
  storage: 100,
  approx: false,
})

function advert(
  id: number,
  title: string,
  overrides: Partial<ComputerPublicListing>
): ComputerPublicListing {
  return {
    slug: `ml-90000000${id}`,
    source: 'mercadolibre',
    url: `https://articulo.mercadolibre.com.uy/MLU-90000000${id}`,
    title,
    image: null,
    kind: 'notebook',
    kindGroup: 'computer',
    price: 500,
    currency: 'USD',
    priceUsd: 500,
    priceUyu: 20000,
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
    detailRead: false,
    specCount: 0,
    valuation: null,
    comparables: null,
    performance: null,
    firstSeen: TODAY,
    lastSeen: TODAY,
    publishedAt: TODAY,
    ...overrides,
  }
}

const ROWS: ComputerPublicListing[] = [
  advert(1, 'Notebook Lenovo LOQ i5 RTX 5050 16GB', {
    brand: 'Lenovo',
    gpu: card('RTX 5050'),
    gpuModel: 'rtx-5050',
    gpuDedicated: true,
    ramGb: 16,
    price: 950,
    priceUsd: 950,
    performance: performance(52),
  }),
  advert(2, 'Notebook HP Victus Ryzen 5 RTX 4060', {
    brand: 'HP',
    gpu: card('RTX 4060'),
    gpuModel: 'rtx-4060',
    gpuDedicated: true,
    ramGb: 16,
    price: 900,
    priceUsd: 900,
    performance: performance(55),
  }),
  advert(3, 'Notebook Dell Inspiron i5 8250U', {
    brand: 'Dell',
    price: 250,
    priceUsd: 250,
    performance: performance(23),
  }),
  advert(4, 'PC Gamer Ryzen 7 RTX 5050', {
    kind: 'desktop',
    gpu: card('RTX 5050'),
    gpuModel: 'rtx-5050',
    gpuDedicated: true,
    ramGb: 16,
    price: 1100,
    priceUsd: 1100,
    performance: performance(60),
  }),
  advert(5, 'Notebook Lenovo IdeaPad Celeron', {
    brand: 'Lenovo',
    price: 120,
    priceUsd: 120,
    performance: performance(13),
  }),
  // Nothing identified: no index, so it closes the list when sorted by performance.
  // On Marketplace, and its seller wrote a phone (the contact test below).
  advert(6, 'Notebook HP 14 pulgadas', {
    brand: 'HP',
    price: 90,
    priceUsd: 90,
    source: 'facebook',
    url: 'https://www.facebook.com/marketplace/item/900000006/',
  }),
]

const META: ComputerPublicMeta = {
  generatedAt: new Date().toISOString(),
  freshDays: 4,
  usdUyu: 40,
  counts: {
    total: ROWS.length,
    computers: ROWS.length,
    parts: 0,
    facebook: 0,
    mercadolibre: ROWS.length,
    withValuation: 0,
    withNewTotal: 0,
    withUsedTotal: 0,
    detailRead: 0,
  },
  sources: [],
  partsPriced: 0,
  presets: [],
}

/** What the server resolves from the games of the filter (`pcNeedOfQuery`). */
const needsOf = ({ juego, juegoNivel }: ComputerQuery) =>
  PC_GAMES.filter(game => juego.split(',').includes(game.slug)).flatMap(
    game => pcGameNeeds(game, juegoNivel || 'min') ?? []
  )

async function openDirectory(page: Page) {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.route(
    url => url.pathname === '/api/computadoras',
    route => {
      const url = new URL(route.request().url())
      const query: Record<string, string[]> = {}
      for (const [name, value] of url.searchParams) (query[name] ??= []).push(value)
      const asked = computerNormalizeQuery(query)
      return route.fulfill({
        json: computerListInMemory(ROWS, META, asked, TODAY, needsOf(asked)),
      })
    }
  )
  await page.route(
    url => url.pathname === '/api/computadoras/juegos',
    route => route.fulfill({ json: { status: 'ok', items: PC_GAMES } })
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
    PATH
  )
  await expect(page).toHaveURL(new RegExp(`${PATH}$`))
  await expect(page.locator('#pc-resultados')).toContainText('6 avisos', { timeout: 30_000 })
}

/** Opens a VSelect by its arrow; the menu of a multiple select stays open between picks. */
async function openSelect(page: Page, testId: string) {
  const select = page.locator(`[data-testid="${testId}"]:visible`)
  await select.scrollIntoViewIfNeeded()
  await select.locator('.v-field__append-inner').click()
  await expect(page.locator('.v-overlay--active [role="listbox"]').last()).toBeVisible()
}

async function closeMenu(page: Page) {
  await page.keyboard.press('Escape')
  await expect(page.locator('.v-overlay--active [role="listbox"]')).toHaveCount(0)
}

const titles = (page: Page) => page.locator('.pc-card__title').allInnerTexts()

/** Nothing wider than the screen: the page never scrolls sideways (owner's rule for phones). */
async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  )
  expect(overflow).toBeLessThanOrEqual(1)
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return
  await page.waitForTimeout(400)
  await page.screenshot({ path: test.info().outputPath(`${name}.png`) })
}

test('several options per filter, the card of a notebook and the performance sort', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await openDirectory(page)
  const results = page.locator('#pc-resultados')
  // The desktop column applies by itself (composables/useLiveFilters.ts): no «Aplicar» to press.
  await expect(page.locator('[data-testid="car-filters-apply"]:visible')).toHaveCount(0)
  const chips = page.getByTestId('active-filters')

  // Two brands at once: either of them.
  await openSelect(page, 'filtro-marca-equipo')
  await pickOption(page, /HP \(2\)/)
  await pickOption(page, /Lenovo \(2\)/)
  await closeMenu(page)
  // The list shows each option with its count; the chip of what was picked, the name alone.
  await expect(page.locator('[data-testid="filtro-marca-equipo"]:visible .v-chip')).toHaveText([
    'HP',
    'Lenovo',
  ])
  await shot(page, 'desktop-two-brands-draft')
  await expect(page).toHaveURL(/marcaEquipo=HP(?:,|%2C)Lenovo/)
  await expect(results).toContainText('4 avisos')
  await expect(chips).toContainText('HP o Lenovo')

  // The video card, searched by typing. A notebook's card has no piece identity: before this
  // filter there was no way to list the notebooks with a given card.
  const gpu = page.locator('[data-testid="filtro-placa"]:visible')
  await gpu.locator('input:not([type="hidden"])').fill('5050')
  await pickOption(page, /RTX 5050 \(1\)/)
  await closeMenu(page)
  await expect(page).toHaveURL(/gpu=rtx-5050/)
  await expect(results).toContainText('1 aviso')
  await expect(chips).toContainText('RTX 5050')
  expect(await titles(page)).toEqual(['Notebook Lenovo LOQ i5 RTX 5050 16GB'])
  await shot(page, 'desktop-brands-and-card')

  // Without the brands, the same card on a notebook and on a desktop PC.
  await page.getByTestId('active-filters-clear').click()
  await expect(results).toContainText('6 avisos')
  await gpu.locator('input:not([type="hidden"])').fill('rtx')
  await pickOption(page, /RTX 5050 \(2\)/)
  await pickOption(page, /RTX 4060 \(1\)/)
  await closeMenu(page)
  await expect(page).toHaveURL(/gpu=rtx-4060(?:,|%2C)rtx-5050/)
  await expect(results).toContainText('3 avisos')
  await expect(chips).toContainText('RTX 4060 o RTX 5050')

  // Beside the ad rail (which this build does not load) the filter column is about 205px wide and
  // a chip has to wrap. Vuetify fixes an autocomplete's selection at 1.5rem, so the wrapped chip
  // used to spill out of it and sit on the field's label: narrow the field and measure.
  await page.addStyleTag({ content: '[data-testid="filtro-placa"] { max-width: 150px; }' })
  const boxes = await gpu.evaluate(field =>
    [...field.querySelectorAll('.v-autocomplete__selection')].map(selection => {
      const outer = selection.getBoundingClientRect()
      const chip = selection.querySelector('.v-chip')!.getBoundingClientRect()
      return {
        height: Math.round(chip.height),
        above: Math.round(outer.top - chip.top),
        below: Math.round(chip.bottom - outer.bottom),
      }
    })
  )
  expect(boxes).toHaveLength(2)
  for (const box of boxes) {
    expect(box.height, 'the chip wraps in the narrow field').toBeGreaterThan(30)
    expect(box.above, 'the chip stays inside its selection').toBeLessThanOrEqual(1)
    expect(box.below, 'the chip stays inside its selection').toBeLessThanOrEqual(1)
  }
  await shot(page, 'desktop-narrow-card-field')

  // Best to worst by the index of each advert; the one without an index stays, at the end.
  await page.getByTestId('active-filters-clear').click()
  await expect(results).toContainText('6 avisos')
  const sort = page.locator('.sort-select:visible')
  await sort.locator('.v-field__append-inner').click()
  await pickOption(page, 'Mejor rendimiento')
  await expect(page).toHaveURL(/orden=rendimiento/)
  await expect(page.getByTestId('pc-performance').first()).toHaveText(
    /Rendimiento estimado:\s*60 de 100/
  )
  expect(await titles(page)).toEqual([
    'PC Gamer Ryzen 7 RTX 5050',
    'Notebook HP Victus Ryzen 5 RTX 4060',
    'Notebook Lenovo LOQ i5 RTX 5050 16GB',
    'Notebook Dell Inspiron i5 8250U',
    'Notebook Lenovo IdeaPad Celeron',
    'Notebook HP 14 pulgadas',
  ])
  await expect(page.getByTestId('pc-performance')).toHaveCount(5)
  await expect(page.locator('.usd-note')).toContainText('No es un benchmark')
  await shot(page, 'desktop-sorted-by-performance')
})

test('the games filter keeps only the computers that reach their requirements', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await openDirectory(page)
  const results = page.locator('#pc-resultados')
  await openSelect(page, 'filtro-juego')
  await shot(page, 'desktop-games-menu')
  await pickOption(page, 'Cyberpunk 2077')
  await closeMenu(page)
  await expect(page).toHaveURL(/juego=cyberpunk-2077/)
  await expect(results).toContainText('3 avisos')
  await expect(page.getByTestId('active-filters')).toContainText('Corre Cyberpunk 2077')
  await shot(page, 'desktop-games-picked')
  // The recommended level asks for a card none of them has.
  await page.locator('[data-testid="filtro-juego-recomendado"]:visible input').check()
  await expect(page).toHaveURL(/juegoNivel=rec/)
  await expect(page.locator('.pc-card__title')).toHaveCount(0)
})

test('on a phone the panel takes several options without widening the screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await openDirectory(page)
  await page.getByTestId('car-filters-trigger').click()
  const dialog = page.getByTestId('car-mobile-filters-dialog')
  await expect(dialog).toBeVisible()

  // Back closes the filters and stays here, even on the first page of the visit.
  const before = page.url()
  await page.goBack()
  await expect(dialog).toBeHidden()
  expect(page.url()).toBe(before)
  await page.getByTestId('car-filters-trigger').click()
  await expect(dialog).toBeVisible()

  await openSelect(page, 'filtro-tipo')
  await pickOption(page, /Notebook \(5\)/)
  await pickOption(page, /PC de escritorio \(1\)/)
  await closeMenu(page)
  await openSelect(page, 'filtro-marca-equipo')
  await pickOption(page, /HP \(2\)/)
  await pickOption(page, /Lenovo \(2\)/)
  await closeMenu(page)
  // Four chips in two fields: they wrap inside the field instead of pushing the sheet sideways.
  const sheet = await dialog.evaluate(element => {
    const content = element.querySelector('.v-overlay__content') ?? element
    return { scroll: content.scrollWidth, client: content.clientWidth }
  })
  expect(sheet.scroll - sheet.client).toBeLessThanOrEqual(1)
  await expectNoSidewaysScroll(page)
  await shot(page, 'phone-panel-two-filters')

  await page.locator('[data-testid="car-filters-apply"]:visible').click()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/tipo=notebook(?:,|%2C)desktop/)
  await expect(page).toHaveURL(/marcaEquipo=HP(?:,|%2C)Lenovo/)
  await expect(page.locator('#pc-resultados')).toContainText('4 avisos')
  await expect(page.getByTestId('active-filters')).toContainText('Notebook o PC de escritorio')
  await expectSteadyToggle(
    page.getByTestId('active-filters-summary'),
    page.getByTestId('car-filters-trigger'),
    page.getByTestId('active-filters')
  )
  await expectNoSidewaysScroll(page)
  await shot(page, 'phone-results')
})

// The alert popup is drawn over the quick view but is not its child: with no scrim (a phone), Vuetify
// took any tap inside it for a tap outside the quick view and closed both (2026-12-23).
for (const width of [360, 1280]) {
  test(`closing the alert popup leaves the quick view open at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await openDirectory(page)
    await page
      .locator('.pc-card__title')
      .getByRole('link', { name: 'Notebook HP 14 pulgadas' })
      .click()
    const view = page.getByTestId('quick-view-price')
    await expect(view).toBeVisible()
    const watch = page.getByTestId('watch-sale')
    const popup = page.locator('.rental-alert-dialog')

    // A block of the column like its neighbours, not loose text between two boxes.
    await watch.scrollIntoViewIfNeeded()
    const own = (await watch.boundingBox())!
    const facts = (await page.locator('.quick-view .facts-grid').boundingBox())!
    expect(Math.abs(own.x - facts.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(own.width - facts.width)).toBeLessThanOrEqual(1)
    await expect(watch).toHaveCSS('text-transform', 'none')
    await shot(page, `watch-sale-${width}`)

    // Vuetify closes a turn after the tap: wait before believing it stayed.
    const stays = async () => {
      await page.waitForTimeout(700)
      await expect(view).toBeVisible()
    }
    await watch.click()
    await expect(popup).toBeVisible()
    await popup.locator('h3').first().click()
    await stays()
    await expect(popup).toBeVisible()
    await popup.getByRole('button', { name: 'Cerrar', exact: true }).click()
    await expect(popup).toBeHidden()
    await stays()

    // Escape right after opening: Vuetify learns which popup is on top one turn late.
    for (let i = 0; i < 5; i++) {
      await watch.click()
      await expect(popup).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(popup).toBeHidden()
      await stays()
    }

    // Back takes one popup at a time, and Escape still closes the quick view itself.
    await watch.click()
    await expect(popup).toBeVisible()
    await page.goBack()
    await expect(popup).toBeHidden()
    await stays()
    await page.keyboard.press('Escape')
    await expect(view).toHaveCount(0)
  })
}

// «WhatsApp o llamar» (components/directory/AdvertPhone.vue): only on the advert whose seller wrote a
// phone, and the number is asked for only when the button is pressed. Invented number.
for (const width of [360, 1280]) {
  test(`the seller's phone is one tap away at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    const asked: string[] = []
    await page.route('**/api/advert-contact/**', route => {
      const { pathname } = new URL(route.request().url())
      asked.push(decodeURIComponent(pathname))
      return route.fulfill({
        json: pathname.endsWith('/exists')
          ? { hasContact: true, whatsapp: true }
          : {
              id: 'fb:900000006',
              phones: [{ value: '+59899123456', display: '099 123 456', mobile: true }],
              source: {
                name: 'Facebook Marketplace',
                url: 'https://www.facebook.com/marketplace/item/900000006/',
                observedAt: new Date().toISOString(),
              },
            },
      })
    })
    await openDirectory(page)
    const open = (title: string) =>
      page.locator('.pc-card__title').getByRole('link', { name: title }).click()
    const contact = page.getByTestId('advert-phone')

    await open('Notebook Dell Inspiron i5 8250U')
    await expect(page.getByTestId('quick-view-price')).toBeVisible()
    await expect(contact).toHaveCount(0)
    expect(asked).toEqual([])
    await page.getByTestId('quick-view-close').click()
    await expect(page.getByTestId('quick-view-price')).toHaveCount(0)

    await open('Notebook HP 14 pulgadas')
    const button = contact.getByRole('button', { name: 'WhatsApp o llamar' })
    await button.scrollIntoViewIfNeeded()
    await expect(contact).not.toContainText('099')
    expect(asked).toEqual(['/api/advert-contact/fb:900000006/exists'])
    await shot(page, `contact-${width}-closed`)
    await button.click()
    await expect(contact).toContainText('099 123 456')
    await expect(contact.getByRole('link', { name: /WhatsApp al 099/ })).toHaveAttribute(
      'href',
      /^https:\/\/wa\.me\/59899123456\?text=Hola/
    )
    await expect(contact.getByRole('link', { name: 'Llamar al 099 123 456' })).toHaveAttribute(
      'href',
      'tel:+59899123456'
    )
    await expectNoSidewaysScroll(page)
    await contact.scrollIntoViewIfNeeded()
    await shot(page, `contact-${width}-shown`)
  })
}
