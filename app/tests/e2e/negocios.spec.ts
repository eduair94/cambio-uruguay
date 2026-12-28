import { expect, test, type Locator, type Page } from '@playwright/test'
import {
  NEGOCIOS_PATH,
  type NegocioEntry,
  type NegociosSnapshot,
  negocioFicha,
  negocioPath,
  negocioZone,
  negociosHub,
  negociosList,
  negociosMap,
  negociosNormalizeQuery,
  negociosRubroPath,
  negociosZonePath,
} from '../../utils/negocios'
import { NEGOCIO_RUBROS, negocioRubro } from '../../utils/negociosRubros'
import type { PlaceGoogleLive } from '../../utils/placeGoogle'
import type { LeadWhatsappDetail } from '../../utils/leadWhatsapp'

// The local business directory (/negocios-uruguay) with a mocked API: the CI has no database, so the pages
// are reached with a client navigation. The mock answers with the same functions the API uses, so a filter
// really filters. With `TABLE_AUDIT_SHOTS=1` every width is captured.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'

test.setTimeout(150_000)
test.use({ serviceWorkers: 'block', extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const dentistas = negocioRubro('dentistas')!
const RUBRO_PATH = negociosRubroPath(dentistas)
const SITE = 'https://www.clinicadeprueba.com.uy/'
const PLACES = [
  {
    department: 'Montevideo',
    locality: 'Montevideo',
    barrio: 'Pocitos',
    address: 'Bv. España 2488 esquina Libertad',
    lat: -34.91,
    lng: -56.15,
  },
  {
    department: 'Canelones',
    locality: 'Ciudad de la Costa',
    barrio: null,
    address: 'Av. Giannattasio km 23.500, manzana 23 solar 13',
    lat: -34.82,
    lng: -55.95,
  },
  {
    department: 'Salto',
    locality: 'Salto',
    barrio: null,
    address: null,
    lat: -31.388,
    lng: -57.96,
  },
]
/** The ones in Pocitos have a website that says something; the first one leads the default order. */
const WITH_SITE: Partial<NegocioEntry> = {
  photo: true,
  whatsapp: true,
  website: SITE,
  instagram: 'https://www.instagram.com/clinicadeprueba/',
  siteReadAt: '2026-12-26',
  hours: { open24: false, saturday: true, sunday: false, late: false, readAt: '2026-12-26' },
  opinions: {
    readAt: '2026-12-26',
    read: 5,
    topics: [
      { key: 'trato', good: 4, bad: 0 },
      { key: 'dolor', good: 3, bad: 0 },
      { key: 'explican', good: 2, bad: 1 },
      { key: 'precio', good: 1, bad: 0 },
      { key: 'rapidez', good: 0, bad: 2 },
    ],
  },
  services: [
    { key: 'limpieza', from: 'sitio', quote: 'Limpiezas e implantes con turno en el día.' },
    { key: 'implante', from: 'sitio', quote: 'Limpiezas e implantes con turno en el día.' },
    { key: 'brackets', from: 'nombre', quote: null },
    { key: 'ninos', from: 'sitio', quote: 'Atendemos niños desde los tres años.' },
    { key: 'urgencias', from: 'sitio', quote: 'Urgencias en el día.' },
  ],
  prices: [
    {
      service: 'consulta',
      label: 'Primera consulta',
      amount: 1_200,
      currency: 'UYU',
      kind: 'precio',
      quote: 'Primera consulta: $ 1.200',
      url: `${SITE}precios`,
    },
    {
      service: 'implante',
      label: 'Implante',
      amount: 900,
      currency: 'USD',
      kind: 'desde',
      quote: 'Implantes desde USD 900',
      url: `${SITE}precios`,
    },
  ],
}
const entries: NegocioEntry[] = Array.from({ length: 30 }, (_, index) => {
  const place = PLACES[index % 3]!
  return {
    placeId: `ChIJe2e${index}`,
    slug: `prueba-${index}`,
    name: index
      ? `Clínica dental de prueba ${index}`
      : 'Clínica de Odontología Integral y Estética Dental del Doctor de Prueba',
    ...place,
    lat: place.lat + index / 900,
    lng: place.lng - index / 700,
    rating: index % 5 === 4 ? null : index ? 4.2 : 4.9,
    reviews: index % 5 === 4 ? 0 : index ? 10 + index : 230,
    closedForNow: index === 28,
    website: null,
    instagram: null,
    facebook: null,
    hours: null,
    services: [],
    prices: [],
    siteReadAt: null,
    seenAt: '2026-12-26',
    ...(index % 3 === 0 ? WITH_SITE : {}),
    // Each one its own: two that share a site are branches of the same business.
    ...(index && index % 3 === 0 ? { website: `https://www.prueba${index}.com.uy/` } : {}),
  }
})
const snapshot: NegociosSnapshot = {
  key: dentistas.key,
  generatedAt: '2026-12-27T09:00:00.000Z',
  sweptAt: '2026-12-26',
  entries,
}
const LIVE: PlaceGoogleLive = {
  rating: 4.9,
  count: 231,
  url: 'https://maps.google.com/?cid=1',
  reviews: [
    {
      author: 'Persona de Prueba',
      authorUrl: 'https://www.google.com/maps/contrib/1',
      rating: 5,
      when: 'Hace 8 meses',
      text: 'Me explicaron cada paso.\nMe dieron turno para el día siguiente.',
    },
  ],
  photos: [],
}

const PHOTO = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="#7c9a92"/><rect y="300" width="640" height="180" fill="#3f5b57"/><circle cx="470" cy="130" r="60" fill="#e8d9b5"/></svg>`
const CONTACT: LeadWhatsappDetail = {
  phone: '+598 99 123 456',
  masked: false,
  status: 'yes',
  lineType: 'MOBILE',
  checkedAt: '2026-12-27',
  isBusiness: true,
  profile: {
    name: 'Clínica de Prueba',
    about: 'Agendate por acá',
    aboutHistory: [],
    photoUrl: null,
    isEnterprise: false,
    isVerified: false,
    business: null,
  },
  profileAt: '2026-12-27',
  waUrl: 'https://wa.me/59899123456?text=Hola',
  place: {
    name: 'Clínica de Prueba',
    hours: ['lunes: 9:00–18:00', 'domingo: Cerrado'],
    website: SITE,
    siteWhatsapp: null,
  },
}

async function open(
  page: Page,
  path = RUBRO_PATH,
  theme: 'light' | 'dark' = 'light',
  heading = 'Dentistas en'
) {
  const domain = new URL(test.info().project.use.baseURL || 'http://localhost:3311').hostname
  await page.context().addCookies([
    { name: 'lang', value: 'es', domain, path: '/' },
    { name: 'cu_consent', value: 'denied', domain, path: '/' },
  ])
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  const search = (url: string) => {
    const raw = Object.fromEntries(new URL(url).searchParams)
    const zone = negocioZone(raw.zona)
    return [snapshot, dentistas, zone, negociosNormalizeQuery(dentistas, zone, raw)] as const
  }
  await page.route(
    url => url.pathname === '/api/negocios',
    route =>
      route.fulfill({
        // Only one list is ready: the job adds one a day.
        json: negociosHub(
          NEGOCIO_RUBROS,
          NEGOCIO_RUBROS.map(({ key }) => (key === dentistas.key ? snapshot : null))
        ),
      })
  )
  await page.route(
    url => url.pathname === '/api/negocios/dentistas',
    route => route.fulfill({ json: negociosList(...search(route.request().url())) })
  )
  await page.route(
    url => url.pathname === '/api/negocios/dentistas/mapa',
    route => route.fulfill({ json: negociosMap(...search(route.request().url())) })
  )
  await page.route(
    url => url.pathname.startsWith('/api/negocios/dentistas/ficha/'),
    route => {
      const ficha = negocioFicha(
        snapshot,
        new URL(route.request().url()).pathname.split('/').pop()!
      )
      return ficha
        ? route.fulfill({ json: ficha })
        : route.fulfill({ status: 404, json: { statusCode: 404 } })
    }
  )
  await page.route(
    url => url.pathname.startsWith('/api/negocios/dentistas/google/'),
    route => route.fulfill({ json: LIVE })
  )
  await page.route(
    url => url.pathname.startsWith('/api/negocios/dentistas/contacto/'),
    route =>
      route.fulfill({
        // The second one in the list only has a landline.
        json: route.request().url().endsWith('/ChIJe2e0')
          ? CONTACT
          : {
              ...CONTACT,
              phone: '+598 2604 7480',
              status: 'no',
              isBusiness: null,
              profile: null,
              waUrl: null,
            },
      })
  )
  await page.route(
    url => url.pathname.startsWith('/api/negocios/dentistas/foto/'),
    route => route.fulfill({ contentType: 'image/svg+xml', body: PHOTO })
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
        '.ng-hub *, .ng-card, .ng-card *, .cu-row, h1, h2, td, .dir-browser > *, .dir-map > *, .ng-home__top *, .google-live *'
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

/** A button whose text touches its edge looks broken as soon as the pointer paints it. */
async function expectButtonsPadded(card: Locator) {
  // An icon on its own is centred in a square: it has no text to touch the edge.
  const cramped = await card.locator('.v-btn:not(.v-btn--icon)').evaluateAll(buttons =>
    buttons
      .filter(button => {
        const style = getComputedStyle(button)
        return (
          parseFloat(style.paddingLeft) < 8 ||
          parseFloat(style.paddingRight) < 8 ||
          button.scrollWidth > button.clientWidth + 1
        )
      })
      .map(button => button.textContent)
  )
  expect(cramped).toEqual([])
}

async function shot(page: Page, name: string, fullPage = false) {
  if (!SHOTS) return
  await page.waitForTimeout(400)
  await page.screenshot({
    path: `test-results/negocios/${name}.png`,
    animations: 'disabled',
    fullPage,
  })
}

const SIZES = [360, 740, 1440] as const
const THEMES = ['light', 'dark'] as const
const viewport = (width: number) => ({ width, height: width < 960 ? 800 : 900 })

for (const theme of THEMES) {
  for (const width of SIZES) {
    test(`the hub links only the lists that are ready at ${width} px (${theme})`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport(width))
      await open(page, NEGOCIOS_PATH, theme, 'Negocios de Uruguay por rubro')
      const cards = page.getByTestId('negocios-rubros')
      await expect(cards.locator('> li')).toHaveCount(NEGOCIO_RUBROS.length)
      await expect(cards.getByRole('link', { name: 'Dentistas' })).toHaveAttribute(
        'href',
        RUBRO_PATH
      )
      await expect(cards.getByRole('link')).toHaveCount(1)
      await expectNoSideScroll(page)
      await shot(page, `portada-${width}-${theme}`, true)
    })

    test(`a list fits at ${width} px (${theme})`, async ({ page }) => {
      await page.setViewportSize(viewport(width))
      await open(page, RUBRO_PATH, theme)
      await expect(page.getByTestId('negocio-card')).toHaveCount(24)
      const first = page.getByTestId('negocio-card').first()
      await expect(first).toContainText('Clínica de Odontología Integral')
      await expect(first).toContainText('Pocitos, Montevideo')
      await expect(first).toContainText('Los sábados')
      await expect(first.locator('.ng-card__prices')).toContainText(/desde\s+US\$\s?900/)
      await expect(first).toContainText('Tiene WhatsApp')
      await expect(first.locator('.ng-card__name a')).toHaveAttribute(
        'href',
        negocioPath(dentistas, 'prueba-0')
      )
      await expect(first.locator('.ng-card__photo img')).toBeVisible()
      await expectButtonsPadded(first)
      await expect(page.locator('#precios')).toContainText('Implantes')
      await expectNoSideScroll(page)
      await shot(page, `lista-${width}-${theme}`)
      await shot(page, `lista-completa-${width}-${theme}`, true)
    })

    test(`a business page fits at ${width} px (${theme})`, async ({ page }) => {
      await page.setViewportSize(viewport(width))
      const [business] = entries
      await open(page, negocioPath(dentistas, business!.slug), theme, business!.name)
      await expect(page.locator('#precios')).toContainText('«Implantes desde USD 900»')
      await expect(page.locator('#servicios')).toContainText(
        '«Limpiezas e implantes con turno en el día.»'
      )
      await expect(page.locator('#cerca').getByTestId('negocio-card').first()).toBeVisible()
      await expect(page.locator('meta[name="robots"]')).not.toHaveAttribute('content', /noindex/)
      await page.getByTestId('negocio-google-load').click()
      await expect(page.getByTestId('negocio-google-live')).toContainText('Persona de Prueba')
      await expect(page.locator('.ng-home__top .leaflet-marker-icon').first()).toBeVisible()
      await expectNoSideScroll(page)
      await shot(page, `ficha-${width}-${theme}`, true)
    })

    test(`the map opens a business and gives it back at ${width} px (${theme})`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport(width))
      await open(page, RUBRO_PATH, theme)
      await page.getByTestId('negocios-vista').getByRole('button', { name: 'Mapa' }).click()
      await expect(page).toHaveURL(/vista=mapa/)
      await expect(page.getByTestId('negocios-map-summary')).toContainText('30 están en el mapa')
      await expect(page.locator('.map-frame .leaflet-marker-icon').first()).toBeVisible()
      await expectNoSideScroll(page)
      await shot(page, `mapa-${width}-${theme}`)
      // The groups split as the camera gets closer.
      const pin = page.locator('.map-frame .leaflet-marker-icon:not(.marker-cluster)').first()
      for (let step = 0; step < 6 && !(await pin.isVisible()); step++) {
        await page.locator('.map-frame .marker-cluster').first().click()
        await page.waitForTimeout(700)
      }
      await pin.click()
      const panel = page.getByTestId('negocios-map-detail')
      await expect(panel).toBeVisible()
      await expect(panel.getByRole('link', { name: /^Ver la ficha/ })).toHaveAttribute(
        'href',
        /\/local\/prueba-\d+$/
      )
      await expectNoSideScroll(page)
      await shot(page, `mapa-elegido-${width}-${theme}`)
      await page.keyboard.press('Escape')
      await expect(panel).toHaveCount(0)
    })
  }
}

test('the filters take several values, live in the URL and leave the index', async ({ page }) => {
  await page.setViewportSize(viewport(1440))
  await open(page)
  await expect(page.getByTestId('negocios-count')).toContainText('30')
  await page
    .getByTestId('negocios-filters')
    .getByTestId('negocios-departamento')
    .locator('.v-field')
    .click()
  await page.getByRole('option', { name: /^Canelones/ }).click()
  await page.getByRole('option', { name: /^Salto/ }).click()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/departamento=canelones(,|%2C)salto/)
  await expect(page.getByTestId('negocios-count')).toContainText('20')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
})

test('page 2 lives in the URL', async ({ page }) => {
  await page.setViewportSize(viewport(1440))
  await open(page, `${RUBRO_PATH}?pagina=2`)
  await expect(page.getByTestId('negocio-card')).toHaveCount(6)
})

test('the phone filters are a drawer, and an empty search says so', async ({ page }) => {
  await page.setViewportSize(viewport(360))
  await open(page)
  await page.getByTestId('car-filters-trigger').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByTestId('negocios-servicio')).toBeVisible()
  await shot(page, 'filtros-360-light')
  await dialog.getByTestId('car-filters-apply').click()
  await expect(dialog).toBeHidden()
  await page.getByTestId('negocios-q').getByRole('textbox').fill('nadaquever')
  await expect(page.getByText('Ningún dentista con estos filtros')).toBeVisible()
  await expectNoSideScroll(page)
})

for (const theme of THEMES)
  for (const width of [360, 1440] as const)
    test(`«Contactar» says whether WhatsApp works, then writes or calls at ${width} px (${theme})`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport(width))
      await open(page, RUBRO_PATH, theme)
      const cards = page.getByTestId('negocio-card')
      await expect(page.getByText('123 456')).toHaveCount(0)
      await cards.first().getByTestId('negocio-contacto').click()
      const dialog = page.getByTestId('lead-whatsapp-dialog')
      await expect(dialog).toContainText('Tiene WhatsApp')
      await expect(dialog).toContainText('lunes: 9:00–18:00')
      await expect(dialog.getByTestId('lead-whatsapp-write')).toHaveAttribute('href', /wa\.me/)
      await expect(dialog.getByTestId('lead-whatsapp-call')).toHaveAttribute(
        'href',
        'tel:+59899123456'
      )
      await shot(page, `contacto-${width}-${theme}`)
      await page.goBack()
      await expect(dialog).toHaveCount(0)
      await expect(page).toHaveURL(new RegExp(`${RUBRO_PATH}$`))
      await cards
        .filter({ hasText: 'Clínica dental de prueba 1' })
        .first()
        .getByTestId('negocio-contacto')
        .click()
      await expect(dialog).toContainText('No tiene WhatsApp')
      await expect(dialog.getByTestId('lead-whatsapp-call')).toBeVisible()
      await expect(dialog.getByTestId('lead-whatsapp-write')).toHaveCount(0)
      await shot(page, `contacto-fijo-${width}-${theme}`)
    })

for (const theme of THEMES)
  for (const width of SIZES)
    test(`the quick view goes through the list and into the page at ${width} px (${theme})`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport(width))
      await open(page, RUBRO_PATH, theme)
      const [first, second] = await page.locator('.ng-card__name').allTextContents()
      await page.locator('.ng-card__name a').first().click()
      const view = page.getByTestId('quick-view')
      await expect(view).toContainText('Negocio 1 de 30')
      await expect(view).toContainText(first!.trim())
      await expect(view.getByTestId('quick-view-price')).toContainText('4,9')
      await expect(view.getByTestId('negocio-contacto')).toBeVisible()
      await expectButtonsPadded(view.locator('.quick-view__primary'))
      await shot(page, `vista-rapida-${width}-${theme}`)
      await view.getByTestId('quick-view-next').click()
      await expect(view).toContainText('Negocio 2 de 30')
      await expect(view).toContainText(second!.trim())
      // A popup over the popup: closing it leaves the business open.
      await view.getByTestId('negocio-contacto').click()
      await expect(page.getByTestId('lead-whatsapp-dialog')).toContainText('Llamar')
      await page.goBack()
      await expect(page.getByTestId('lead-whatsapp-dialog')).toHaveCount(0)
      await expect(view).toContainText('Negocio 2 de 30')
      await view.getByTestId('quick-view-detail').click()
      await expect(page.locator('h1')).toContainText(second!.trim())
      const sequence = page.getByTestId('listing-sequence')
      await expect(sequence).toContainText('Negocio 2 de 30')
      await sequence.getByTestId('listing-sequence-prev').click()
      await expect(page.locator('h1')).toContainText(first!.trim())
      await expectNoSideScroll(page)
    })

test('the services that do not fit open in place, and stay readable with large letters', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 560 })
  await open(page)
  await page.addStyleTag({ content: 'html{font-size:130%}' })
  const first = page.getByTestId('negocio-card').first()
  await expect(first).not.toContainText('Urgencias')
  const more = first.getByTestId('negocio-servicios')
  await expect(more).toHaveAttribute('aria-expanded', 'false')
  await more.click()
  await expect(more).toHaveAttribute('aria-expanded', 'true')
  await expect(first).toContainText('Urgencias')
  // The tap opened the list, not the quick view behind it.
  await expect(page.getByTestId('quick-view')).toHaveCount(0)
  await expectButtonsPadded(first)
  await expectNoSideScroll(page)
  await first.scrollIntoViewIfNeeded()
  await shot(page, 'servicios-abiertos-360-letra-130')
})

test('a zone page shows only its businesses and links the other zones', async ({ page }) => {
  await page.setViewportSize(viewport(360))
  await open(
    page,
    negociosZonePath(dentistas, negocioZone('pocitos')!),
    'light',
    'Dentistas en Pocitos'
  )
  await expect(page.getByTestId('negocios-count')).toContainText('10')
  await expect(page.locator('meta[name="robots"]')).not.toHaveAttribute('content', /noindex/)
  await expectNoSideScroll(page)
  await shot(page, 'zona-360-light', true)
  await page.locator('#otras-zonas').getByRole('link', { name: 'Todo Uruguay' }).click()
  await expect(page).toHaveURL(new RegExp(`${RUBRO_PATH}$`))
  await expect(page.getByTestId('negocios-count')).toContainText('30')
})

test('a business whose site says nothing stays out of the index', async ({ page }) => {
  await page.setViewportSize(viewport(360))
  const plain = entries.find(entry => !entry.website && entry.rating)!
  await open(page, negocioPath(dentistas, plain.slug), 'light', plain.name)
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  await expect(page.locator('#precios, #servicios')).toHaveCount(0)
  await expectNoSideScroll(page)
})

test('an unknown business says so and leads back to the list', async ({ page }) => {
  await open(page, negocioPath(dentistas, 'no-existe'), 'light', 'no está en la lista')
  await expect(page.getByRole('link', { name: 'Ir a la lista' })).toHaveAttribute(
    'href',
    RUBRO_PATH
  )
})

test('«Cerca de mí» sorts by distance and skips the closed ones', async ({ page, context }) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: -34.82, longitude: -55.95 })
  await page.setViewportSize(viewport(360))
  await open(page, `${RUBRO_PATH}?vista=mapa`)
  await page.getByTestId('negocios-map-near').click()
  const nearest = page.getByTestId('negocios-map-nearest')
  await expect(nearest.getByTestId('negocio-card')).toHaveCount(6)
  await expect(nearest.getByTestId('negocio-card').first()).toContainText('Ciudad de la Costa')
  await expect(nearest).not.toContainText('cerrado por ahora')
  await expectNoSideScroll(page)
  await shot(page, 'mapa-cerca-360-light', true)
})
