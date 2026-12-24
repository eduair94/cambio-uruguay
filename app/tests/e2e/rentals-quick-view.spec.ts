import { expect, test, type Locator, type Page } from '@playwright/test'
import type { RentalListItem, RentalOffer, RentalsResponse } from '../../utils/rentals'

test.use({
  serviceWorkers: 'block',
  extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' },
})
test.setTimeout(120000)

// La vista rápida de un alquiler (components/rentals/QuickView.vue): la abre la foto o el botón del
// pie de la tarjeta, sin salir de la lista. Devuelve a la vista lo que salió de la tarjeta en el
// #616 (el barrio frente a los demás y cuánto pide cada portal) y deja la ficha a un toque.
//
// Fixtures de navegador, como rentals-view-layout.spec.ts: el CI no tiene base de datos.

const observedAt = new Date().toISOString()
const photoUrl = (name: string) => `https://example.invalid/quick-fixture-${name}.png`
const slug = (index: number) => `quick-fixture-${'abcdef'[index]}`

function advert(id: string, overrides: Partial<RentalOffer> = {}): RentalOffer {
  return {
    source: 'infocasas',
    listingId: id,
    title: 'Apartamento de prueba con luz natural',
    url: `https://www.infocasas.com.uy/fixture/${id}`,
    price: 21000,
    priceUyu: 21000,
    currency: 'UYU',
    commonExpenses: 3000,
    commonExpensesCurrency: 'UYU',
    sellerName: 'Anunciante de prueba',
    sellerType: 'desconocido',
    image: photoUrl(`${id}-uno`),
    parkingSpaces: null,
    furnished: null,
    publishedAt: observedAt,
    firstSeen: observedAt,
    lastSeen: observedAt,
    ...overrides,
  }
}

/**
 * Seis avisos. El primero está en dos portales a distinto precio, en un barrio con datos y con
 * más fotos que las que manda la lista; el segundo, en un lugar sin datos de barrio; el tercero
 * trae todas sus fotos con la lista; el quinto tiene una galería que no contesta; el sexto es de
 * Facebook, con una sola foto en su tarjeta.
 */
function property(index: number): RentalListItem {
  const key = slug(index)
  const first = advert(
    `${key}-ic`,
    index === 5
      ? { source: 'facebook', url: 'https://www.facebook.com/marketplace/item/1234567890' }
      : {}
  )
  const offers =
    index === 0
      ? [
          first,
          advert(`${key}-ml`, {
            source: 'mercadolibre',
            url: `https://casa.mercadolibre.com.uy/fixture/${key}`,
            price: 23000,
            priceUyu: 23000,
            commonExpenses: null,
            commonExpensesCurrency: null,
            image: photoUrl(`${key}-ml-uno`),
          }),
        ]
      : [first]
  const more = index === 0 || index === 4
  return {
    key,
    title: `Apartamento luminoso de prueba ${index + 1}`,
    propertyType: 'apartamento',
    department: index === 1 ? 'Rocha' : 'Montevideo',
    neighborhood: index === 1 ? 'La Paloma' : 'Cordón',
    officialZone:
      index === 1
        ? null
        : { zone: 'fixture-cordon', name: 'Cordón', department: 'Montevideo', evidence: 'name' },
    address: 'Calle de prueba 1234',
    addressKey: '',
    latitude: -34.9,
    longitude: -56.16,
    bedrooms: 1,
    bathrooms: 1,
    area: 42,
    parkingSpaces: null,
    furnished: null,
    petsAllowed: null,
    guarantees: ['anda'],
    price: first.price,
    priceUyu: first.priceUyu,
    currency: 'UYU',
    offers,
    matchingOffer: first,
    sources: offers.map(offer => offer.source),
    freshAt: observedAt,
    firstSeen: observedAt,
    lastSeen: observedAt,
    galleryPreview: [{ url: first.image!, listingId: first.listingId }],
    // Las del primer aviso de cada propiedad (tres) más la portada del otro portal, si lo hay.
    photoCount: more ? 2 + offers.length : 1,
  }
}

/** La propiedad con la galería entera de su primer aviso, como la sirve `/propiedad/<key>`. */
function detail(index: number) {
  const item = property(index)
  const [first, ...rest] = item.offers
  const full = {
    ...first!,
    details: {
      description: '',
      images: [photoUrl(`${first!.listingId}-dos`), photoUrl(`${first!.listingId}-tres`)],
      builtArea: null,
      totalArea: null,
      landArea: null,
      terraceArea: null,
      amenities: [],
      guaranteeText: '',
    },
  }
  return { property: { ...item, offers: [full, ...rest], matchingOffer: full }, usdUyu: 40 }
}

