import { expect, test, type Page } from '@playwright/test'
import { pcBetterForModel, pcBetterForOffer } from '../../utils/pcBetter'
import type { PcOfferFacts, PcStoredOffer } from '../../utils/pcBuilder'
import { pcPieceOfSlug, type PcPieceRole } from '../../utils/pcModels'
import { pcOffersAnswer, pcOffersQuery } from '../../utils/pcOffers'
import { pcHubOf, pcModelAnswer, pcPieceAnswer } from '../../utils/pcPieces'
import { PC_FIXTURE_DAY, PC_FIXTURE_OFFERS } from '../fixtures/pcParts'

// PC parts by model and «is there something better for the same money?». CI has no database, so the
// pages are reached by client navigation and their API is answered here with the functions the routes
// use, over an invented market. `TABLE_AUDIT_SHOTS=1` captures every width.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const DIRECTORY = '/componentes-pc-uruguay'
const CARDS = `${DIRECTORY}/placas-de-video`

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const BASE = PC_FIXTURE_OFFERS.find(offer => offer.role === 'gpu')!
const cards = (
  slug: string,
  label: string,
  score: number,
  prices: readonly number[],
  facts: PcOfferFacts,
  condition: 'new' | 'used' = 'new'
): PcStoredOffer[] =>
  prices.map((priceUsd, index) => ({
    ...BASE,
    id: `${slug}-${condition}-${index}`,
    slug: `gpu:${slug}`,
    slugs: [`gpu:${slug}`],
    label,
    title: `Placa de video ${label} con garantía`,
    url: `https://example.com/${slug}-${condition}-${index}`,
    condition,
    price: priceUsd,
    priceUsd,
    priceUyu: priceUsd * 40,
    currency: 'USD',
    currencyInferred: false,
    credible: true,
    medianUsd: prices[Math.floor(prices.length / 2)]!,
    score,
    facts,
  }))
const RTX = { brand: 'nvidia', year: 2021, vramGb: 12, needsWatts: 550 }
const RX = { brand: 'amd', year: 2023, vramGb: 8, needsWatts: 550 }
const memory = (gb: number, prices: readonly number[]): PcStoredOffer[] =>
  cards(`${gb}`, `${gb} GB DDR4`, 0, prices, { gb, ramType: 'ddr4', sodimm: false }).map(offer => ({
    ...offer,
    role: 'ram',
    slug: `ram:ddr4:${gb}`,
    slugs: [`ram:ddr4:${gb}`],
    title: `Memoria RAM ${offer.label}`,
    score: null,
  }))
const MARKET = [
  ...memory(16, [118, 119, 121, 122]),
  ...memory(32, [115, 119, 125]),
  ...PC_FIXTURE_OFFERS.filter(offer => offer.role !== 'gpu'),
  ...cards('rtx-3060-12gb', 'NVIDIA RTX 3060 12 GB', 40, [300, 310, 320, 330, 340], RTX),
  ...cards('rtx-3060-12gb', 'NVIDIA RTX 3060 12 GB', 40, [200, 210, 220, 230], RTX, 'used'),
  ...cards('rx-7600', 'AMD RX 7600', 46, [290, 295, 299], RX),
  ...cards('gt-1030', 'NVIDIA GT 1030', 10, [70], { brand: 'nvidia', year: 2017, vramGb: 2 }),
]
/** Una foto que carga y otra que ya no: la de un aviso viejo de Marketplace. */
const PHOTO = 'https://photos.test/product.svg'
const GONE = 'https://photos.test/gone.jpg'
const STOCK = Object.fromEntries(MARKET.map(offer => [offer.slug, PHOTO]))
for (const offer of MARKET) {
  offer.image = offer.source !== 'facebook' && offer.condition === 'new' ? PHOTO : GONE
  if (offer.slug === 'gpu:gt-1030') Object.assign(offer, { source: 'facebook', image: GONE })
}
const HUB = pcHubOf(MARKET, PC_FIXTURE_DAY, STOCK)
const withStock = <T extends { slug: string }>(offers: T[]) =>
  offers.map(offer => ({ ...offer, stock: STOCK[offer.slug] }))

