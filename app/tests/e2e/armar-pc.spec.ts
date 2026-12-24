import { expect, test, type Page } from '@playwright/test'
import { pcBuilderAnswer, pcBuilderQuery } from '../../utils/pcBuilder'
import { pcImportRows } from '../../utils/pcImport'
import { pcOffersAnswer, pcOffersQuery } from '../../utils/pcOffers'
import {
  PC_FIXTURE_ANALYSIS,
  PC_FIXTURE_DAY,
  PC_FIXTURE_GRID,
  PC_FIXTURE_OFFERS,
  PC_FIXTURE_US,
} from '../fixtures/pcParts'

// The PC builder, the parts directory and the analysis. CI has no database, so the pages are reached
// by client navigation from the used computers directory and their API is answered here with the SAME
// functions the routes use, over an invented market. With `TABLE_AUDIT_SHOTS=1` (the `shots` input
// of the e2e workflow) every width is captured.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const ARMED = [
  {
    slug: 'pc-gamer-ryzen-5',
    title: 'PC Gamer Ryzen 5 3600 con RTX 2060, 16 GB de RAM y gabinete RGB, impecable',
    image: null,
    price: 850,
    currency: 'USD' as const,
    priceUsd: 850,
    score: 49,
    specs: ['Ryzen 5 3600', 'RTX 2060', '16 GB'],
  },
]

async function open(page: Page, theme: 'light' | 'dark' = 'light') {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  // From 2027-02-01 the VAT exemption needs a registered seller, and the sums change.
  // The clock keeps running: with a frozen one Vue drops the clicks that bubble to a handler attached
  // at that same instant.
  await page.addInitScript(
    shift => {
      const RealDate = Date
      globalThis.Date = class extends RealDate {
        constructor(...args: [] | [number | string | Date]) {
          super(...((args.length ? args : [RealDate.now() + shift]) as [number]))
        }

        static override now() {
          return RealDate.now() + shift
        }
      } as DateConstructor
    },
    Date.parse('2026-12-24T15:00:00Z') - Date.now()
  )
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route('**/api/computadoras/armar*', route => {
    const query = Object.fromEntries(new URL(route.request().url()).searchParams)
    const answer = pcBuilderAnswer(
      PC_FIXTURE_OFFERS,
      PC_FIXTURE_GRID,
      pcBuilderQuery(query),
      PC_FIXTURE_US
    )
    return route.fulfill({ json: { ...answer, armed: answer.slots ? ARMED : [] } })
  })
  await page.route('**/api/computadoras/ofertas*', route => {
    const { para = '', ...query } = Object.fromEntries(new URL(route.request().url()).searchParams)
    return route.fulfill({
      json: pcOffersAnswer(
        PC_FIXTURE_OFFERS,
        PC_FIXTURE_DAY,
        pcOffersQuery(query),
        para.split(',').filter(Boolean)
      ),
    })
  })
  await page.route('**/api/computadoras/analisis*', route =>
    route.fulfill({
      json: {
        status: 'ok',
        analysis: PC_FIXTURE_ANALYSIS,
        abroad: pcImportRows(PC_FIXTURE_US, PC_FIXTURE_OFFERS),
      },
    })
  )
  await page.goto('/computadoras-usadas-uruguay', {
    waitUntil: 'domcontentloaded',
    timeout: 90_000,
  })
  await expect(async () => {
    await page.getByTestId('pc-ctas').getByRole('link', { name: 'Armar una PC' }).click()
    await expect(page).toHaveURL(/\/armar-pc-uruguay$/, { timeout: 5_000 })
  }).toPass({ timeout: 60_000 })
  await expect(page.locator('h1')).toContainText('Armar una PC')
  await expect(page.getByTestId('pc-total')).toContainText('970')
}

const total = (page: Page) => page.getByTestId('pc-total')

async function goNext(page: Page, name: string, path: RegExp) {
  await page.getByRole('link', { name }).last().click()
  await expect(page).toHaveURL(path)
}

async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const wide = [...document.querySelectorAll('main article, main table, main h1, main h2')]
      .filter(node => node.getBoundingClientRect().right > width + 1)
      .map(node => node.className || node.tagName)
    const sliding = [...document.querySelectorAll('main .v-table__wrapper')].filter(
      node => node.scrollWidth > node.clientWidth + 1
    ).length
    return { page: document.documentElement.scrollWidth - width, wide, sliding }
  })
  expect(overflow.wide).toEqual([])
  expect(overflow.sliding).toBe(0)
  expect(overflow.page).toBeLessThanOrEqual(1)
}

