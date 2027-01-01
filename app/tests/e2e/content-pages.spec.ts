import { expect, test, type Page } from '@playwright/test'

// The pages built with `<ContentPage>`, and one whose blocks were moved to the kit's loose pieces
// (`KeyNote`, `FaqPanels`, `PageSources`), rendered: what a unit test over the source cannot see.
// With `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) it saves the whole page at each
// width in both themes.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const KIT_PAGES = [
  '/carne-de-salud-uruguay',
  '/multa-por-alcohol-al-volante-uruguay',
  '/renovar-cedula-de-identidad-uruguay',
  // With a component of its own in the body.
  '/credito-fiscal-por-alquiler-uruguay',
  '/registro-alquiler-turistico-uruguay',
  '/planes-antel-uruguay',
  '/contrato-de-alquiler-uruguay',
  '/que-revisar-al-comprar-un-auto-electrico-uruguay',
]
const WITH_PIECES = ['/certificado-unico-dgi-uruguay', '/a-quien-le-reclamo-uruguay']

test.setTimeout(150_000)

const sidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)

for (const path of KIT_PAGES) {
  test(`${path}: one head, written by the frame`, async ({ page }) => {
    const response = await page.goto(path)
    expect(response?.status()).toBe(200)
    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://cambio-uruguay.com${path}`
    )
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1)
    await expect(page.locator('meta[name="description"]')).toHaveCount(1)

    const types = await page.locator('script[type="application/ld+json"]').evaluateAll(scripts =>
      scripts.flatMap(script => {
        const data = JSON.parse(script.textContent ?? '{}')
        return (data['@graph'] ?? [data]).map((node: { '@type': string }) => node['@type'])
      })
    )
    for (const type of ['BreadcrumbList', 'Article', 'FAQPage'])
      expect(
        types.filter(found => found === type),
        type
      ).toHaveLength(1)

    await expect(page.getByRole('heading', { level: 2, name: 'Fuentes', exact: true })).toHaveCount(
      1
    )
  })
}

test('the registry checker answers with the service the host adds', async ({ page }) => {
  await page.goto('/registro-alquiler-turistico-uruguay')
  const verdict = page.locator('[data-test="registry-verdict"]')
  await expect(verdict).toContainText('Con eso solo, no te toca')
  await expect(async () => {
    await page.getByLabel('Suministro de ropa de cama').check()
    await expect(verdict).toContainText('hasta el 21 de junio de 2027', { timeout: 2_000 })
  }).toPass()
  await page.getByLabel('No, empiezo ahora').check()
  await expect(verdict).toContainText('antes de recibir al primer huésped')
})

test('the last paragraph of a card leaves no room under it', async ({ page }) => {
  await page.goto('/credito-fiscal-por-alquiler-uruguay')
  const paddings = await page.locator('#requisitos .surface-card').evaluateAll(cards =>
    cards.map(card => {
      const box = card.getBoundingClientRect()
      const last = [...card.querySelectorAll('p')].at(-1)!.getBoundingClientRect()
      return box.bottom - last.bottom - parseFloat(getComputedStyle(card).paddingBottom)
    })
  )
  expect(paddings.length).toBeGreaterThan(3)
  for (const extra of paddings) expect(extra).toBeLessThan(3)
})

test('/credito-fiscal-por-alquiler-uruguay: its own calculator answers', async ({ page }) => {
  await page.goto('/credito-fiscal-por-alquiler-uruguay')
  const calculator = page.locator('#calcular')
  await expect(async () => {
    await calculator.getByLabel('Alquiler por mes (en pesos)').fill('20.000')
    await expect(calculator.getByText('Hasta $ 19.200')).toBeVisible({ timeout: 2_000 })
  }).toPass()
})

test('the signing list keeps its ticks, and a tick moves nothing around it', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 })
  await page.goto('/contrato-de-alquiler-uruguay')
  const list = page.locator('.tick-list')
  const rows = list.locator('.v-expansion-panel--active li')
  const first = rows.first().getByRole('checkbox')
  await expect(first).toBeEnabled()
  // Where the row sits in the page, and its height: the first tick may not push the list down.
  const box = () =>
    rows.first().evaluate(row => {
      const { top, height } = row.getBoundingClientRect()
      return [Math.round(top + window.scrollY), Math.round(height)]
    })
  const before = await box()
  await first.check()
  await expect(list.getByText(/^1 de \d+ revisadas$/)).toBeVisible()
  expect(await box()).toEqual(before)
  if (SHOTS) await list.screenshot({ path: test.info().outputPath('lista-marcada-360.png') })

  await page.reload()
  await expect(first).toBeChecked()
  await list.getByRole('button', { name: 'Desmarcar todo' }).click()
  await expect(first).not.toBeChecked()
})

test('the electric car list changes with the kind of car and forgets no tick', async ({ page }) => {
  await page.goto('/que-revisar-al-comprar-un-auto-electrico-uruguay')
  const list = page.locator('.tick-list')
  const box = (name: RegExp) => list.getByRole('checkbox', { name })
  const shared = box(/Qué enchufe trae/)
  const onlyUsed = box(/segundo dueño/)
  await expect(shared).toBeEnabled()
  await shared.check()
  await onlyUsed.check()
  await expect(list.getByText(/^2 de \d+ revisadas$/)).toBeVisible()

  await page.getByTestId('ev-check-condition').getByRole('button', { name: '0 km' }).click()
  await expect(page).toHaveURL(/\?auto=0km/)
  await expect(onlyUsed).toHaveCount(0)
  await expect(shared).toBeChecked()
  await expect(list.getByText(/^1 de \d+ revisadas$/)).toBeVisible()
  // Unticks what is on screen, never the used car's items.
  await list.getByRole('button', { name: 'Desmarcar todo' }).click()
  await expect(shared).not.toBeChecked()

  await page.getByTestId('ev-check-condition').getByRole('button', { name: 'Usado' }).click()
  await expect(onlyUsed).toBeChecked()
  await expect(shared).not.toBeChecked()

  const battery = page.locator('#bateria')
  await battery.getByLabel('Kilómetros').fill('100.000')
  await battery.getByLabel('Salud (SoH)').fill('85')
  await expect(page.getByTestId('ev-battery')).toContainText('Por debajo de lo esperado')
  await battery.getByLabel('Salud (SoH)').fill('88,5')
  await expect(page.getByTestId('ev-battery')).toContainText('Dentro de lo esperado')
})

for (const path of [...KIT_PAGES, ...WITH_PIECES])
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
      expect(await sidewaysScroll(page)).toBe(false)
      if (SHOTS) {
        await page.waitForTimeout(600)
        await page.screenshot({
          path: test.info().outputPath(`${path.slice(1)}-${width}-${theme}.png`),
          fullPage: true,
        })
      }
    })
