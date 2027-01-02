import { expect, test, type Locator, type Page } from '@playwright/test'
import { waitForHydration } from './support/hydration'

// En el teléfono, todo campo con lista abre un popup como el `<select>` del sistema (pickers/,
// composables/usePhonePopup.ts). Páginas cuyos datos viajan en el bundle: el CI no tiene base.
// Con TABLE_AUDIT_SHOTS=1 (la entrada `shots` del flujo e2e) guarda una captura de cada estado.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const SELECT_PAGE = '/que-auto-comprar-uruguay'
const SEARCH_PAGE = '/derechos-consumidor-compras-online'
const FREE_TEXT_PAGE = '/hacer-curriculum-uruguay'
const TABLE_PAGE = '/mcp-ine-uruguay'

test.setTimeout(90_000)
test.use({
  viewport: { width: 360, height: 740 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 2,
  serviceWorkers: 'block',
  locale: 'es-UY',
})

async function open(page: Page, path: string, theme: 'light' | 'dark' = 'light') {
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.goto(path)
  await waitForHydration(page)
}
const field = (page: Page, label: string) =>
  page
    .locator('.v-select, .v-autocomplete, .v-combobox')
    .filter({ has: page.getByRole('combobox', { name: label }) })
    .first()
const popup = (page: Page) => page.locator('.v-overlay--active > .cu-picker')

async function tapField(page: Page, label: string) {
  const control = field(page, label).locator('.v-field')
  await control.evaluate(element => element.scrollIntoView({ block: 'center' }))
  await control.tap()
  await expect(popup(page)).toBeVisible()
  await settled(popup(page))
}
const settled = (box: Locator) =>
  box.evaluate(element =>
    // La barra de carga de un campo gira sin fin aunque no se vea.
    Promise.allSettled(
      element
        .getAnimations({ subtree: true })
        .filter(a => Number.isFinite(a.effect?.getComputedTiming().endTime))
        .map(a => a.finished)
    ).then(() => undefined)
  )
async function shot(page: Page, name: string) {
  if (SHOTS) await page.screenshot({ path: `test-results/phone-picker/${name}.png` })
}
/** Entera dentro de la pantalla, con el mismo aire a los dos lados. */
async function expectInside(page: Page) {
  const box = (await popup(page).boundingBox())!
  const view = page.viewportSize()!
  expect(box.y).toBeGreaterThanOrEqual(8)
  expect(box.y + box.height).toBeLessThanOrEqual(view.height - 8)
  expect(Math.abs(box.x - (view.width - box.x - box.width))).toBeLessThanOrEqual(1)
}

for (const theme of ['light', 'dark'] as const)
  test(`un VSelect abre un popup centrado y elige con un toque (${theme})`, async ({ page }) => {
    await open(page, SELECT_PAGE, theme)
    const label = '¿Cuántos viajan habitualmente?'
    const control = field(page, label).locator('.v-field')
    await tapField(page, label)
    await expectInside(page)
    await expect(popup(page).getByRole('heading', { name: label })).toBeVisible()
    // El toque que lo abrió no elige ni lo cierra.
    await page.waitForTimeout(400)
    await expect(popup(page)).toBeVisible()
    await shot(page, `select-${theme}`)
    const options = popup(page).getByRole('option')
    for (const box of await options.evaluateAll(rows => rows.map(row => row.clientHeight)))
      expect(box).toBeGreaterThanOrEqual(48)
    const chosen = ((await options.last().textContent()) ?? '').trim()
    const before = (await control.boundingBox())!
    await options.last().tap()
    await expect(popup(page)).toHaveCount(0)
    await expect(control).toContainText(chosen)
    expect((await control.boundingBox())!.width).toBe(before.width)
  })

test('el velo, la cruz y Atrás lo cierran sin salir de la página', async ({ page }) => {
  // En Android, Atrás avisa a `CloseWatcher`; Playwright no tiene ese botón y se lo pide al objeto.
  await page.addInitScript(() => {
    const scope = window as any
    const Native = scope.CloseWatcher
    scope.CloseWatcher = class extends Native {
      constructor() {
        super()
        scope.backButton = this
      }
    }
  })
  await open(page, SELECT_PAGE)
  const label = 'Caja'
  await tapField(page, label)
  await page.touchscreen.tap(180, 6)
  await expect(popup(page)).toHaveCount(0)
  await tapField(page, label)
  await popup(page).getByRole('button', { name: 'Cerrar' }).tap()
  await expect(popup(page)).toHaveCount(0)
  await tapField(page, label)
  await page.evaluate(() => (window as any).backButton.requestClose())
  await expect(popup(page)).toHaveCount(0)
  await expect(page).toHaveURL(new RegExp(SELECT_PAGE))
  await expect(page.locator('html')).not.toHaveClass(/v-overlay-scroll-blocked/)
})

for (const theme of ['light', 'dark'] as const)
  test(`un campo que busca trae el buscador adentro del popup (${theme})`, async ({ page }) => {
    await open(page, SEARCH_PAGE, theme)
    const label = 'Tipo de incidente'
    const input = page.getByRole('combobox', { name: label })
    await expect(input).toHaveAttribute('inputmode', 'none')
    const before = await input.inputValue()
    await tapField(page, label)
    await expectInside(page)
    const options = popup(page).getByRole('option')
    const all = await options.count()
    const height = (await popup(page).boundingBox())!.height
    await shot(page, `buscador-${theme}`)
    const word = ((await options.nth(1).textContent()) ?? '').trim()
    await popup(page).getByRole('textbox', { name: 'Buscar' }).fill(word)
    await expect.poll(() => options.count()).toBeLessThan(all)
    // La caja no cambia de alto mientras se escribe.
    expect((await popup(page).boundingBox())!.height).toBe(height)
    await settled(popup(page))
    await shot(page, `buscador-escrito-${theme}`)

    // Cerrado sin elegir, el campo conserva su valor y no la búsqueda.
    await popup(page).getByRole('button', { name: 'Cerrar' }).tap()
    await expect(popup(page)).toHaveCount(0)
    await expect(input).toHaveValue(before)

    await tapField(page, label)
    await popup(page).getByRole('textbox', { name: 'Buscar' }).fill(word)
    await options.filter({ hasText: word }).first().tap()
    await expect(popup(page)).toHaveCount(0)
    await expect(input).toHaveValue(word)
  })

test('un campo que acepta texto propio lo toma con «Listo»', async ({ page }) => {
  await open(page, FREE_TEXT_PAGE)
  await tapField(page, 'Puesto que buscás')
  await shot(page, 'texto-propio')
  await popup(page).getByRole('textbox', { name: 'Buscar' }).fill('Ayudante de relojero')
  await shot(page, 'texto-propio-escrito')
  await popup(page).getByRole('button', { name: 'Listo' }).tap()
  await expect(popup(page)).toHaveCount(0)
  await expect(page.getByRole('combobox', { name: 'Puesto que buscás' })).toHaveValue(
    'Ayudante de relojero'
  )
})

test('«Ordenado por» de una tabla apilada abre el mismo popup', async ({ page }) => {
  await open(page, TABLE_PAGE)
  const sort = page.locator('.v-data-table__td-sort-select .v-field').first()
  await sort.evaluate(element => element.scrollIntoView({ block: 'center' }))
  await sort.tap()
  await expect(popup(page)).toBeVisible()
  await settled(popup(page))
  await expectInside(page)
  await expect(popup(page)).toHaveAttribute('aria-label', /Ordenado por/)
  await shot(page, 'tabla-ordenar')
  await popup(page).getByRole('option').first().tap()
  await expect(popup(page)).toHaveCount(0)
})

test('el idioma se elige en el mismo popup', async ({ page }) => {
  await open(page, SELECT_PAGE)
  await page.locator('.lang-btn').first().tap()
  await expect(popup(page)).toBeVisible()
  await settled(popup(page))
  await expectInside(page)
  await shot(page, 'idioma')
  await popup(page).getByRole('link', { name: 'English' }).tap()
  await expect(page).toHaveURL(/\/en\//)
})

test.describe('en el escritorio', () => {
  test.use({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false })
  test('el menú sigue anclado a su campo', async ({ page }) => {
    await open(page, SELECT_PAGE)
    const control = field(page, 'Caja').locator('.v-field')
    await control.click()
    const menu = page.locator('.v-overlay--active > .v-select__content')
    await expect(menu).toBeVisible()
    await expect(page.locator('.cu-picker')).toHaveCount(0)
    await settled(menu)
    const [fieldBox, menuBox] = [(await control.boundingBox())!, (await menu.boundingBox())!]
    expect(Math.abs(fieldBox.x - menuBox.x)).toBeLessThanOrEqual(2)
    await shot(page, 'escritorio')
  })
})
