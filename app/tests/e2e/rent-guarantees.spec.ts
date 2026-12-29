import { expect, test, type Page } from '@playwright/test'

// `/mejores-garantias-de-alquiler-uruguay` and one of its fichas, used as a reader does: type the rent
// and the pay, pick what matters, open a ficha. With `TABLE_AUDIT_SHOTS=1` it saves both pages whole.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const INDEX = '/mejores-garantias-de-alquiler-uruguay'
const FICHA = `${INDEX}/porto-seguro`

test.setTimeout(150_000)

const card = (page: Page, name: string) =>
  page
    .locator('.guarantee-ranking__cards > li')
    .filter({ has: page.getByRole('link', { name, exact: true }) })

test('the ranking follows the rent, the pay and the priority', async ({ page }) => {
  await page.goto(INDEX)
  await expect(card(page, 'Porto Seguro')).toContainText('18.010')
  await expect(page.locator('.guarantee-ranking__cards > li')).toHaveCount(13)
  // Nobody's pay yet: no card may say it is enough.
  await expect(page.locator('.guarantee-card__fit--si')).toHaveCount(0)

  await expect(async () => {
    await page.getByLabel('Alquiler por mes').fill('40.000')
    await expect(card(page, 'Porto Seguro')).toContainText('28.816', { timeout: 2_000 })
  }).toPass()
  await expect(card(page, 'SBI Seguros')).toContainText('20.000')

  await page.getByLabel('Sueldo líquido de los que firman').fill('90.000')
  await expect(card(page, 'Porto Seguro')).toContainText('Te faltan $ 43.334 de sueldo líquido')
  await expect(card(page, 'ANDA')).toContainText('Tu sueldo alcanza')

  await page.getByRole('button', { name: 'Que me la acepten' }).click()
  await expect(page.locator('.guarantee-ranking__cards > li').first()).toContainText('Porto Seguro')

  await page.getByRole('button', { name: 'Ocultar las que no me dan' }).click()
  await expect(card(page, 'Porto Seguro')).toHaveCount(0)
  await expect(card(page, 'ANDA')).toHaveCount(1)
})

test('the clearing leaves Porto out and keeps ANDA', async ({ page }) => {
  await page.goto(INDEX)
  await expect(async () => {
    await page.getByLabel('Alguno de los que firman está en el clearing').check()
    await expect(card(page, 'Porto Seguro')).toContainText('No acepta a nadie en el clearing', {
      timeout: 2_000,
    })
  }).toPass()
  await expect(card(page, 'ANDA')).toContainText('Acepta gente en el clearing')
})

test('a ficha answers with its own price, and an unknown one is a 404', async ({ page }) => {
  const response = await page.goto(FICHA)
  expect(response?.status()).toBe(200)
  await expect(page.locator('h1')).toHaveText('Garantía de alquiler Porto Seguro')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    `https://cambio-uruguay.com${FICHA}`
  )
  await expect(page.locator('#que-dice-la-gente .stat-row')).toContainText('1.374 opiniones')
  const cost = page.locator('#cuanto-cuesta')
  await expect(cost).toContainText('18.010')
  await expect(async () => {
    await cost.getByLabel('Alquiler por mes').fill('30.000')
    await expect(cost).toContainText('21.612', { timeout: 2_000 })
  }).toPass()
  expect((await page.goto(`${INDEX}/no-existe`))?.status()).toBe(404)
})

for (const path of [INDEX, FICHA, `${INDEX}/contaduria`])
  for (const [width, theme] of [
    [360, 'light'],
    [360, 'dark'],
    [740, 'light'],
    [1280, 'light'],
    [1280, 'dark'],
  ] as const)
    test(`${path} fits at ${width} px ${theme}`, async ({ page }) => {
      await page.addInitScript(mode => localStorage.setItem('cu_theme', mode), theme)
      await page.setViewportSize({ width, height: 900 })
      await page.goto(path)
      await expect(page.locator('h1')).toBeVisible()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
      ).toBe(false)
      if (SHOTS) {
        await page.waitForTimeout(600)
        await page.screenshot({
          path: test.info().outputPath(`${path.split('/').pop()}-${width}-${theme}.png`),
          fullPage: true,
        })
      }
    })
