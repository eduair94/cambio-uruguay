import { expect, test, type Page } from '@playwright/test'
import type { DesarmaderoEntry, DesarmaderosPayload } from '../../utils/desarmaderos'

// The car breakers directory (/desarmaderos-de-autos-uruguay) with a mocked API: the CI has no
// database, so the page is reached with a client navigation. It checks that nothing scrolls sideways,
// that the filters work and live in the URL, and that a phone is only asked for on tap. With
// `TABLE_AUDIT_SHOTS=1` (the `shots` input of the e2e workflow) every width is captured.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const PATH = '/desarmaderos-de-autos-uruguay'

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const PLACES: Array<Pick<DesarmaderoEntry, 'department' | 'locality' | 'barrio' | 'address'>> = [
  {
    department: 'Montevideo',
    locality: 'Montevideo',
    barrio: 'Villa García, Manga Rural',
    address: 'Ruta 8-Brig. Gral. Juan A. Lavalleja 11342',
  },
  {
    department: 'Canelones',
    locality: 'Ciudad de la Costa',
    barrio: null,
    address: 'manzana 23 solar 13 esquina Belén, Rio Rodano',
  },
  { department: 'Maldonado', locality: 'Maldonado', barrio: null, address: null },
]
const entries: DesarmaderoEntry[] = Array.from({ length: 30 }, (_, index) => ({
  placeId: `ChIJ-e2e-lugar-${String(index).padStart(3, '0')}`,
  name:
    index === 0
      ? 'Autopartes Gil'
      : index === 1
        ? 'Desarmadero y casa de repuestos usados Los Hermanos'
        : `${index % 2 ? 'Desarmadero' : 'Autopartes'} de prueba ${index}`,
  kind: index % 2 ? 'desarmadero' : 'autopartes',
  ...PLACES[index % 3]!,
  rating: index % 5 === 4 ? null : { value: 4.5 - (index % 4) * 0.4, count: 1175 - index * 39 },
  firstSeen: '2026-12-22',
  lastSeen: index === 3 ? '2026-12-08' : '2026-12-22',
}))
const payload: DesarmaderosPayload = { readAt: '2026-12-22', entries }

async function open(page: Page, query = '', theme: 'light' | 'dark' = 'light') {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route(
    url => url.pathname === '/api/desarmaderos',
    route => route.fulfill({ json: payload })
  )
  await page.route(
    url => url.pathname.startsWith('/api/desarmaderos/contacto/'),
    route =>
      route.fulfill({
        json: {
          ok: true,
          phone: '2200 0000',
          internationalPhone: '+598 2200 0000',
          website: 'https://ejemplo.com.uy/',
          mapsUrl: null,
        },
      })
  )
  await page.goto('/acerca', { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await expect(async () => {
    const ready = await page.evaluate(() =>
      Boolean(
        (document.querySelector('#__nuxt') as unknown as { __vue_app__?: unknown })?.__vue_app__
      )
    )
    expect(ready).toBe(true)
  }).toPass({ timeout: 60_000 })
  await page.evaluate(
    to =>
      (
        document.querySelector('#__nuxt') as unknown as {
          __vue_app__: { config: { globalProperties: { $router: { push(to: string): unknown } } } }
        }
      ).__vue_app__.config.globalProperties.$router.push(to),
    `${PATH}${query}`
  )
  await expect(page.locator('h1')).toContainText('Desarmaderos de autos en Uruguay', {
    timeout: 30_000,
  })
}

async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const wide = [...document.querySelectorAll('.dz-card, .dz-card *, .cu-row, h1, h2')]
      .filter(node => node.getBoundingClientRect().right > width + 1)
      .map(node => node.className || node.tagName)
    return { page: document.documentElement.scrollWidth - width, wide }
  })
  expect(overflow.wide).toEqual([])
  expect(overflow.page).toBeLessThanOrEqual(1)
}

async function shot(page: Page, name: string, fullPage = false) {
  if (!SHOTS) return
  await page.waitForTimeout(400)
  await page.screenshot({
    path: `test-results/desarmaderos/${name}.png`,
    animations: 'disabled',
    fullPage,
  })
}

