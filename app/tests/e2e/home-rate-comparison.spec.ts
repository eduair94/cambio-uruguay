import { expect, test, type Page } from '@playwright/test'
import { pickOption } from './support/vuetifySelect'

test.use({ viewport: { width: 1440, height: 1000 } })
test.setTimeout(120_000)

const fixtureRows = [
  ...Array.from({ length: 20 }, (_, i) => ({
    origin: `casa-${i}`,
    code: 'USD',
    buy: 39,
    sell: 41.45,
  })),
  { origin: 'prex', code: 'USD', buy: 39.8, sell: 40.5 },
  { origin: 'cambio_fenix', code: 'USD', buy: 40, sell: 41.4 },
  { origin: 'baluma_cambio', code: 'USD', buy: 37.15, sell: 39.55 },
  // The source publishes only the sale side: reversing must remain recoverable.
  { origin: 'unidad', code: 'UI', buy: 0, sell: 6.6873 },
].map(row => ({ ...row, type: '', name: row.code, date: new Date().toISOString() }))

const fixtureNames: Record<string, string> = {
  prex: 'Prex',
  cambio_fenix: 'Cambio Fénix',
  baluma_cambio: 'Baluma Cambio',
  unidad: 'Unidad',
}
const fixtureLocals = Object.fromEntries(
  fixtureRows.map(row => [
    row.origin,
    {
      name: fixtureNames[row.origin] ?? row.origin,
      departments: ['MONTEVIDEO'],
      bcu: true,
      website: 'https://example.com',
    },
  ])
)

