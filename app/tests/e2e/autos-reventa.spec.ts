import { expect, test, type Page } from '@playwright/test'
import SNAPSHOT from './fixtures/carResale.json' with { type: 'json' }

// /mejores-autos-para-revender-uruguay with the figures the job writes (the suite has no database):
// the first render has none and still answers the rules, and asking again brings them. With
// `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) each width is captured.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const PATH = '/mejores-autos-para-revender-uruguay'

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

async function open(page: Page) {
  await page.route('**/api/cars/resale', route => route.fulfill({ json: SNAPSHOT }))
  await page.goto(PATH)
  await expect(async () => {
    const retry = page.getByTestId('load-error').getByRole('button')
    if (await retry.isVisible()) await retry.click()
    await expect(page.locator('#conservan-el-precio')).toBeVisible({ timeout: 2_000 })
  }).toPass()
}

test('the rules are there before the figures arrive', async ({ page }) => {
  const response = await page.goto(PATH)
  expect(response?.status()).toBe(200)
  await expect(page.locator('h1')).toHaveCount(1)
  await expect(page.locator('#regimen-de-retornados')).toContainText('Esperá dos años')
})

test('the reader picks what matters and how much to spend', async ({ page }) => {
  await open(page)
  const picker = page.locator('#conservan-el-precio')
  const names = picker.getByTestId('resale-models').locator('h3')
  await expect(names.first()).toHaveText('Chevrolet Onix plus')
  // The whole card is the link to the model.
  await expect(picker.locator('a[href$="/precios/chevrolet-onix-plus"]').first()).toBeVisible()

  await picker.getByRole('button', { name: 'Las dos cosas' }).click()
  await expect(picker).toContainText('además son de venta rápida')
  const both = SNAPSHOT.data.models.filter(model => model.both)
  await expect(names).toHaveCount(both.length)

  await picker.getByTestId('resale-budget').click()
  await page.getByRole('option', { name: 'Hasta US$ 8.000' }).click()
  await expect(names).toHaveCount(both.filter(model => model.medianUsd <= 8_000).length)
})

test('the calculator goes from the sale back to the most to pay', async ({ page }) => {
  await open(page)
  const calculator = page.locator('#hasta-cuanto-pagar')
  await calculator.locator('.v-autocomplete input').fill('Golf')
  await page.getByRole('option', { name: /Golf GTI/ }).click()
  await expect(calculator.getByLabel('Cuánto se pide hoy acá')).toHaveValue('34945')
  await expect(calculator.getByText('Lo máximo para pagar afuera')).toHaveCount(0)
  await calculator.getByLabel('Flete, seguro y depósito').fill('3.000')
  await expect(calculator.getByText('Lo máximo para pagar afuera')).toBeVisible()
  await expect(calculator).toContainText('lo que conserva el modelo del medio')
  await calculator.getByLabel('Flete, seguro y depósito').fill('90.000')
  await expect(calculator).toContainText('no cierra a ningún precio')
})

for (const [width, theme] of [
  [360, 'light'],
  [360, 'dark'],
  [885, 'light'],
  [1280, 'light'],
  [1280, 'dark'],
] as const)
  test(`fits at ${width} px ${theme}`, async ({ page }) => {
    await page.addInitScript(mode => localStorage.setItem('cu_theme', mode), theme)
    await page.setViewportSize({ width, height: 900 })
    await open(page)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
    ).toBe(false)
    if (SHOTS) {
      // The photos are lazy: walk the page so the capture has them.
      for (let y = 0; y < 9_000; y += 700) {
        await page.evaluate(top => window.scrollTo(0, top), y)
        await page.waitForTimeout(120)
      }
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.waitForTimeout(600)
      await page.screenshot({
        path: test.info().outputPath(`reventa-${width}-${theme}.png`),
        fullPage: true,
      })
    }
  })