async function push(page: Page, path: string) {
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

async function open(page: Page, path: string, theme: 'light' | 'dark' = 'light') {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route('https://photos.test/**', route =>
    route.request().url() === PHOTO
      ? route.fulfill({
          contentType: 'image/svg+xml',
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect x="60" y="80" width="280" height="140" rx="12" fill="#37474f"/><circle cx="140" cy="150" r="45" fill="#90a4ae"/><circle cx="260" cy="150" r="45" fill="#90a4ae"/></svg>',
        })
      : route.fulfill({ status: 404, body: '' })
  )
  await page.route('**/api/computadoras/ofertas*', route => {
    const query = Object.fromEntries(new URL(route.request().url()).searchParams)
    const answer = pcOffersAnswer(MARKET, PC_FIXTURE_DAY, pcOffersQuery(query))
    return route.fulfill({
      json: {
        ...answer,
        photos: HUB.photos,
        items: withStock(answer.items).map(item => ({
          ...item,
          better: pcBetterForOffer(HUB.pool, item),
        })),
      },
    })
  })
  await page.route('**/api/computadoras/piezas/**', route => {
    const [, slug = '', model] =
      new URL(route.request().url()).pathname.match(/piezas\/([^/]+)(?:\/([^/]+))?$/) ?? []
    const piece = pcPieceOfSlug(slug)
    const json = piece && (model ? pcModelAnswer(HUB, piece, model) : pcPieceAnswer(HUB, piece))
    return json
      ? route.fulfill({
          json: 'offers' in json ? { ...json, offers: withStock(json.offers) } : json,
        })
      : route.fulfill({ status: 404, json: { statusCode: 404 } })
  })
  await page.route('**/api/computadoras/mejor*', route => {
    const query = new URL(route.request().url()).searchParams
    const key = query.get('modelo')!
    const own = HUB.pieces.get(key.split(':')[0] as PcPieceRole)!.offers.get(key) ?? []
    const price = query.get('precio')
    return route.fulfill({
      json: {
        status: 'ok',
        answer: pcBetterForModel(
          HUB.pool,
          own,
          query.get('estado') === 'usado' ? 'used' : 'new',
          price ? Number(price) : null
        ),
      },
    })
  })
  await page.goto('/computadoras-usadas-uruguay', {
    waitUntil: 'domcontentloaded',
    timeout: 90_000,
  })
  await expect(async () => {
    await push(page, path)
    await expect(page).toHaveURL(new RegExp(`${path}$`), { timeout: 5_000 })
  }).toPass({ timeout: 60_000 })
}

async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  )
  expect(overflow).toBeLessThanOrEqual(1)
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return
  await page.waitForTimeout(400)
  await page.screenshot({
    path: `test-results/componentes-pc-modelos/${name}.png`,
    fullPage: true,
    animations: 'disabled',
  })
}

const box = (page: Page) => page.getByTestId('pc-better')