async function shotPanel(page: Page, name: string) {
  if (!SHOTS) return
  await page.waitForTimeout(400)
  await page
    .locator('#traer')
    .screenshot({ path: `test-results/armar-pc/${name}.png`, animations: 'disabled' })
}
async function shot(page: Page, name: string, fullPage = false) {
  if (!SHOTS) return
  await page.waitForTimeout(400)
  await page.screenshot({
    path: `test-results/armar-pc/${name}.png`,
    animations: 'disabled',
    fullPage,
  })
}

for (const [width, theme] of [
  [360, 'light'],
  [360, 'dark'],
  [740, 'light'],
  [1440, 'light'],
  [1440, 'dark'],
] as const) {
  test(`the three pages fit at ${width} px (${theme})`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 960 ? 800 : 900 })
    await open(page, theme)
    await expectNoSideScroll(page)
    await shot(page, `armar-${width}-${theme}`)
    await shot(page, `armar-completa-${width}-${theme}`, true)
    await goNext(page, 'Todas las piezas publicadas hoy', /\/componentes-pc-uruguay$/)
    await expect(page.getByTestId('pc-offers-count')).toContainText('20 avisos')
    await expectNoSideScroll(page)
    await shot(page, `componentes-${width}-${theme}`, true)
    await page.goBack()
    await goNext(page, '¿Conviene armarla o comprarla armada?', /\/analisis-computadoras-uruguay$/)
    await expect(page.getByText('Lo que dicen los datos hoy')).toBeVisible()
    await expectNoSideScroll(page)
    await shot(page, `analisis-${width}-${theme}`, true)
  })
}

test('another use, another mode and «too little money» are other addresses', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page)
  await page.getByTestId('pc-modo-nuevo').click()
  await expect(page).toHaveURL(/modo=nuevo/)
  await expect(total(page)).toContainText('815')
  await page.getByTestId('pc-uso-oficina').click()
  await expect(page).toHaveURL(/uso=oficina/)
  const slider = page.getByTestId('pc-presupuesto').getByRole('slider')
  await slider.focus()
  await page.keyboard.press('Home')
  await expect(page).toHaveURL(/presupuesto=300/)
  const short = page.getByTestId('pc-no-alcanza')
  await expect(short).toContainText('no se arma una PC completa')
  await shot(page, 'no-alcanza-1440')
  await short.getByRole('button').click()
  await expect(total(page)).toContainText('815')
  await page.goBack()
  await expect(short).toBeVisible()
})

