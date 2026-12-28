import { expect, test, type Page } from '@playwright/test'
import {
  RESIDENCIALES_PATH,
  RESIDENCIAL_STATUSES,
  type ResidencialEntry,
  type ResidencialesDocument,
  type ResidencialGoogleLive,
  residencialEntry,
  residencialFicha,
  residencialPath,
  residencialZone,
  residencialesList,
  residencialesMap,
  residencialesNormalizeQuery,
} from '../../utils/residenciales'

// The care homes directory (/residenciales-para-adultos-mayores-uruguay) with a mocked API: the CI has no
// database, so the pages are reached with a client navigation. The mock answers with the same function the
// API uses, so a filter really filters. With `TABLE_AUDIT_SHOTS=1` every width is captured.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

// A 1200×800 photo of a house front, so the gallery and the card thumbnail draw something.
const PHOTO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#9cc3e6"/><path d="M200 380 600 140l400 240v360H200z" fill="#e8d6b0"/><path d="M520 500h160v240H520z" fill="#7a4b2a"/></svg>')}`
const PLACES: Array<
  Pick<ResidencialEntry, 'department' | 'locality' | 'area' | 'address'> & {
    point: { lat: number; lng: number } | null
  }
> = [
  {
    department: 'Montevideo',
    locality: null,
    area: 'Prado, Nueva Savona',
    address: 'Av. Agraciada 3451 esquina Capurro',
    point: { lat: -34.866, lng: -56.198 },
  },
  {
    department: 'Canelones',
    locality: 'Ciudad de la Costa',
    area: 'Solymar',
    address: 'Av. Giannattasio km 23.500, manzana 23 solar 13',
    point: { lat: -34.82, lng: -55.95 },
  },
  { department: 'Salto', locality: 'Salto', area: null, address: null, point: null },
]
const SURVEYED: Partial<ResidencialEntry> = {
  google: { placeId: 'ChIJe2e', rating: 4.6, count: 38, closed: false, day: '2026-12-26' },
  website: 'https://www.residencialdeprueba.com.uy/',
  instagram: 'https://www.instagram.com/residencialdeprueba/',
  photos: [PHOTO, `${PHOTO}#2`, `${PHOTO}#3`],
  services: ['medico', 'enfermeria', 'jardin'],
}
const SITE = {
  readAt: '2026-12-26',
  services: [
    {
      key: 'medico',
      quote: 'Contamos con médico geriatra que visita a los residentes cada semana.',
    },
    { key: 'enfermeria', quote: 'Enfermería las 24 horas, los 365 días del año.' },
    { key: 'jardin', quote: 'Amplio jardín con parrillero.' },
  ],
}
const LIVE: ResidencialGoogleLive = {
  rating: 4.7,
  count: 39,
  url: 'https://maps.google.com/?cid=1',
  reviews: [
    {
      author: 'Persona de Prueba',
      authorUrl: 'https://www.google.com/maps/contrib/1',
      rating: 5,
      when: 'Hace 8 meses',
      text: 'Mi abuela estuvo muy bien cuidada.\nEl personal contesta siempre el teléfono.',
    },
  ],
  photos: [],
}
const entries: ResidencialEntry[] = Array.from({ length: 30 }, (_, index) => {
  const status = RESIDENCIAL_STATUSES[index % 4]!.id
  const { point, ...place } = PLACES[index % 3]!
  return residencialEntry({
    id: `e2e-${index}`,
    name: index
      ? `Residencial de prueba ${index}`
      : 'Hogar de Ancianos Sociedad de Beneficencia Nuestra Señora de Lourdes',
    status,
    ...place,
    slug: `prueba-${index}`,
    ...(point ? { lat: point.lat + index / 900, lng: point.lng - index / 700 } : {}),
    ...(index % 3 === 0 ? SURVEYED : {}),
    phones: index % 5 === 4 ? [] : ['26047480', '099123456'],
    places: status === 'habilitado' ? 20 + index : null,
    registeredIn: status === 'registro' ? 2019 : null,
    socialCertificate: status === 'certificado-social' || index === 6,
    lastLicensed: status === 'estuvo-habilitado' ? '2026-01' : null,
  })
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

async function open(
  page: Page,
  path = RESIDENCIALES_PATH,
  theme: 'light' | 'dark' = 'light',
  heading = 'Residenciales para adultos mayores en'
) {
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
  await page.route(
    url => url.pathname === '/api/residenciales/mapa',
    route => {
      const raw = Object.fromEntries(new URL(route.request().url()).searchParams)
      const zone = residencialZone(raw.zona)
      return route.fulfill({
        json: residencialesMap(document_, zone, residencialesNormalizeQuery(zone, raw)),
      })
    }
  )
  await page.route(
    url => url.pathname.startsWith('/api/residenciales/ficha/'),
    route => {
      const slug = new URL(route.request().url()).pathname.split('/').pop()!
      const found = entries.find(entry => entry.slug === slug)
      const ficha = residencialFicha(document_, slug, found?.website ? SITE : null)
      return ficha
        ? route.fulfill({ json: ficha })
        : route.fulfill({ status: 404, json: { statusCode: 404 } })
    }
  )
  await page.route(
    url => url.pathname.startsWith('/api/residenciales/google/'),
    route => route.fulfill({ json: LIVE })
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
  await expect(page.locator('h1')).toContainText(heading, { timeout: 30_000 })
}

async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const wide = [
      ...document.querySelectorAll(
        '.rs-card, .rs-card *, .cu-row, h1, h2, td, .rs-map > *, .rs-home__top *, .rs-google *'
      ),
    ]
      // The map clips its own markers and tiles.
      .filter(node => !node.closest('.leaflet-container'))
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
      await expect(page.locator('#precio .stat-tile')).toHaveCount(2)
      // On the phone the photo leads: above the name and as wide as the card. Wider, a thumbnail.
      const photo = (await first.getByTestId('residencial-card-photo').boundingBox())!
      const name = (await first.locator('h3').boundingBox())!
      const card = (await first.boundingBox())!
      if (width < 600) {
        expect(photo.y + photo.height).toBeLessThanOrEqual(name.y)
        expect(photo.width).toBeGreaterThanOrEqual(card.width - 3)
        expect(photo.height).toBeGreaterThan(200)
      } else {
        expect(photo.width).toBe(88)
      }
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
    .getByTestId('residenciales-filters')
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

for (const theme of ['light', 'dark'] as const) {
  for (const width of [360, 740, 1440]) {
    test(`a home page fits at ${width} px (${theme})`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 960 ? 800 : 900 })
      const [home] = entries
      await open(page, residencialPath(home!)!, theme, home!.name)
      const stage = page.getByTestId('residencial-gallery').locator('.dir-gallery__stage')
      await expect(stage).toBeVisible()
      // On the phone the photo goes from edge to edge and fills its frame, a portrait one too.
      if (width < 600) expect((await stage.boundingBox())!.width).toBe(width)
      await expect(stage.locator('.dir-gallery__photo').first()).toHaveCSS(
        'object-fit',
        width < 600 ? 'cover' : 'contain'
      )
      await expect(page.locator('#servicios')).toContainText('«Amplio jardín con parrillero.»')
      await expect(page.locator('#servicios')).toContainText('red con más de una casa')
      await expect(page.locator('#cerca').getByTestId('residencial-card').first()).toBeVisible()
      await expect(page.locator('#precio')).toContainText('No sabemos cuánto cobra')
      await expect(page.locator('#precio .stat-tile')).toHaveCount(2)
      await expect(page.locator('meta[name="robots"]')).not.toHaveAttribute('content', /noindex/)
      await page.getByTestId('residencial-google-load').click()
      await expect(page.getByTestId('residencial-google-live')).toContainText('Persona de Prueba')
      await expectNoSideScroll(page)
      await page.locator('#mapa').scrollIntoViewIfNeeded()
      await expect(page.locator('#mapa .leaflet-marker-icon').first()).toBeVisible()
      await shot(page, `ficha-${width}-${theme}`, true)
    })
  }
}

