import { expect, test, type Page } from '@playwright/test'
import { nextBusinessDays, scenarioFan, seededRandom } from '../../utils/scenarioFan'

// /historico/<casa>/usd: la proyección de escenarios (botón apagado por defecto, abanico a
// continuación de la serie, eventos que se destildan, correcciones). `/api/scenarios` lee Mongo,
// que el CI no tiene: se contesta con un escenario armado con el mismo cálculo del job.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'

const random = seededRandom(11)
const returns = Array.from({ length: 500 }, () => Number(((random() - 0.5) * 0.008).toFixed(7)))
const asOf = '2026-12-16'
const horizonDates = nextBusinessDays(asOf, 63)
const events = [
  {
    id: '2027-01-13-ipc-eeuu',
    date: '2027-01-13',
    day: horizonDates.indexOf('2027-01-13') + 1,
    title: 'El IPC de EE.UU. sale más alto de lo esperado',
    probability: 0.25,
    impactPct: 0.5,
    requestedImpactPct: null,
    rationale: 'El consenso espera una inflación estable.',
    sources: [{ title: 'Calendario BLS', link: 'https://www.bls.gov/schedule/' }],
  },
  {
    id: '2027-01-27-fed-sube',
    date: '2027-01-27',
    day: horizonDates.indexOf('2027-01-27') + 1,
    title: 'La Fed sube la tasa cuando se espera que la mantenga',
    probability: 0.08,
    impactPct: 1.99,
    requestedImpactPct: 3,
    rationale: 'Los futuros descuentan una pausa.',
    sources: [
      { title: 'Fed', link: 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm' },
    ],
  },
]
const params = { paths: 2000, block: 10, seed: 20261217 }
const fanEvents = events.map(e => ({
  id: e.id,
  day: e.day,
  probability: e.probability,
  impactPct: e.impactPct,
}))

const SCENARIO = {
  currency: 'USD',
  date: '2026-12-17',
  asOf,
  anchor: 41.76,
  horizonDates,
  returns,
  base: scenarioFan({ returns, horizon: 63, ...params }),
  mixed: scenarioFan({ returns, horizon: 63, events: fanEvents, ...params }),
  events,
  rejectedEvents: 1,
  impactCapPct: 1.99,
  params,
  calibration: {
    backtest: [
      { lag: 5, n: 80, coverage80: 0.787, coverage50: 0.525 },
      { lag: 21, n: 80, coverage80: 0.775, coverage50: 0.613 },
      { lag: 63, n: 80, coverage80: 0.713, coverage50: 0.425 },
    ],
    live: [],
  },
  corrections: [
    {
      forecastDate: '2026-11-03',
      lag: 21,
      date: '2026-12-02',
      actual: 42.4,
      expected: 41.2,
      p10: 40.6,
      p90: 41.9,
      band: 'above-p90',
      deviationPct: 2.91,
      summary: '',
      drivers: [{ key: 'brl', changePct: 3.1 }],
      moves: [{ date: '2026-11-20', pctChange: 1.4, narrative: null }],
      events: [
        {
          id: 'x',
          title: 'El BCU baja la tasa',
          date: '2026-11-12',
          probability: 0.2,
          outcome: 'happened',
        },
      ],
    },
  ],
}

async function mockApis(page: Page) {
  await page.route('**/api/scenarios/USD', route => route.fulfill({ json: SCENARIO }))
  await page.route('**/api/analysis/USD', route =>
    route.fulfill({
      json: { currency: 'USD', asOf, base: [], correlations: [], headlines: [], moves: [] },
    })
  )
  await page.route('**/api/drivers', route => route.fulfill({ json: { drivers: [], series: [] } }))
}

test.describe('historico: proyección de escenarios', () => {
  test.setTimeout(180_000)

  test('apagada por defecto; al prenderla dibuja eventos, calibración y correcciones', async ({
    page,
  }) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(String(e)))
    let fetched = 0
    await mockApis(page)
    page.on('request', r => {
      if (r.url().includes('/api/scenarios/')) fetched++
    })
    await page.goto('/historico/brou/usd?period=24')

    const toggle = page.getByTestId('scenario-toggle')
    await expect(toggle).toBeVisible({ timeout: 90_000 })
    await expect(page.getByTestId('scenario-body')).toBeHidden()
    expect(fetched).toBe(0)

    await toggle.locator('input').check()
    const body = page.getByTestId('scenario-body')
    await expect(body).toBeVisible()
    await expect(body).toContainText('79 %')
    const list = page.getByTestId('scenario-events')
    await expect(list.locator('li')).toHaveCount(2)
    await expect(list).toContainText('La Fed sube la tasa')
    await expect(list).toContainText('se acotó')
    await expect(page.getByTestId('scenario-corrections')).toContainText('ocurrió')
    // El gráfico se acercó a los últimos meses y el horizonte.
    await expect(page.getByTestId('history-zoom-reset')).toBeVisible()
    if (SHOTS) {
      await page.waitForTimeout(400)
      await page.locator('.chart-container').scrollIntoViewIfNeeded()
      await page.screenshot({ path: 'test-results/historico-escenarios/prendida-1280.png' })
      await body.scrollIntoViewIfNeeded()
      await page.screenshot({ path: 'test-results/historico-escenarios/panel-1280.png' })
    }

    // Destildar un evento recalcula en el navegador, sin volver a pedir.
    await list.locator('li').first().locator('input').uncheck()
    await expect(list.locator('li').first().locator('input')).not.toBeChecked()
    expect(fetched).toBe(1)
    expect(errors).toEqual([])
  })

  test('en un teléfono el panel entra sin desbordar', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 })
    await mockApis(page)
    await page.goto('/historico/brou/usd?period=24')
    const toggle = page.getByTestId('scenario-toggle')
    await expect(toggle).toBeVisible({ timeout: 90_000 })
    await toggle.locator('input').check()
    await expect(page.getByTestId('scenario-body')).toBeVisible()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    )
    expect(overflow).toBeLessThanOrEqual(1)
    if (SHOTS) {
      await page.locator('.chart-container').scrollIntoViewIfNeeded()
      await page.waitForTimeout(400)
      await page.screenshot({ path: 'test-results/historico-escenarios/telefono-360.png' })
    }
  })
})