for (const width of [360, 1440]) {
  test(`changing a part and marking another as owned (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await open(page)
    await page
      .getByTestId('pc-slot-gpu')
      .getByRole('button', { name: /^Cambiar/ })
      .click()
    const picker = page.getByTestId('pc-picker')
    await expect(picker.getByText('NVIDIA RTX 3060 12 GB').first()).toBeVisible()
    await shot(page, `cambiar-${width}`)
    await picker
      .getByRole('listitem')
      .filter({ hasText: 'RTX 3060' })
      .getByRole('button', { name: /^Elegir/ })
      .click()
    await expect(picker).toBeHidden()
    await expect(page).toHaveURL(/piezas=/)
    await expect(total(page)).toContainText('800')
    await expect(page.getByRole('heading', { name: 'Tu armado' })).toBeVisible()

    await page
      .getByTestId('pc-slot-case')
      .getByRole('button', { name: /^Ya la tengo/ })
      .click()
    await expect(page).toHaveURL(/tengo=case/)
    await expect(total(page)).toContainText('755')
    await expectNoSideScroll(page)
    await shot(page, `propio-${width}`, true)

    await page.getByRole('button', { name: 'Volver al armado sugerido' }).click()
    await expect(total(page)).toContainText('970')
  })
}

test('a shared build that does not work says why and how to fix it', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page)
  // The address someone shared, opened inside the running app: CI's server has no data.
  await page.evaluate(
    path =>
      (
        document.querySelector('#__nuxt') as unknown as {
          __vue_app__: { config: { globalProperties: { $router: { push(to: string): unknown } } } }
        }
      ).__vue_app__.config.globalProperties.$router.push(path),
    '/armar-pc-uruguay?piezas=zonic-cpu-5600,zonic-mother-b650,zonic-ram-ddr4,zonic-gpu-4060,zonic-ssd-1tb,zonic-psu-450,zonic-case'
  )
  await expect(page.getByTestId('pc-issue-cpu-board')).toContainText('no entra')
  await expect(page.getByTestId('pc-issue-gpu-psu')).toContainText('550 W')
  await expectNoSideScroll(page)
  await shot(page, 'no-entra-360', true)
  await page.getByTestId('pc-issue-gpu-psu').getByRole('button').click()
  await expect(page.getByTestId('pc-picker')).toContainText('Fuente 650 W')
  await expect(page.getByTestId('pc-picker')).not.toContainText('Fuente 450 W')
})

test('the parts directory filters by several values and takes them back', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page)
  await goNext(page, 'Todas las piezas publicadas hoy', /\/componentes-pc-uruguay$/)
  await page.getByTestId('pc-offers-pieza').locator('.v-field').click()
  await page.getByRole('option', { name: /^Placas de video/ }).click()
  await page.getByRole('option', { name: /^Memorias RAM/ }).click()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/pieza=ram(,|%2C)gpu|pieza=gpu(,|%2C)ram/)
  await expect(page.getByTestId('pc-offers-count')).toContainText('7 avisos')
  await shot(page, 'componentes-filtros-1440')
})

test('parts brought from the US change the total, and Back undoes it', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page)
  await expect(page.getByTestId('pc-import-hint')).toContainText('EE.UU.')
  await page.getByTestId('pc-import-plan').click()
  await expect(page).toHaveURL(/traer=cpu(,|%2C)gpu(,|%2C)storage/)
  // Two purchases: the small parts tax free, the card on its own paying VAT.
  await expect(total(page)).toContainText('807')
  await expect(page.getByTestId('pc-slot-gpu')).toContainText('ItsWorthMore')
  const steps = page.getByTestId('pc-import-steps')
  await expect(steps).toContainText('Compra 2')
  await expect(steps).toContainText('No paga impuestos en Uruguay')
  await expect(steps).toContainText('entran las de hasta US$ 200. Cuentan')
  await expect(steps).toContainText(
    'te quedan 1 envío. En facturas todavía podés sumar US$ 351. El cupo'
  )
  await expectNoSideScroll(page)
  await shotPanel(page, 'traer-360')
  await page.goBack()
  await expect(total(page)).toContainText('970')
})

test('the reader decides on used parts, the shop and the allowance left', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'dark')
  await page.getByTestId('pc-import-plan').click()
  await expect(total(page)).toContainText('807')
  await shotPanel(page, 'traer-1440-dark')

  await page.getByLabel(/Contar usados y reacondicionados/).click()
  await expect(page).toHaveURL(/usadas=no/)
  await expect(page.getByTestId('pc-slot-gpu')).not.toContainText('ItsWorthMore')
  await page.getByLabel(/Contar usados y reacondicionados/).click()
  await expect(page).not.toHaveURL(/usadas=/)

  await page.getByTestId('pc-tienda-cpu').locator('.v-field').click()
  await page.getByRole('option', { name: /Usado en eBay/ }).click()
  await expect(page).toHaveURL(/tiendas=cpu(:|%3A)ebay-used/)
  await expect(page.getByTestId('pc-slot-cpu')).toContainText('Usado en eBay')

  await page.getByTestId('pc-import-envios').locator('.v-field').click()
  await page.getByRole('option', { name: '3', exact: true }).click()
  await expect(page).toHaveURL(/envios=3/)
  await expect(page.getByTestId('pc-import-steps')).toContainText('Sin franquicia, paga')
  await expect(page.getByTestId('pc-import-steps')).toContainText('Ya no te quedan envíos')
  await shotPanel(page, 'traer-sin-cupo-1440-dark')
})

test('importing reads well on a tablet', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 900 })
  await open(page)
  await page.getByTestId('pc-import-plan').click()
  await expect(total(page)).toContainText('807')
  await expectNoSideScroll(page)
  await shotPanel(page, 'traer-740')
})

// The assistant with a simulated provider: nobody's quota is spent, and the parts it picks go through
// the same functions as the page.
const asks = (name: string, args: object) => ({
  message: {
    role: 'assistant',
    content: '',
    tool_calls: [
      {
        id: `${name}-1`,
        type: 'function',
        function: { name, arguments: JSON.stringify(args) },
      },
    ],
  },
})
const says = (content: string) => ({ message: { role: 'assistant', content } })

for (const [width, height, theme] of [
  [360, 740, 'light'],
  [740, 900, 'dark'],
  [1440, 900, 'light'],
  [1440, 900, 'dark'],
] as const) {
  test(`the assistant picks the parts beside the build (${width} px, ${theme})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await page.addInitScript(
      replies => {
        const queue = [...replies]
        ;(window as unknown as { puter: unknown }).puter = {
          auth: {
            isSignedIn: () => true,
            signIn: async () => ({ username: 'prueba' }),
            getUser: async () => ({ username: 'prueba' }),
            signOut: () => {},
          },
          ai: { chat: async () => queue.shift() ?? new Promise(() => {}) },
        }
      },
      [
        asks('pc_build_suggest', { uso: 'juegos', presupuesto: 800, moneda: 'USD' }),
        asks('pc_search_parts', { pieza: 'gpu', texto: 'rtx 3060' }),
        asks('pc_pick_parts', { ofertas: ['fb-gpu-3060'] }),
        says(
          'Te armé una PC para juegos y cambié la placa por una **RTX 3060 de 12 GB** usada, que tiene más memoria y sigue recibiendo drivers. Entra en los US$ 800. Pedile al vendedor diez minutos de un juego antes de pagar.'
        ),
      ]
    )
    await page.route('https://mcp.cambio-uruguay.com/**', async route => {
      const { id, method } = route.request().postDataJSON()
      const result = method === 'initialize' ? { instructions: 'Buscá.' } : { tools: [] }
      await route.fulfill({ json: { jsonrpc: '2.0', id, result } })
    })
    await open(page, theme)
    await shot(page, `burbuja-${width}-${theme}`)
    const bubble = page.getByTestId('assistant-bubble')
    await bubble.click()
    const panel = page.getByTestId('assistant-panel')
    const box = panel.getByLabel('Contale qué buscás')
    await expect(box).toBeVisible()
    await expectNoSideScroll(page)
    await shot(page, `asistente-${width}-${theme}`)
    await box.fill('Una PC para juegos con US$ 800 y una placa con más memoria')
    await box.press('Enter')
    await expect(panel.locator('.answer')).toContainText('RTX 3060')
    await expect(page).toHaveURL(/presupuesto=800/)
    await expect(page).toHaveURL(/piezas=/)
    await expect(page.getByTestId('pc-live')).toContainText('NVIDIA RTX 3060')
    await expect(page.getByTestId('pc-live')).toContainText('800')
    // The panel is inside the window and the page did not grow sideways.
    const frame = (await panel.boundingBox())!
    expect(frame.x).toBeGreaterThanOrEqual(0)
    expect(frame.x + frame.width).toBeLessThanOrEqual(width)
    expect(frame.y + frame.height).toBeLessThanOrEqual(height)
    await expectNoSideScroll(page)
    // What it changed is seen in the tower, which the page brings into view above the panel.
    const tower = page.getByTestId('pc-tower')
    await expect(tower).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
    await expect
      .poll(async () => {
        const drawing = (await tower.boundingBox())!
        const free = width >= 960 ? height : (await panel.boundingBox())!.y
        return drawing.y >= 64 && drawing.y + drawing.height <= free
      })
      .toBe(true)
    // The end of the smooth scroll, and one frame of the drawing at its new size.
    await page.waitForTimeout(800)
    await shot(page, `asistente-respuesta-${width}-${theme}`)
    // Closing keeps the conversation, and gives the focus back to the button that opened it.
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    await expect(bubble).toBeFocused()
    await expect(total(page)).toContainText('800')
    await bubble.click()
    await expect(panel.locator('.answer')).toContainText('RTX 3060')
    // Back undoes the last thing it did, and the chat stays open.
    await page.goBack()
    await expect(page).not.toHaveURL(/piezas=/)
    await expect(page.getByTestId('pc-live')).toContainText('670')
    await expect(panel).toBeVisible()
  })
}

test('the tower draws the parts and opens the one that is touched', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page)
  const tower = page.getByTestId('pc-tower')
  await tower.scrollIntoViewIfNeeded()
  await expect(tower).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  await shot(page, 'torre-1440')
  const list = page.getByRole('region', { name: 'Dónde va cada pieza' })
  await list.getByRole('button', { name: 'Placa de video' }).click()
  await expect(list).toContainText('RTX 4060')
  await list.getByRole('button', { name: 'Separar piezas' }).click()
  await shot(page, 'torre-separada-1440')
  await list.getByRole('button', { name: 'Cambiar', exact: true }).click()
  await expect(page.getByTestId('pc-picker')).toBeVisible()
})