test('a home with only a registry line stays out of the index and still says where it is', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  const plain = entries.find(entry => entry.status === 'registro' && entry.lat && !entry.website)!
  await open(page, residencialPath(plain)!, 'light', plain.name)
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  await expect(page.locator('.rs-home__top .leaflet-marker-icon').first()).toBeVisible()
  await expect(page.locator('#opiniones, #servicios')).toHaveCount(0)
  await expectNoSideScroll(page)
  await shot(page, 'ficha-simple-360-light', true)
})

test('an unknown home says so and leads back to the directory', async ({ page }) => {
  await open(
    page,
    `${RESIDENCIALES_PATH}/residencial/no-existe`,
    'light',
    'no está en el directorio'
  )
  await expect(page.getByRole('link', { name: 'Ir al directorio' })).toBeVisible()
})

for (const theme of ['light', 'dark'] as const) {
  for (const width of [360, 740, 1440]) {
    test(`the map opens a home and gives it back at ${width} px (${theme})`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 960 ? 800 : 900 })
      await open(page, RESIDENCIALES_PATH, theme)
      await page.getByRole('button', { name: 'Mapa', exact: true }).click()
      await expect(page).toHaveURL(/vista=mapa/)
      await expect(page.getByTestId('residenciales-map-summary')).toContainText(
        '20 de 30 están en el mapa'
      )
      await expect(page.locator('.map-frame .leaflet-marker-icon').first()).toBeVisible()
      await expectNoSideScroll(page)
      // With the whole country in the frame, the button hides no home (it used to sit on Montevideo).
      const hidden = () =>
        page.evaluate(() => {
          const button = document
            .querySelector('[data-testid="residenciales-map-near"]')!
            .getBoundingClientRect()
          return [...document.querySelectorAll('.map-frame .leaflet-marker-icon')].filter(pin => {
            const box = pin.getBoundingClientRect()
            return (
              box.left < button.right &&
              box.right > button.left &&
              box.top < button.bottom &&
              box.bottom > button.top
            )
          }).length
        })
      await expect.poll(hidden).toBe(0)
      await shot(page, `mapa-${width}-${theme}`)
      // The groups split as the camera gets closer.
      const pin = page.locator('.map-frame .leaflet-marker-icon:not(.marker-cluster)').first()
      for (let step = 0; step < 6 && !(await pin.isVisible()); step++) {
        await page.locator('.map-frame .marker-cluster').first().click()
        await page.waitForTimeout(700)
      }
      await pin.click()
      const panel = page.getByTestId('residenciales-map-detail')
      await expect(panel).toBeVisible()
      await expect(panel.getByRole('link', { name: /^Ver ficha/ })).toHaveAttribute(
        'href',
        /\/residencial\/prueba-\d+$/
      )
      await expectNoSideScroll(page)
      await shot(page, `mapa-elegido-${width}-${theme}`)
      await page.keyboard.press('Escape')
      await expect(panel).toHaveCount(0)
    })
  }
}