async function openFixtureHome(page: Page) {
  let fetchedRates = false
  await page.route(
    url => url.hostname === 'api.cambio-uruguay.com' && url.pathname === '/',
    async route => {
      fetchedRates = true
      await route.fulfill({ json: fixtureRows })
    }
  )
  await page.route('**/localData', route => route.fulfill({ json: fixtureLocals }))
  await page.route('**/api/og-rate', route => route.fulfill({ json: { buy: 40, sell: 40.5 } }))
  await page.route('**/api/site-top-pages', route => route.fulfill({ json: { guides: [] } }))
  await page.route('**/api/faq?**', route =>
    route.fulfill({ json: { generatedAt: '', items: [] } })
  )
  await page.route('**/api/frozen-quotes', route =>
    route.fulfill({
      json: {
        generatedAt: new Date().toISOString(),
        entries: { 'baluma_cambio|USD|': { days: 118, capped: true, extreme: 'min-sell' } },
      },
    })
  )
  await page.route('**/api/where-to-change?**', route =>
    route.fulfill({ json: { recommendation: null } })
  )

  // A real client navigation makes HTTP fixtures apply to useAsyncData without
  // editing Nuxt/Vue state or the SSR payload. Opening the header menu first
  // proves hydration has completed before clicking its home link.
  await page.goto('/acerca', { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await expect(async () => {
    await page.locator('.primary-nav').getByRole('button', { name: 'Más', exact: true }).click()
    await expect(page.locator('.mega-menu')).toBeVisible({ timeout: 3000 })
  }).toPass({ timeout: 60_000 })
  await page.keyboard.press('Escape')
  await page.locator('.logo_link').click()
  await expect.poll(() => fetchedRates, { timeout: 60_000 }).toBe(true)
  await expect(page.getByTestId('rate-comparison-context')).toBeVisible({ timeout: 60_000 })
}

const moneyValue = (text: string) =>
  Number(
    text
      .replace(/[^\d,.-]/g, '')
      .replace(/\./g, '')
      .replace(',', '.')
  )

async function setAmount(page: Page, amount: string) {
  await expect(async () => {
    await page.getByTestId('amount-input').locator('input').fill(amount)
    await expect(page.getByTestId('amount-input').locator('input')).toHaveValue(amount)
  }).toPass({ timeout: 30_000 })
}

/** The ranking on screen: the other one is in the page, hidden. */
const shown = (page: Page) => page.locator('.best-rates-card:visible')

async function expectTotals(page: Page, quantity: number) {
  await expect(async () => {
    const rows = page.locator('.best-rates-grid .rate-item')
    expect(await rows.count()).toBeGreaterThan(1)
    for (const row of await rows.all()) {
      const rate = moneyValue((await row.locator('.rate-value').textContent()) ?? '')
      const total = moneyValue((await row.locator('.rate-amount__total').textContent()) ?? '')
      expect(total).toBeCloseTo(Math.round(quantity * rate * 100) / 100, 2)
    }
  }).toPass({ timeout: 30_000 })
}

async function selectCurrency(page: Page, currency: string) {
  await page.locator('.currency-select .v-field').click()
  await pickOption(page, new RegExp(`^${currency} -`))
}

test('compares equal foreign amounts, changes the operation and keeps outliers out of best rates', async ({
  page,
}) => {
  await openFixtureHome(page)
  await setAmount(page, '250')

  await expect(page.getByTestId('rate-comparison-context')).toContainText('250 USD')
  await expect(shown(page)).toHaveCount(1)
  await expect(shown(page).locator('.rate-name').first()).toHaveText('Cambio Fénix')
  await expect(shown(page).locator('.rate-amount__label').first()).toHaveText('Recibís (UYU)')
  await expect(page.locator('.best-rates-grid')).not.toContainText('Baluma')
  await expect(page.getByTestId('wtc-house-name').first()).toHaveText('Prex')
  await expectTotals(page, 250)
  expect(moneyValue((await page.getByTestId('result-amount').textContent()) ?? '')).toBe(10_000)

  // Same amount, the houses' other price.
  await page.getByTestId('operation-buy').click()
  await expect(shown(page)).toHaveCount(1)
  await expect(shown(page).locator('.rate-amount__label').first()).toHaveText('Pagás (UYU)')
  await expect(shown(page).locator('.rate-name').first()).toHaveText('Prex')
  await expect(page.getByTestId('amount-input').locator('input')).toHaveValue('250')
  await expect(page.getByTestId('result-amount')).toContainText('10.125,00')
  await expect(page.getByTestId('rate-comparison-context')).toContainText('250 USD')
  await expectTotals(page, 250)
  await expect(page).toHaveURL(/from=USD&to=UYU&amount=250&dir=r/)
})

test('a peso input compares the foreign quantity shown in the result', async ({ page }) => {
  await openFixtureHome(page)
  await page.getByTestId('operation-buy').click()
  await page.getByTestId('swap-btn').click()
  await setAmount(page, '4050')

  await expect(page.getByTestId('rate-comparison-context')).toContainText('100 USD')
  await expect(shown(page).locator('.rate-amount__label').first()).toHaveText('Pagás (UYU)')
  expect(moneyValue((await page.getByTestId('result-amount').textContent()) ?? '')).toBe(100)
  await expectTotals(page, 100)
})

test('a missing quote on one side still lets the reader return without losing their amount', async ({
  page,
}) => {
  await openFixtureHome(page)
  await page.getByTestId('operation-buy').click()
  await selectCurrency(page, 'UI')
  await setAmount(page, '100')
  await expect(page.getByTestId('conversion-result')).toBeVisible()
  await expect(page.getByTestId('result-amount')).toContainText('668,73')

  await page.getByTestId('operation-sell').click()
  await expect(page.getByTestId('conversion-unavailable')).toBeVisible()
  await expect(page.getByTestId('conversion-result')).not.toBeVisible()
  await page.getByTestId('operation-buy').click()

  await expect(page.getByTestId('conversion-result')).toBeVisible()
  await expect(page.getByTestId('result-amount')).toContainText('668,73')
  await expect(page.getByTestId('amount-input').locator('input')).toHaveValue('100')
})

test('a shared URL of the old form opens the operation it meant', async ({ page }) => {
  // "Tengo 4.050 pesos y quiero dólares": the amount is written in pesos.
  await page.goto('/?from=UYU&to=USD&amount=4050', { timeout: 90_000 })
  await expect(page.getByTestId('operation-buy')).toHaveClass(/v-btn--active/)
  await expect(page.getByTestId('amount-input').locator('input')).toHaveValue('4050')
  await expect(page.getByTestId('result-amount')).toContainText('USD')
})

test('a shared «vendo» URL does not open as the last operation of this browser', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'cambio-uruguay-home-form',
      JSON.stringify({ from: 'USD', to: 'UYU', amount: 70, exchangeHouse: 'best', dir: false })
    )
  )
  // No parameters: the saved form, «compro» included.
  await page.goto('/', { timeout: 90_000 })
  await expect(page.getByTestId('operation-buy')).toHaveClass(/v-btn--active/, { timeout: 60_000 })
  await expect(page.getByTestId('amount-input').locator('input')).toHaveValue('70')

  await page.goto('/?from=USD&to=UYU&amount=300', { timeout: 90_000 })
  await expect(page.getByTestId('amount-input').locator('input')).toHaveValue('300')
  // The saved form is applied after the mount: give it the time to be wrong.
  await page.waitForTimeout(2_000)
  await expect(page.getByTestId('operation-sell')).toHaveClass(/v-btn--active/)
})