function response(): RentalsResponse {
  const items = Array.from({ length: 6 }, (_, index) => property(index))
  return {
    meta: {
      key: 'uy-rentals',
      generatedAt: observedAt,
      mode: 'full',
      durationMs: 1,
      usdUyu: 40,
      properties: items.length,
      offers: items.length,
      merged: items.length,
      sources: [{ key: 'infocasas', ok: true, listings: 6, note: 'Synthetic browser fixture' }],
    },
    coverage: {
      computedAt: observedAt,
      properties: items.length,
      sources: [{ key: 'infocasas', properties: items.length }],
    },
    items,
    total: items.length,
    page: 1,
    perPage: 24,
    medianUyu: 21000,
    facets: {
      departments: [{ value: 'Montevideo', count: items.length }],
      neighborhoods: [{ value: 'Cordón', count: items.length }],
      types: [{ value: 'apartamento', count: items.length }],
      sources: [{ value: 'infocasas', count: items.length }],
      priceMaxUyu: 21000,
    },
  }
}

const zoneScores = {
  generatedAt: observedAt,
  zones: {
    'fixture-cordon': {
      name: 'Cordón',
      department: 'Montevideo',
      rows: [
        { attribute: 'denuncias', value: 120, betterThan: 0.4, zones: 60 },
        { attribute: 'servicios', value: 80, betterThan: 0.9, zones: 60 },
      ],
    },
  },
  resolver: { ine: {}, aliases: {}, localities: {} },
  periods: { power: null, water: null, claims: null, crimeTo: null, servicesAsOf: null },
}

interface Fixture {
  /** Pedidos a `/api/rentals/propiedad/<key>`, por aviso. */
  galleryReads: Record<string, number>
  /** Con true, la galería del quinto aviso no contesta. */
  galleryDown: boolean
}

async function setup(page: Page): Promise<Fixture> {
  const state: Fixture = { galleryReads: {}, galleryDown: true }
  // Sin suscripciones, contactos, analítica ni escrituras de producción.
  await page.route('**/*', route =>
    ['GET', 'HEAD', 'OPTIONS'].includes(route.request().method())
      ? route.continue()
      : route.abort('blockedbyclient')
  )
  // Un píxel claro o uno oscuro según el nombre: el corazón de guardar va sobre la foto y tiene
  // que leerse en las dos.
  await page.route(/^https:\/\/example\.invalid\/quick-fixture-/, route =>
    route.fulfill({
      contentType: 'image/png',
      body: Buffer.from(
        route.request().url().length % 2
          ? 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4+vkdAAW3AtdRQvf4AAAAAElFTkSuQmCC'
          : 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNQ0zEBAAECAId2SyWnAAAAAElFTkSuQmCC',
        'base64'
      ),
    })
  )
  await page.route(/\/api\/rentals(?:[/?]|$)/, route => {
    const url = new URL(route.request().url())
    const path = url.pathname.replace(/^.*\/api\/rentals/, '')
    if (path === '/zone-scores') return route.fulfill({ json: zoneScores })
    if (path === '/mapa')
      return route.fulfill({ json: { points: [], total: 6, located: 0, shown: 0, limit: 3000 } })
    const gallery = /^\/propiedad\/(quick-fixture-[a-f])$/.exec(path)
    if (gallery) {
      const key = gallery[1]!
      state.galleryReads[key] = (state.galleryReads[key] ?? 0) + 1
      const index = 'abcdef'.indexOf(key.at(-1)!)
      if (index === 4 && state.galleryDown) return route.fulfill({ status: 503, json: {} })
      return route.fulfill({ json: detail(index) })
    }
    const ficha = /^\/ficha\/(quick-fixture-[a-f])$/.exec(path)
    if (ficha) {
      const key = ficha[1]!
      return route.fulfill({
        json: {
          property: property('abcdef'.indexOf(key.at(-1)!)),
          usdUyu: 40,
          canonicalPath: `/alquileres/${key}`,
          seo: { indexable: false, reasons: ['fixture'], contentUpdatedAt: null },
          market: {
            status: 'insufficient',
            minimumSample: 10,
            sampleSize: 0,
            medianRentUyu: null,
            p25RentUyu: null,
            p75RentUyu: null,
            differencePercent: null,
            scope: null,
          },
          similar: [],
        },
      })
    }
    if (path === '') return route.fulfill({ json: response() })
    // Lo demás que pide la ficha: el servidor de pruebas, sin base, contesta su error.
    return route.fallback()
  })
  // Un gesto real de consentimiento prueba que hidrató. Se navega después, para que la
  // intercepción valga sin sustituir el payload del servidor: la Mongo de pruebas no tiene avisos.
  await page.goto('/acerca', { waitUntil: 'domcontentloaded' })
  const consent = page.getByTestId('cookie-consent-inline')
  await expect(consent).toBeVisible()
  await expect(async () => {
    await consent.getByRole('button', { name: 'Rechazar', exact: true }).click()
    await expect(consent).toBeHidden({ timeout: 1000 })
  }).toPass({ timeout: 60000 })
  await page.evaluate(async target => {
    const element = document.getElementById('__nuxt') as HTMLElement & {
      __vue_app__: {
        config: { globalProperties: { $router: { push: (path: string) => unknown } } }
      }
    }
    await element.__vue_app__.config.globalProperties.$router.push(target)
  }, '/alquileres-uruguay')
  await expect(page.locator('.rental-card')).toHaveCount(6)
  return state
}