test('the full-screen map lists what is on screen and filters without leaving', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, `${RESIDENCIALES_PATH}?vista=mapa`)
  await expect(page.locator('.map-frame .leaflet-marker-icon').first()).toBeVisible()
  await page.getByRole('button', { name: 'Ver el mapa en pantalla completa' }).click()
  const frame = page.locator('.locations-map-frame')
  await expect(frame).toHaveClass(/locations-map-frame--fullscreen/)
  const rail = page.getByTestId('residenciales-map-rail')
  await expect(rail).toContainText('20 residenciales en esta parte del mapa')
  await shot(page, 'mapa-completa-1440-light')
  await page.getByTestId('residenciales-map-filters').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByTestId('residenciales-tiene')).toBeVisible()
  await shot(page, 'mapa-completa-filtros-1440-light')
  await dialog.getByTestId('residenciales-tiene').locator('.v-field').click()
  await page.getByRole('option', { name: /^Fotos/ }).click()
  await page.keyboard.press('Escape')
  await dialog.getByTestId('car-filters-apply').click()
  await expect(frame).toHaveClass(/locations-map-frame--fullscreen/)
  await expect(rail).toContainText('10 residenciales en esta parte del mapa')
  await page.getByTestId('residenciales-map-list').click()
  await expect(page).not.toHaveURL(/vista=mapa/)
  await expect(page.getByTestId('residenciales-count')).toContainText('10')
})

test('«Cerca de mí» sorts by distance', async ({ page, context }) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: -34.82, longitude: -55.95 })
  await page.setViewportSize({ width: 360, height: 800 })
  await open(page, `${RESIDENCIALES_PATH}?vista=mapa`)
  await page.getByTestId('residenciales-map-near').click()
  const nearest = page.getByTestId('residenciales-map-nearest')
  await expect(nearest.getByTestId('residencial-card')).toHaveCount(6)
  await expect(nearest.getByTestId('residencial-card').first()).toContainText('Solymar')
  await expectNoSideScroll(page)
  await shot(page, 'mapa-cerca-360-light', true)
})

test('an address sorts by distance, and leaves with its point', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.route(
    url => url.pathname === '/api/movilidad/lugares',
    route =>
      route.fulfill({
        json: {
          items: [{ id: 'N1', label: 'Avenida de Prueba 123, Solymar', lat: -34.82, lng: -55.95 }],
        },
      })
  )
  await open(page, `${RESIDENCIALES_PATH}?vista=mapa`)
  // By name: until the page hydrates, Vuetify gives the role to the box around the input too.
  const field = page.getByRole('combobox', { name: 'Cerca de una dirección' })
  await field.fill('avenida de prueba')
  await page.getByRole('option', { name: /Avenida de Prueba 123/ }).click()
  const nearest = page.getByTestId('residenciales-map-nearest')
  await expect(nearest.getByTestId('residencial-card')).toHaveCount(6)
  await expect(nearest.getByTestId('residencial-card').first()).toContainText('Solymar')
  await expectNoSideScroll(page)
  await shot(page, 'mapa-direccion-360-light', true)
  await page.getByTestId('residenciales-map-near').click()
  await expect(nearest).toHaveCount(0)
  await expect(field).toHaveValue('')
})
