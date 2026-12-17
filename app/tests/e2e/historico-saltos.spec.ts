import { expect, test, type Page } from '@playwright/test'

// /historico/<casa>/<moneda>: los saltos fuertes del dólar como lista que se elige con un toque, el
// detalle del día elegido y el zoom del gráfico (rueda, pellizco, «Ver todo»). `/api/analysis` y
// `/api/drivers` leen Mongo, que el CI no tiene: se contestan con saltos reales de producción.
// Con `TABLE_AUDIT_SHOTS=1` (el `shots` del workflow) guarda capturas en escritorio y teléfono.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'

const move = (date: string, pctChange: number, narrative: string | null = null) => ({
  date,
  pctChange,
  direction: pctChange >= 0 ? 'up' : 'down',
  narrative,
  headlines: narrative
    ? [{ title: 'Titular de prueba', source: 'Fuente', link: 'https://example.com/nota' }]
    : [],
})

const ANALYSIS = {
  currency: 'USD',
  asOf: '2026-12-17',
  base: [],
  correlations: [],
  headlines: [],
  moves: [
    move('2025-04-15', -1.02),
    move('2025-07-01', 1.26),
    move('2026-01-26', 1.01),
    move(
      '2026-01-28',
      2.13,
      'La Fed mantuvo las tasas sin cambios y el dólar se fortaleció en la región.'
    ),
    move('2026-03-03', 1.27),
    move('2026-03-05', 1.68),
    move('2026-04-29', 1.05),
  ],
}

async function mockAnalysis(page: Page) {
  await page.route('**/api/analysis/USD', route => route.fulfill({ json: ANALYSIS }))
  await page.route('**/api/drivers', route => route.fulfill({ json: { drivers: [], series: [] } }))
}

test.describe('historico: saltos fuertes y zoom', () => {
  test.setTimeout(180_000)

  test('elegir un salto de la lista lo explica y acerca el gráfico; «Ver todo» vuelve', async ({
    page,
  }) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(String(e)))
    await mockAnalysis(page)
    await page.goto('/historico/brou/usd?period=24')

    const jumps = page.getByTestId('history-jumps')
    await expect(jumps).toBeVisible({ timeout: 90_000 })
    const chips = jumps.locator('.v-chip')
    await expect(chips.first()).toBeVisible()
    expect(await chips.count()).toBeGreaterThanOrEqual(5)
    // El más reciente primero.
    await expect(chips.first()).toContainText('29/04/2026')

    const reset = page.getByTestId('history-zoom-reset')
    await expect(reset).toBeHidden()

    await jumps.locator('.v-chip', { hasText: '28/01/2026' }).click()
    const detail = page.getByTestId('history-jump-detail')
    await expect(detail).toBeVisible()
    await expect(detail).toContainText('28/01/2026')
    await expect(detail).toContainText('La Fed mantuvo las tasas')
    await expect(detail.getByRole('link', { name: /Titular de prueba/ })).toBeVisible()
    // 24 meses son cientos de días: el gráfico se acercó a las semanas de ese salto.
    await expect(reset).toBeVisible()
    if (SHOTS) await page.screenshot({ path: 'test-results/historico-saltos/elegido-1280.png' })

    await reset.click()
    await expect(reset).toBeHidden()
    expect(errors).toEqual([])
  })

  test('la rueda acerca el gráfico, y sin zoom la rueda hacia abajo deja bajar la página', async ({
    page,
  }) => {
    await mockAnalysis(page)
    await page.goto('/historico/brou/usd?period=24')
    await expect(page.getByTestId('history-jumps')).toBeVisible({ timeout: 90_000 })
    const canvas = page.locator('.chart-container canvas').first()
    await canvas.scrollIntoViewIfNeeded()
    const box = (await canvas.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)

    const before = await page.evaluate(() => window.scrollY)
    await page.mouse.wheel(0, 300)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before)
    await expect(page.getByTestId('history-zoom-reset')).toBeHidden()

    await canvas.scrollIntoViewIfNeeded()
    const again = (await canvas.boundingBox())!
    await page.mouse.move(again.x + again.width / 2, again.y + again.height / 2)
    for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -200)
    await expect(page.getByTestId('history-zoom-reset')).toBeVisible()
  })

  test('en el teléfono la lista de saltos y su detalle entran sin deslizar de costado', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 })
    await mockAnalysis(page)
    await page.goto('/historico/brou/usd?period=24')
    const jumps = page.getByTestId('history-jumps')
    await expect(jumps).toBeVisible({ timeout: 90_000 })
    await jumps.locator('.v-chip', { hasText: '28/01/2026' }).click()
    await expect(page.getByTestId('history-jump-detail')).toBeVisible()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    )
    expect(overflow).toBeLessThanOrEqual(0)
    if (SHOTS) {
      await jumps.scrollIntoViewIfNeeded()
      await page.screenshot({ path: 'test-results/historico-saltos/telefono-360.png' })
    }
  })
})
