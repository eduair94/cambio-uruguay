import { expect, test, type Page } from '@playwright/test'
import type { PropertyEstimateReply } from '../../utils/propertyEstimate'

// «¿Cuánto vale mi propiedad?» with a mocked API: the CI has no backend, so the server draws the page
// without the list of places and the browser asks for it again.
const PATH = '/cuanto-vale-mi-propiedad-uruguay'
test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const reply = (usd: number): PropertyEstimateReply => ({
  status: 'ok',
  generatedAt: '2026-12-31T14:51:00.000Z',
  usdUyu: 40,
  zone: { department: 'Montevideo', name: 'Pocitos' },
  season: null,
  estimate: {
    usd,
    lowUsd: usd * 0.8,
    highUsd: usd * 1.2,
    n: 40,
    scope: 'barrio',
    errorPct: 11,
    asking: null,
    time: [{ source: 'infocasas', at: [{ gapPct: 0, asked: false, halfWeeks: 9 }] }],
    comparables: [],
  },
})

async function open(page: Page, asked: URL[]) {
  await page.route('**/api/property-estimate/zonas', route =>
    route.fulfill({
      json: {
        generatedAt: '2026-12-31T14:51:00.000Z',
        zones: [
          { department: 'Montevideo', name: 'Pocitos', rent: 90, sale: 90 },
          { department: 'Rocha', name: 'La Paloma', rent: 5, sale: 0 },
        ],
      },
    })
  )
  await page.route(/\/api\/property-estimate\?/, async route => {
    const url = new URL(route.request().url())
    asked.push(url)
    const sale = url.searchParams.get('operation') === 'sale'
    if (sale) await new Promise(resolve => setTimeout(resolve, 1_500))
    await route.fulfill({ json: reply(sale ? 228_000 : 875) })
  })
  await page.goto(PATH, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(
    () => (document.getElementById('__nuxt') as any)?.__vue_app__?.$nuxt?.isHydrating === false,
    undefined,
    { timeout: 90_000 }
  )
}

const place = (page: Page) => page.getByTestId('estimate-place').locator('input[type="text"]')
async function pick(page: Page, text: string, option: string) {
  await place(page).fill(text)
  await page.getByRole('option', { name: option, exact: true }).click()
}

for (const width of [360, 1280]) {
  test(`asks, answers and never shows the last figure under a new question (${width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    const asked: URL[] = []
    await open(page, asked)

    await page.getByTestId('estimate-send').click()
    await expect(page.getByText('Elegí dónde queda.')).toBeVisible()
    expect(asked).toHaveLength(0)

    await pick(page, 'poci', 'Pocitos, Montevideo')
    const area = page.getByTestId('estimate-area').locator('input')
    await area.fill('8')
    await page.getByTestId('estimate-send').click()
    await expect(page.getByText('Entre 15 y 2.000 m².')).toBeVisible()
    expect(asked).toHaveLength(0)

    await area.fill('65')
    await page.getByTestId('estimate-send').click()
    const price = page.getByTestId('estimate-price')
    await expect(price).toContainText('35.000')
    await expect(page).toHaveURL(/zone=Pocitos.*area=65/)

    await page.getByRole('button', { name: 'Vender', exact: true }).click()
    await page.getByTestId('estimate-send').click()
    await expect(page).toHaveURL(/operation=sale/)
    // The question is already the sale, its answer is not here yet: no figure at all.
    await expect(price).toHaveCount(0)
    await expect(price).toContainText('228.000')

    const wider = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    )
    expect(wider).toBeLessThanOrEqual(0)
  })
}

test('a place without homes for sale is not offered nor kept', async ({ page }) => {
  await open(page, [])
  await pick(page, 'paloma', 'La Paloma, Rocha')
  await page.getByRole('button', { name: 'Vender', exact: true }).click()
  await expect(place(page)).toHaveValue('')
  await expect(page.getByText('Rocha|La Paloma')).toHaveCount(0)
})