test('from the directory to a part, and from the part to a model', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page, DIRECTORY)
  await shot(page, 'directorio-360')
  await expectNoSideScroll(page)
  // Every advert says what the same money buys, and the line opens that model.
  await expect(page.getByTestId('pc-better-line').first()).toContainText('32 GB DDR4')
  // The pieces do not push the adverts down: they are in a popup, photo on top, two per row.
  await page.getByTestId('pc-piece-open').click()
  const cards = page.getByTestId('pc-piece-dialog').getByRole('link')
  await expect(cards.nth(2)).toBeVisible()
  // All in one frame: the popup is still opening.
  const [first, second, third, photo, name] = await cards.evaluateAll(([a, b, c]) =>
    [a!, b!, c!, a!.querySelector('.photo-tiles__photo')!, a!.querySelector('h3')!].map(el => {
      const { top, bottom, left, right } = el.getBoundingClientRect()
      return { top, bottom, left, right }
    })
  )
  expect(second!.top).toBeCloseTo(first!.top, 1)
  expect(second!.left).toBeGreaterThan(first!.right)
  expect(third!.top).toBeGreaterThan(first!.bottom)
  expect(name!.top).toBeGreaterThanOrEqual(photo!.bottom)
  // No word is cut in two, also with the phone's text at 130 %.
  const cut = () =>
    cards.getByRole('heading').evaluateAll(names =>
      names.flatMap(({ firstChild: text }) =>
        [...text!.textContent!.matchAll(/\S+/g)].flatMap(({ 0: word, index }) => {
          const range = document.createRange()
          range.setStart(text!, index)
          range.setEnd(text!, index + word.length)
          return range.getClientRects().length > 1 ? [word] : []
        })
      )
    )
  expect(await cut()).toEqual([])
  const zoom = (factor: number) =>
    cards.getByRole('heading').evaluateAll((names, times) => {
      for (const el of names as HTMLElement[]) {
        el.style.fontSize = ''
        if (times !== 1)
          el.style.fontSize = `${parseFloat(getComputedStyle(el).fontSize) * times}px`
      }
    }, factor)
  await zoom(1.3)
  expect(await cut()).toEqual([])
  await zoom(1)
  if (SHOTS) {
    await page.waitForTimeout(400)
    await page.screenshot({ path: 'test-results/componentes-pc-modelos/popup-360.png' })
  }
  // Back closes the popup and stays on the page.
  await page.goBack()
  await expect(cards).toHaveCount(0)
  await expect(page).toHaveURL(new RegExp(`${DIRECTORY}$`))
  await page.getByTestId('pc-piece-open').click()
  await cards.filter({ hasText: 'Placas de video' }).click()
  await expect(page).toHaveURL(new RegExp(`${CARDS}$`))
  await expect(page.locator('h1')).toContainText('Placas de video en Uruguay')
  const tile = page.getByTestId('pc-model-tiles').getByRole('link', { name: /RTX 3060/ })
  await expect(tile).toContainText('9 avisos')
  await expect(tile).toContainText('5 nuevas')
  await expect(tile).toContainText('4 usadas')
  await expect(tile).toContainText('US$ 200')
  await expectNoSideScroll(page)
  await shot(page, 'pieza-360')
  await tile.click()
  await expect(page).toHaveURL(new RegExp(`${CARDS}/rtx-3060$`))
  await expect(page.locator('h1')).toContainText('RTX 3060')
  await expect(page.getByTestId('pc-offer-card')).toHaveCount(9)
  await expectNoSideScroll(page)
  await shot(page, 'modelo-360')
})

test('says when the same money buys a better one, and when it does not', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, CARDS)
  // It opens already answered, with the most advertised one that is beaten.
  const model = box(page).getByTestId('pc-better-model').locator('input[type="text"]')
  await expect(model).toHaveValue('RTX 3060')
  await expect(page.getByTestId('pc-better-verdict')).toContainText('Sí')
  const pick = page.getByTestId('pc-better-top')
  await expect(pick).toContainText('RX 7600')
  await expect(pick).toContainText('30 % más')
  await expect(pick).toContainText('8 GB en vez de 12 GB')
  // The bars and the better one share the row; on a phone, one under the other.
  const side = async () => {
    const [bars, card] = await Promise.all([
      page.getByTestId('pc-better-bars').boundingBox(),
      pick.boundingBox(),
    ])
    return card!.x >= bars!.x + bars!.width && card!.y <= bars!.y
  }
  expect(await side()).toBe(true)
  await page.setViewportSize({ width: 360, height: 800 })
  expect(await side()).toBe(false)
  await page.setViewportSize({ width: 1440, height: 900 })
  await shot(page, 'pieza-1440')

  // A price nobody beats.
  const price = box(page).getByTestId('pc-better-price').locator('input')
  await price.fill('250')
  await expect(page.getByTestId('pc-better-verdict')).toContainText('No')
  await expect(pick).toHaveCount(0)

  // The same amount in pesos is another price: $ 12.000 are US$ 300.
  await price.fill('12.000')
  await box(page)
    .getByTestId('pc-better-currency')
    .getByRole('button', { name: '$', exact: true })
    .click()
  await expect(pick).toContainText('RX 7600')

  // An impossible price does not ask, and says so.
  await price.fill('99999999')
  await expect(box(page)).toContainText('Revisá el monto')

  // Another model takes its own price.
  await model.fill('rx7600')
  await page.getByRole('option', { name: 'RX 7600' }).click()
  await expect(price).toHaveValue('')
  await expect(page.getByTestId('pc-better-verdict')).toContainText('No')
})

