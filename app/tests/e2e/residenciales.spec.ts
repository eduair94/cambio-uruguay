import { expect, test, type Page } from '@playwright/test'
import {
  RESIDENCIALES_PATH,
  RESIDENCIAL_STATUSES,
  type ResidencialEntry,
  type ResidencialesDocument,
  residencialZone,
  residencialesList,
  residencialesNormalizeQuery,
} from '../../utils/residenciales'

// The care homes directory (/residenciales-para-adultos-mayores-uruguay) with a mocked API: the CI has no
// database, so the pages are reached with a client navigation. The mock answers with the same function the
// API uses, so a filter really filters. With `TABLE_AUDIT_SHOTS=1` every width is captured.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const PLACES: Array<Pick<ResidencialEntry, 'department' | 'locality' | 'area' | 'address'>> = [
  {
    department: 'Montevideo',
    locality: null,
    area: 'Prado, Nueva Savona',
    address: 'Av. Agraciada 3451 esquina Capurro',
  },
  {
    department: 'Canelones',
    locality: 'Ciudad de la Costa',
    area: 'Solymar',
    address: 'Av. Giannattasio km 23.500, manzana 23 solar 13',
  },
  { department: 'Salto', locality: 'Salto', area: null, address: null },
]
const entries: ResidencialEntry[] = Array.from({ length: 30 }, (_, index) => {
  const status = RESIDENCIAL_STATUSES[index % 4]!.id
  return {
    id: `e2e-${index}`,
    name: index
      ? `Residencial de prueba ${index}`
      : 'Hogar de Ancianos Sociedad de Beneficencia Nuestra Señora de Lourdes',
    status,
    ...PLACES[index % 3]!,
    phones: index % 5 === 4 ? [] : ['26047480', '099123456'],
    places: status === 'habilitado' ? 20 + index : null,
    registeredIn: status === 'registro' ? 2019 : null,
    socialCertificate: status === 'certificado-social' || index === 6,
    lastLicensed: status === 'estuvo-habilitado' ? '2026-01' : null,
  }
})
const document_: ResidencialesDocument = {
  readAt: '2026-12-26',
  editions: {
    licensed: '2026-06',
    licensedUrl: 'https://www.gub.uy/ministerio-salud-publica/',
    social: '2026-01-12',
    registry: '2024-07',
  },
  entries,
}

async function open(page: Page, path = RESIDENCIALES_PATH, theme: 'light' | 'dark' = 'light') {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route(
    url => url.pathname === '/api/residenciales',
    route => {
      const raw = Object.fromEntries(new URL(route.request().url()).searchParams)
      const zone = residencialZone(raw.zona)
      return route.fulfill({
        json: residencialesList(document_, zone, residencialesNormalizeQuery(zone, raw)),
      })
    }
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
    path
  )
  await expect(page.locator('h1')).toContainText('Residenciales para adultos mayores en', {
    timeout: 30_000,
  })
}

async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const wide = [...document.querySelectorAll('.rs-card, .rs-card *, .cu-row, h1, h2, td')]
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
    path: `test-results/residenciales/${name}.png`,
    animations: 'disabled',
    fullPage,
  })
}

for (const theme of ['light', 'dark'] as const) {
  for (const width of [360, 740, 1440]) {
    test(`fits at ${width} px (${theme})`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 960 ? 800 : 900 })
      await open(page, RESIDENCIALES_PATH, theme)
      await expect(page.getByTestId('residencial-card')).toHaveCount(24)
      const first = page.getByTestId('residencial-card').first()
      await expect(first).toContainText('Habilitado por el MSP')
      await expect(first.getByRole('link', { name: '2604 7480' })).toHaveAttribute(
        'href',
        'tel:+59826047480'
      )
      await expectNoSideScroll(page)
      await shot(page, `arriba-${width}-${theme}`)
      await shot(page, `completa-${width}-${theme}`, true)
    })
  }
}

test('the filters take several values, live in the URL and reach page 2', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page)
  await expect(page.getByTestId('residenciales-count')).toContainText('30')
  await page
    .locator('.rs-dir__filters')
    .getByTestId('residenciales-departamento')
    .locator('.v-field')
    .click()
  await page.getByRole('option', { name: /^Canelones/ }).click()
  await page.getByRole('option', { name: /^Salto/ }).click()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/departamento=canelones(,|%2C)salto/)
  await expect(page.getByTestId('residenciales-count')).toContainText('20')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
})

test('the phone filters are a drawer, and an empty search says so', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page)
  await page.getByTestId('car-filters-trigger').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByTestId('residenciales-estado')).toBeVisible()
  await shot(page, 'filtros-360-light')
  await dialog.getByTestId('car-filters-apply').click()
  await expect(dialog).toBeHidden()
  await page.getByTestId('residenciales-q').getByRole('textbox').fill('nadaquever')
  await expect(page.getByText('Ningún residencial con estos filtros')).toBeVisible()
  await expectNoSideScroll(page)
})

test('a zone page shows only its homes and links the other zones', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page, `${RESIDENCIALES_PATH}/ciudad-de-la-costa`)
  await expect(page.getByTestId('residenciales-count')).toContainText('10')
  await expect(page.getByTestId('residencial-card').first()).toContainText('Solymar')
  await expect(page.locator('meta[name="robots"]')).not.toHaveAttribute('content', /noindex/)
  await expectNoSideScroll(page)
  await shot(page, 'zona-360-light', true)
  await page.locator('#otras-zonas').getByRole('link', { name: 'Salto' }).click()
  await expect(page).toHaveURL(new RegExp(`${RESIDENCIALES_PATH}/salto$`))
  await expect(page.locator('h1')).toContainText('en Salto')
  await expect(page.getByTestId('residenciales-count')).toContainText('10')
})