const card = (page: Page, index: number) => page.locator(`[data-rental-key="${slug(index)}"]`)
const quickView = (page: Page) => page.locator('.quick-view')
const position = (page: Page) => page.locator('.quick-view__position')
const title = (page: Page) => page.locator('.quick-view__title')
const openFromButton = (page: Page, index: number) =>
  card(page, index).getByTestId('rental-card-quick').click()
/**
 * Cuántos popups tiene encima la entrada actual del historial (utils/overlayHistory.ts). Abrir y
 * cerrar mueven el historial un instante después del clic: se espera a que termine antes de pedir
 * Atrás, o la prueba correría contra ese traslado.
 */
const expectOverlayDepth = (page: Page, depth: number) =>
  expect.poll(() => page.evaluate(() => Number(history.state?.cuOverlay ?? 0))).toBe(depth)
/** El foco quedó en la tarjeta de ese aviso (en su botón «Vista rápida»). */
const expectFocusIn = (target: Locator) => expect(target.locator(':focus')).toHaveCount(1)

const sizes = [
  { name: 'teléfono (390 × 844)', width: 390, height: 844 },
  { name: 'escritorio (1280 × 900)', width: 1280, height: 900 },
]

for (const size of sizes) {
  test.describe(`vista rápida de un alquiler · ${size.name}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height })
    })

    test('la abren la foto y el botón, y muestra precio, barrio y portales', async ({ page }) => {
      await setup(page)
      const listUrl = page.url()

      // El botón del pie: texto visible y 44 px para el dedo, en el teléfono y en la computadora.
      const button = card(page, 0).getByTestId('rental-card-quick')
      await expect(button).toHaveText('Vista rápida')
      const box = (await button.boundingBox())!
      expect(box.height).toBeGreaterThanOrEqual(44)
      expect(box.width).toBeGreaterThanOrEqual(44)
      // La tarjeta ya no repite el enlace «Ver ficha, contacto y servicios»: toda ella es el enlace.
      await expect(page.getByTestId('rental-card-detail-link')).toHaveCount(0)

      // La foto: un toque abre la vista rápida, no la ficha ni un visor de fotos solas. Su nombre
      // lo dice (es el rótulo que se ve encima) y avisa que abre un diálogo.
      const photo = card(page, 0).locator('.photo-carousel__slide').first()
      await expect(photo).toHaveAccessibleName(/^Vista rápida: /)
      await expect(photo).toHaveAttribute('aria-haspopup', 'dialog')
      await photo.click()
      await expect(quickView(page)).toBeVisible()
      expect(page.url()).toBe(listUrl)
      await expect(title(page)).toHaveText('Apartamento luminoso de prueba 1')
      await expect(position(page)).toHaveText('Aviso 1 de 6')

      // El precio es el total mensual del aviso que cumple los filtros, con su desglose.
      const price = page.getByTestId('quick-view-price')
      await expect(price).toContainText(/\$\s24\.000/)
      await expect(price).toContainText('Alquiler + gastos comunes')
      await expect(price).toContainText(/\$\s21\.000\salquiler/)
      await expect(price).toContainText(/Gastos\scomunes:\s\$\s3\.000/)
      await expect(quickView(page)).toContainText('Cordón, Montevideo')

      // El barrio frente a los demás: lo que salió de la tarjeta en el #616.
      const zone = page.getByTestId('rental-quick-zone')
      await expect(zone.getByTestId('rental-zone-bars')).toBeVisible()
      await expect(zone).toContainText(/frente a los demás barrios/i)
      // Es lo que distingue al sitio: se ve sin bajar, también en el teléfono.
      await expect(zone).toBeInViewport({ ratio: 1 })

      // Un renglón por portal, con su precio y el enlace a su aviso.
      const offers = page.getByTestId('rental-offers').locator('a')
      await expect(offers).toHaveCount(2)
      await expect(offers.nth(0)).toContainText('InfoCasas')
      await expect(offers.nth(0)).toContainText(/\$\s24\.000/)
      await expect(offers.nth(0)).toContainText('Total mensual')
      // El nombre del enlace es su contenido: quien no ve la pantalla también oye qué es la cifra.
      await expect(offers.nth(0)).toHaveAccessibleName(/InfoCasas.*Total mensual/)
      await expect(offers.nth(1)).toHaveAccessibleName(/Mercado Libre.*Alquiler/)
      await expect(offers.nth(1)).toContainText('Mercado Libre')
      await expect(offers.nth(1)).toContainText(/\$\s23\.000/)
      await expect(offers.nth(1)).toContainText('Gastos comunes sin informar')
      for (const offer of await offers.all()) {
        await expect(offer).toHaveAttribute('rel', 'noopener noreferrer nofollow')
        await expect(offer).toHaveAttribute('target', '_blank')
      }
      await expect(offers.nth(1)).toHaveAttribute(
        'href',
        `https://casa.mercadolibre.com.uy/fixture/${slug(0)}`
      )
      // «Informar posible alquiler», a la vista y no dentro de un menú.
      await expect(
        quickView(page).getByRole('button', { name: /^Informar posible alquiler/ })
      ).toBeVisible()

      // Los dos pasos que siguen están siempre a la vista, sin bajar.
      const detailButton = page.getByTestId('quick-view-detail')
      await expect(detailButton).toBeInViewport({ ratio: 1 })
      await expect(page.getByTestId('quick-view-external')).toHaveAttribute(
        'rel',
        'noopener noreferrer nofollow'
      )
      // Las fotos son de los portales: no se ofrecen para descargar.
      await expect(page.getByTestId('gallery-download')).toHaveCount(0)

      // Cerrar devuelve el foco a la tarjeta del aviso.
      await page.getByTestId('quick-view-close').click()
      await expect(quickView(page)).toBeHidden()
      await expectFocusIn(card(page, 0))

      // Y el botón del pie abre lo mismo.
      await openFromButton(page, 0)
      await expect(quickView(page)).toBeVisible()
      await expect(title(page)).toHaveText('Apartamento luminoso de prueba 1')
      await page.keyboard.press('Escape')
      await expect(quickView(page)).toBeHidden()
      await expectFocusIn(card(page, 0))
    })

    test('guardar desde la vista rápida marca también el corazón de la tarjeta', async ({
      page,
    }) => {
      await setup(page)
      await openFromButton(page, 0)
      const save = page.getByTestId('quick-view-save')
      await expect(save).toHaveAttribute('aria-pressed', 'false')
      const box = (await save.boundingBox())!
      expect(box.width).toBeGreaterThanOrEqual(44)
      expect(box.height).toBeGreaterThanOrEqual(44)
      await save.click()
      await expect(save).toHaveAttribute('aria-pressed', 'true')
      await page.getByTestId('quick-view-close').click()
      await expect(
        card(page, 0).locator('.property-card__photo-action').getByRole('button', { pressed: true })
      ).toHaveCount(1)
    })

    // Modo repaso (docs/app/MODO_REPASO.md): ocultar saca el aviso de esta lista, se deshace y se
    // devuelve desde «Ver ocultos».
    test('ocultar pasa al siguiente, se deshace, y los ocultos se devuelven', async ({ page }) => {
      await setup(page)
      await openFromButton(page, 0)
      await expect(position(page)).toHaveText('Aviso 1 de 6')
      const hide = page.getByTestId('quick-view-hide')
      await expect(hide).toHaveText('Ocultar')
      await hide.click()
      // El siguiente pasa a ser el primero de una lista de cinco.
      await expect(title(page)).toHaveText('Apartamento luminoso de prueba 2')
      await expect(position(page)).toHaveText('Aviso 1 de 5')
      // Dice qué pasó y se deshace ahí mismo, sin tapar el pie: Ocultar se vuelve a tocar enseguida.
      const undoNotice = page.getByTestId('quick-view-undo-notice')
      await expect(undoNotice).toContainText('Aviso oculto. No vuelve a aparecer en esta lista.')
      await hide.click({ trial: true })
      await page.getByTestId('quick-view-undo').click()
      await expect(title(page)).toHaveText('Apartamento luminoso de prueba 1')
      await expect(position(page)).toHaveText('Aviso 1 de 6')
      await expect(undoNotice).toHaveCount(0)

      // Ocultar de nuevo y cerrar: la tarjeta sale de la grilla y queda el aviso para devolverla.
      await hide.click()
      await expect(title(page)).toHaveText('Apartamento luminoso de prueba 2')
      await page.getByTestId('quick-view-close').click()
      await expect(quickView(page)).toBeHidden()
      await expect(card(page, 0)).toBeHidden()
      await expect(page.locator('.rental-card:visible')).toHaveCount(5)
      const notice = page.getByTestId('hidden-notice')
      await expect(notice).toContainText('Ocultaste 1 aviso.')
      await page.getByTestId('hidden-notice-open').click()
      await page.getByTestId('hidden-notice-all').click()
      await expect(card(page, 0)).toBeVisible()
      await expect(notice).toHaveCount(0)
    })

    test('las cartas guardan, ocultan y la elección queda para la próxima vez', async ({
      page,
    }) => {
      await setup(page)
      await openFromButton(page, 0)
      // La ayuda de la primera vez ofrece las cartas; la ficha es la vista por defecto.
      await expect(page.getByTestId('quick-view-hint')).toBeVisible()
      await expect(page.getByTestId('swipe-deck-card')).toHaveCount(0)
      // Las cartas y los guardados viven en «Más opciones», para no llenar la barra de íconos.
      await page.getByTestId('quick-view-more').click()
      await page.getByTestId('quick-view-layout').click()
      // El menú se cierra con una transición que tapa la carta: esperar a que se vaya.
      await expect(page.getByTestId('quick-view-layout')).toBeHidden()
      const deckCard = page.getByTestId('swipe-deck-card')
      await expect(deckCard).toBeVisible()
      await expect(deckCard).toContainText('Apartamento luminoso de prueba 1')

      // Cada gesto tiene su botón, con 44 px o más para el dedo.
      for (const id of ['swipe-deck-hide', 'swipe-deck-save', 'swipe-deck-details']) {
        const box = (await page.getByTestId(id).boundingBox())!
        expect(box.width, id).toBeGreaterThanOrEqual(44)
        expect(box.height, id).toBeGreaterThanOrEqual(44)
      }

      // Guardar pasa a la siguiente carta y suma al contador de guardados.
      await page.getByTestId('swipe-deck-save').click()
      await expect(deckCard).toContainText('Apartamento luminoso de prueba 2')
      await page.getByTestId('quick-view-more').click()
      await expect(page.getByTestId('quick-view-saved')).toContainText('1')
      await page.keyboard.press('Escape')
      await expect(page.getByTestId('quick-view-saved')).toBeHidden()
      // Ocultar también pasa, y el botón de deshacer de la carta la devuelve.
      await page.getByTestId('swipe-deck-hide').click()
      await expect(deckCard).toContainText('Apartamento luminoso de prueba 3')
      await page.getByTestId('swipe-deck-undo').click()
      await expect(deckCard).toContainText('Apartamento luminoso de prueba 2')

      // La elección queda: al volver a abrir, cartas.
      await page.getByTestId('quick-view-close').click()
      await expect(quickView(page)).toBeHidden()
      await openFromButton(page, 3)
      await expect(page.getByTestId('swipe-deck-card')).toContainText(
        'Apartamento luminoso de prueba 4'
      )
      // «Ver ficha» vuelve a la ficha corta del mismo aviso.
      await page.getByTestId('quick-view-more').click()
      await page.getByTestId('quick-view-layout').click()
      await expect(page.getByTestId('swipe-deck-card')).toHaveCount(0)
      await expect(title(page)).toHaveText('Apartamento luminoso de prueba 4')
    })

    test('Atrás la cierra y no saca de la lista; con el visor abierto, cierra sólo el visor', async ({
      page,
    }) => {
      await setup(page)
      const listUrl = page.url()

      // Un clic de verdad: sin un gesto de la persona el navegador saltea la entrada del historial.
      await openFromButton(page, 0)
      await expect(quickView(page)).toBeVisible()
      await expectOverlayDepth(page, 1)
      await page.goBack()
      await expect(quickView(page)).toBeHidden()
      expect(page.url()).toBe(listUrl)
      await expect(page.locator('.rental-card')).toHaveCount(6)
      await expectFocusIn(card(page, 0))

      // Anidados: Atrás cierra el visor a pantalla completa y deja la vista rápida.
      await openFromButton(page, 0)
      await expect(quickView(page)).toBeVisible()
      await page.getByTestId('gallery-fullscreen').click()
      const viewer = page.locator('.photo-viewer')
      await expect(viewer).toBeVisible()
      await expect(page.getByTestId('photo-viewer-download')).toHaveCount(0)
      await expectOverlayDepth(page, 2)
      await page.goBack()
      await expect(viewer).toBeHidden()
      await expect(quickView(page)).toBeVisible()
      expect(page.url()).toBe(listUrl)
      await page.goBack()
      await expect(quickView(page)).toBeHidden()
      expect(page.url()).toBe(listUrl)

      // Cerrada a mano consumió su entrada: el Atrás que sigue sí sale de la lista.
      await openFromButton(page, 0)
      await expect(quickView(page)).toBeVisible()
      await expectOverlayDepth(page, 1)
      await page.getByTestId('quick-view-close').click()
      await expect(quickView(page)).toBeHidden()
      await expectOverlayDepth(page, 0)
      await page.goBack()
      await expect(page).toHaveURL(/\/acerca$/)
    })

    test('anterior y siguiente pasan de aviso, y el foco vuelve al último que se miró', async ({
      page,
    }) => {
      await setup(page)
      await openFromButton(page, 0)
      await expect(position(page)).toHaveText('Aviso 1 de 6')
      await expect(page.getByTestId('quick-view-prev')).toBeDisabled()

      await page.getByTestId('quick-view-next').click()
      await expect(position(page)).toHaveText('Aviso 2 de 6')
      await expect(title(page)).toHaveText('Apartamento luminoso de prueba 2')
      // Un lugar sin datos de barrio lo dice en una línea, en vez de dejar un hueco.
      const zone = page.getByTestId('rental-quick-zone')
      await expect(zone).toContainText('Todavía no tenemos datos del barrio')
      await expect(zone.getByTestId('rental-zone-bars')).toHaveCount(0)
      // Un solo portal: un renglón.
      await expect(page.getByTestId('rental-offers').locator('a')).toHaveCount(1)

      // Con el teclado, fuera de la galería, las flechas también pasan de aviso.
      await page.getByTestId('quick-view-next').focus()
      await page.keyboard.press('ArrowRight')
      await expect(position(page)).toHaveText('Aviso 3 de 6')
      await page.keyboard.press('ArrowLeft')
      await expect(position(page)).toHaveText('Aviso 2 de 6')
      await page.getByTestId('quick-view-next').click()
      await expect(position(page)).toHaveText('Aviso 3 de 6')
      await expect(zone.getByTestId('rental-zone-bars')).toBeVisible()

      await page.getByTestId('quick-view-close').click()
      await expect(quickView(page)).toBeHidden()
      await expectFocusIn(card(page, 2))
      await expect(card(page, 2)).toBeInViewport()
    })

    test('«Ver ficha completa» lleva a la ficha y Atrás vuelve a la lista en ese aviso', async ({
      page,
    }) => {
      await setup(page)
      const listUrl = page.url()
      await openFromButton(page, 3)
      await expect(title(page)).toHaveText('Apartamento luminoso de prueba 4')
      await page.getByTestId('quick-view-detail').click()
      await expect(page).toHaveURL(new RegExp(`/alquileres/${slug(3)}$`))

      await page.goBack()
      await expect(page).toHaveURL(listUrl)
      await expect(page.locator('.rental-card')).toHaveCount(6)
      // La vista rápida no se reabre sola, y la lista quedó parada en el aviso que se abrió.
      await expect(quickView(page)).toBeHidden()
      await expect(card(page, 3)).toBeInViewport()
    })

    test('completa la galería con un solo pedido, y si no contesta deja lo de la lista', async ({
      page,
    }) => {
      const state = await setup(page)

      // Más fotos que las que mandó la lista: el contador ya dice cuántas son y se piden una vez.
      await openFromButton(page, 0)
      await expect(page.locator('.dir-gallery__counter')).toHaveText('Foto 1 de 4')
      await expect(page.locator('.dir-gallery__credit')).toHaveText('Foto: InfoCasas')
      await expect.poll(() => state.galleryReads[slug(0)]).toBe(1)
      // Ir y volver a ese aviso no vuelve a pedirla.
      await page.getByTestId('quick-view-next').click()
      await expect(position(page)).toHaveText('Aviso 2 de 6')
      await page.getByTestId('quick-view-prev').click()
      await expect(position(page)).toHaveText('Aviso 1 de 6')
      await expect(page.locator('.dir-gallery__counter')).toHaveText('Foto 1 de 4')
      expect(state.galleryReads[slug(0)]).toBe(1)

      // La lista ya mandó todas sus fotos: no se pide nada.
      await page.getByTestId('quick-view-next').click()
      await page.getByTestId('quick-view-next').click()
      await expect(position(page)).toHaveText('Aviso 3 de 6')
      await expect(page.locator('.dir-gallery__counter')).toHaveCount(0)
      expect(state.galleryReads[slug(1)]).toBeUndefined()
      expect(state.galleryReads[slug(2)]).toBeUndefined()

      // Una galería que no contesta: lo de la lista sigue a la vista y se puede reintentar.
      await page.getByTestId('quick-view-next').click()
      await page.getByTestId('quick-view-next').click()
      await expect(position(page)).toHaveText('Aviso 5 de 6')
      const retry = page.getByTestId('rental-quick-retry')
      await expect(retry).toBeVisible()
      await expect(quickView(page)).toContainText('No pudimos traer el resto de las fotos.')
      await expect(page.getByTestId('quick-view-price')).toContainText(/\$\s24\.000/)
      await expect(page.locator('.dir-gallery__photo').first()).toBeVisible()
      state.galleryDown = false
      await retry.click()
      await expect(retry).toHaveCount(0)
      await expect(page.locator('.dir-gallery__counter')).toHaveText('Foto 1 de 3')
    })

    test('nada se sale de costado ni se parte', async ({ page }) => {
      await setup(page)
      await openFromButton(page, 0)
      await expect(page.getByTestId('rental-offers')).toBeVisible()
      await expect(page.getByTestId('rental-zone-bars')).toBeVisible()

      const overflow = await page.evaluate(() => {
        const root = document.querySelector('.quick-view')!
        const frame = root.getBoundingClientRect()
        const wide = [...root.querySelectorAll<HTMLElement>('*')]
          // La tira de fotos se desliza a propósito: lo que tiene adentro no cuenta.
          .filter(element => !element.closest('.v-window, .dir-gallery__thumbs, .d-sr-only'))
          .filter(element => {
            const box = element.getBoundingClientRect()
            return box.width > 0 && (box.left < frame.left - 0.5 || box.right > frame.right + 0.5)
          })
          .map(element => element.className || element.tagName)
        const scroller = root.querySelector('.quick-view__scroll, .quick-view__body')!
        return {
          wide,
          page: document.documentElement.scrollWidth - window.innerWidth,
          frame: frame.right - window.innerWidth,
          body: scroller.scrollWidth - scroller.clientWidth,
        }
      })
      expect(overflow.wide).toEqual([])
      expect(overflow.page).toBeLessThanOrEqual(0)
      expect(overflow.frame).toBeLessThanOrEqual(0.5)
      expect(overflow.body).toBeLessThanOrEqual(0)

      // «$ 24.000» en un renglón: el signo nunca queda solo al final de uno.
      const lines = await page.getByTestId('quick-view-price').evaluate(element => {
        const range = document.createRange()
        range.selectNodeContents(element.firstChild!)
        return range.getClientRects().length
      })
      expect(lines).toBe(1)
    })
  })
}