test('without a score to draw, the prices are compared next to the better one', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, '/componentes-pc-uruguay/memorias-ram')
  const rows = page.getByTestId('pc-better-bars').getByRole('listitem')
  await expect(rows).toHaveCount(2)
  // On its own, a name must say what it is: «Memorias RAM» was translated as the animal.
  await expect(page.locator('h1')).toHaveText('Memorias RAM para PC en Uruguay')
  await expect(rows.first()).toContainText('US$ 118')
  await expect(rows.last()).toContainText('US$ 115')
  await expect(rows.locator('.pc-bar')).toHaveCount(0)
  await shot(page, 'memorias-1440')
})

test('the page of a model answers for that model, also when coming from its example', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page, CARDS)
  // The list opens with the RTX 3060 as its example; look at another one there first.
  const model = box(page).getByTestId('pc-better-model').locator('input[type="text"]')
  await expect(model).toHaveValue('RTX 3060')
  await model.fill('rx7600')
  await page.getByRole('option', { name: 'RX 7600' }).click()
  const asked: string[] = []
  page.on('request', request => {
    if (request.url().includes('/api/computadoras/mejor')) asked.push(request.url())
  })
  await page
    .getByTestId('pc-model-tiles')
    .getByRole('link', { name: /RTX 3060/ })
    .click()
  await expect(page).toHaveURL(new RegExp(`${CARDS}/rtx-3060$`))
  await expect(page.getByTestId('pc-better-top')).toContainText('RX 7600')
  await box(page).getByTestId('pc-better-state').getByRole('button', { name: 'Usada' }).click()
  await expect.poll(() => asked.at(-1)).toContain('estado=usado')
  for (const url of asked) expect(new URL(url).searchParams.get('modelo')).toBe('gpu:rtx-3060')
  await expect(page.getByTestId('pc-better-verdict')).toContainText('No')
})

test('a pause while typing keeps the space', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 900 })
  await open(page, CARDS)
  const search = page.getByTestId('pc-models-search').locator('input')
  await search.pressSequentially('rtx ')
  await expect(page).toHaveURL(/\?q=rtx/)
  await page.waitForTimeout(300)
  await search.pressSequentially('3060')
  await expect(search).toHaveValue('rtx 3060')
  await expect(page.getByTestId('pc-model-tiles').getByRole('link')).toHaveCount(1)
})

test('the filters of the models survive going back from one', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 900 })
  await open(page, CARDS)
  await page.getByTestId('pc-models-search').locator('input').fill('rx7600')
  await expect(page).toHaveURL(/\?q=rx7600$/)
  const tiles = page.getByTestId('pc-model-tiles').getByRole('link')
  await expect(tiles).toHaveCount(1)
  await tiles.first().click()
  await expect(page).toHaveURL(new RegExp(`${CARDS}/rx-7600$`))
  await page.goBack()
  await expect(page).toHaveURL(/\?q=rx7600$/)
  await expect(tiles).toHaveCount(1)
  await page.getByTestId('pc-models-search').locator('input').fill('voodoo')
  await expect(page.getByTestId('empty-results')).toBeVisible()
  await expectNoSideScroll(page)
})

test('a model nobody sells today says so and leads to the others', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page, `${CARDS}/rtx-9999`, 'dark')
  await expect(page.locator('h1')).toContainText('no hay avisos')
  await page.getByRole('link', { name: 'Ver todos los modelos' }).click()
  await expect(page).toHaveURL(new RegExp(`${CARDS}$`))
  await shot(page, 'pieza-oscuro-360')
})

test('todo modelo lleva foto; si la del aviso no carga, una de referencia, y lo dice', async ({
  page,
}) => {
  await open(page, CARDS)
  const tiles = page.locator('[data-testid="pc-model-tiles"] a')
  await expect(tiles).toHaveCount(3)
  for (const tile of await tiles.all()) {
    await tile.scrollIntoViewIfNeeded()
    const photo = tile.locator('img')
    await expect(photo).toHaveAttribute('src', PHOTO)
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(400)
  }
  await push(page, `${CARDS}/gt-1030`)
  const card = page.getByTestId('pc-offer-card')
  await expect(card).toHaveCount(1)
  await card.scrollIntoViewIfNeeded()
  await expect(card.locator('img')).toHaveAttribute('src', PHOTO)
  await expect(card.getByTestId('pc-offer-reference')).toHaveText('Foto de referencia')
  await push(page, DIRECTORY)
  await page.getByTestId('pc-piece-open').click()
  await expect(page.getByTestId('pc-piece-dialog').locator('img').first()).toHaveAttribute(
    'src',
    PHOTO
  )
})