for (const theme of ['light', 'dark'] as const) {
  for (const width of [360, 740, 1440]) {
    test(`fits at ${width} px (${theme})`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 960 ? 800 : 900 })
      await open(page, '', theme)
      await expect(page.getByTestId('desarmadero-card')).toHaveCount(24)
      await expectNoSideScroll(page)
      await shot(page, `arriba-${width}-${theme}`)

      const first = page.getByTestId('desarmadero-card').first()
      await expect(first.getByRole('link', { name: 'Ver sus piezas publicadas' })).toBeVisible()
      const phone = first.getByRole('button', { name: 'Ver teléfono' })
      const label = await phone.locator('.v-btn__content').boundingBox()
      expect(label!.height).toBeLessThan(30)
      await phone.click()
      await expect(first.getByRole('link', { name: '2200 0000' })).toHaveAttribute(
        'href',
        'tel:+59822000000'
      )
      await page.getByTestId('desarmaderos-more').click()
      await expect(page.getByTestId('desarmadero-card')).toHaveCount(30)
      await expectNoSideScroll(page)
      await shot(page, `completa-${width}-${theme}`, true)
    })
  }
}

test('the filters take several values and live in the URL', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page)
  await expect(page.getByTestId('desarmaderos-count')).toContainText('30')
  await page
    .locator('.dz-filters')
    .getByTestId('desarmaderos-departamento')
    .locator('.v-field')
    .click()
  await page.getByRole('option', { name: /^Canelones/ }).click()
  await page.getByRole('option', { name: /^Maldonado/ }).click()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/departamento=canelones(,|%2C)maldonado/)
  await expect(page.getByTestId('desarmaderos-count')).toContainText('20')
})

test('the phone filters are a drawer, and an empty search says so', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page)
  await page.getByTestId('car-filters-trigger').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByTestId('desarmaderos-departamento')).toBeVisible()
  await shot(page, 'filtros-360-light')
  await dialog.getByTestId('desarmaderos-q').getByRole('textbox').fill('nadaquever')
  await dialog.getByTestId('car-filters-apply').click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('Ningún negocio con estos filtros')).toBeVisible()
  await expectNoSideScroll(page)
})

// On a phone the list of a field is a popup (pickers/). The page writes the URL with every choice,
// while the popup is still open: the choices have to survive its closing.
test('a phone picks several values in a popup, and the URL keeps them', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page)
  await page.getByTestId('car-filters-trigger').click()
  await page.getByTestId('car-mobile-filters-dialog').waitFor()
  await page
    .getByTestId('car-mobile-filters-dialog')
    .getByTestId('desarmaderos-departamento')
    .locator('.v-field')
    .click()
  const picker = page.locator('.v-overlay--active > .cu-picker')
  await picker.getByRole('option', { name: /^Canelones/ }).click()
  await expect(page).toHaveURL(/departamento=canelones/)
  await picker.getByRole('option', { name: /^Maldonado/ }).click()
  await shot(page, 'departamento-popup-360-light')
  await picker.getByRole('button', { name: 'Listo' }).click()
  await expect(picker).toHaveCount(0)
  await page.getByTestId('car-filters-apply').click()
  await expect(page.getByTestId('car-filters-apply')).toBeHidden()
  await expect(page).toHaveURL(/departamento=canelones(,|%2C)maldonado/)
  await expect(page.getByTestId('desarmaderos-count')).toContainText('20')

  await page.getByTestId('car-sort-trigger').click()
  await shot(page, 'orden-popup-360-light')
  await picker.getByTestId('car-sort-menu').getByText('Por nombre').click()
  await expect(picker).toHaveCount(0)
  await expect(page).toHaveURL(/orden=nombre/)
  await expect(page.getByTestId('car-sort-trigger')).toContainText('Por nombre')
})

// Without CloseWatcher (Safari, Firefox) Back is a navigation: the popup cancels it and closes.
test('Back closes the popup and stays on the page in a browser without CloseWatcher', async ({
  page,
}) => {
  await page.addInitScript(() => Reflect.deleteProperty(window, 'CloseWatcher'))
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page)
  await page.getByTestId('car-sort-trigger').click()
  const picker = page.locator('.v-overlay--active > .cu-picker')
  await expect(picker).toBeVisible()
  await page.evaluate(() => window.history.back())
  await expect(picker).toHaveCount(0)
  await expect(page).toHaveURL(new RegExp(PATH))
  await expect(page.locator('h1')).toContainText('Desarmaderos de autos en Uruguay')
  await page.evaluate(() => window.history.back())
  await expect(page).toHaveURL(/\/acerca$/)
})

test('the deregistration guide opens and its table fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/guias/dar-de-baja-un-vehiculo-uruguay', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('h1')).toContainText('Dar de baja un vehículo')
  const over = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  )
  expect(over).toBeLessThanOrEqual(1)
  await shot(page, 'guia-360-light', true)
})