// 22/12/2026: el precio quedaba bajo el pie en un teléfono bajo y había que deslizar para verlo.
for (const [width, height] of [
  [360, 640],
  [360, 560],
  [412, 780],
] as const) {
  test(`en un teléfono de ${width} × ${height} el precio se ve al abrir y no se corre`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await setup(page)
    await openFromButton(page, 0)
    // La peor situación: la primera vez, con la línea de ayuda ocupando su lugar.
    await expect(page.getByTestId('quick-view-hint')).toBeVisible()
    const price = page.getByTestId('quick-view-price')
    const bottomGap = () =>
      page.evaluate(() => {
        const range = document.createRange()
        range.selectNodeContents(
          document.querySelector('[data-testid=quick-view-price]')!.firstChild!
        )
        const foot = document.querySelector('.quick-view__actions')!.getBoundingClientRect().top
        return foot - range.getBoundingClientRect().bottom
      })
    expect(await bottomGap()).toBeGreaterThan(0)
    const before = (await price.boundingBox())!.y
    // La galería entera llega después de abrir: no puede correr lo que ya se estaba leyendo.
    await expect(page.locator('.dir-gallery__counter')).toHaveText('Foto 1 de 4')
    await expect(page.locator('.quick-view .v-window-item')).toHaveCount(4)
    expect((await price.boundingBox())!.y).toBeCloseTo(before, 0)
    // Ocupa toda la pantalla: un velo gris detrás sólo se veía como un parpadeo.
    await expect(page.locator('.quick-view-dialog > .v-overlay__scrim')).toHaveCount(0)
    // La foto sigue siendo lo primero y lo más grande que se ve.
    const stage = (await page.locator('.quick-view .dir-gallery__stage').boundingBox())!
    expect(stage.height).toBeGreaterThanOrEqual(160)
    expect(stage.height).toBeLessThanOrEqual(width * 0.75 + 1)
  })
}

// 24/12/2026: la tarjeta de un aviso de Facebook trae una foto y las demás llegan después de abrir.
// La tira de miniaturas aparecía ahí: el popup crecía, se volvía a centrar y movía los botones.
for (const height of [720, 900]) {
  test(`las miniaturas que llegan tarde no mueven el popup · 1280 × ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height })
    await setup(page)
    let answer = () => {}
    const asked = new Promise<void>(resolve => (answer = resolve))
    await page.route('**/api/facebook/aviso/1234567890', async route => {
      await asked
      await route.fulfill({
        json: {
          status: 'ok',
          state: null,
          photos: ['uno', 'dos', 'tres', 'cuatro'].map(name => ({
            url: photoUrl(`facebook-${name}`),
            width: 960,
            height: 720,
          })),
          description: 'Texto del vendedor que también llega tarde. '.repeat(12),
          condition: null,
          brand: null,
          readAt: observedAt,
        },
      })
    })
    await openFromButton(page, 5)
    await expect(quickView(page)).toBeVisible()
    await expect(page.getByTestId('rental-quick-zone')).toBeVisible()
    const boxes = () =>
      Promise.all(
        ['.quick-view', '.dir-gallery__stage', '.quick-view__actions'].map(selector =>
          page.locator(selector).boundingBox()
        )
      )
    await expect(page.locator('.dir-gallery__thumb')).toHaveCount(0)
    const before = await boxes()
    answer()
    await expect(page.locator('.dir-gallery__thumb')).toHaveCount(4)
    expect(await boxes()).toEqual(before)
    // La tira entra entera en el lugar que tenía reservado.
    const strip = (await page.locator('.dir-gallery__strip').boundingBox())!
    expect(strip.y + strip.height).toBeLessThanOrEqual(before[0]!.y + before[0]!.height + 0.5)
  })
}

test('con Ctrl, la foto abre la ficha en otra pestaña y no la vista rápida', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await setup(page)
  const opened = context.waitForEvent('page')
  await card(page, 0)
    .locator('.photo-carousel__slide')
    .first()
    .click({ modifiers: ['ControlOrMeta'] })
  const tab = await opened
  await tab.waitForURL(/\/alquileres\//)
  expect(new URL(tab.url()).pathname).toBe(`/alquileres/${slug(0)}`)
  await tab.close()
  await expect(quickView(page)).toHaveCount(0)
})

// Capturas para revisar a ojo (claro y oscuro, teléfono y computadora). No afirman nada sobre el
// aspecto: quedan en `test-results` del CI, que es donde se mira un cambio visual de este repo.
for (const theme of ['light', 'dark'] as const) {
  for (const size of sizes) {
    test(`capturas de la tarjeta y la vista rápida · ${theme} · ${size.width}px`, async ({
      page,
    }, info) => {
      await page.setViewportSize({ width: size.width, height: size.height })
      await page.addInitScript(value => {
        try {
          localStorage.setItem('cu_theme', value)
        } catch {
          // Sin almacenamiento queda el tema por defecto.
        }
      }, theme)
      await setup(page)
      await card(page, 0).scrollIntoViewIfNeeded()
      await page.screenshot({ path: info.outputPath(`lista-${theme}-${size.width}.png`) })
      await card(page, 0).screenshot({
        path: info.outputPath(`tarjeta-${theme}-${size.width}.png`),
      })
      await card(page, 1).screenshot({
        path: info.outputPath(`tarjeta-2-${theme}-${size.width}.png`),
      })

      await openFromButton(page, 0)
      await expect(quickView(page)).toBeVisible()
      await expect(page.getByTestId('rental-quick-zone')).toBeVisible()
      await page.waitForTimeout(600)
      await page.screenshot({ path: info.outputPath(`vista-rapida-${theme}-${size.width}.png`) })
      // Lo que queda debajo de la primera pantalla: el barrio y los portales.
      await page.getByTestId('rental-offers').scrollIntoViewIfNeeded()
      await page.waitForTimeout(300)
      await page.screenshot({
        path: info.outputPath(`vista-rapida-abajo-${theme}-${size.width}.png`),
      })
    })
  }
}
