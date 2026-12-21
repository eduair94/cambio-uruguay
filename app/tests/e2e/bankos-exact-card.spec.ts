import { expect, test, type Page } from '@playwright/test'

// «¿Cuánto me toca con MI tarjeta?» en /descuentos-con-tarjeta-uruguay: el producto elegido cambia
// el número de la fila y del pin, lo que pide otro producto sale de la lista (y se puede volver a
// mostrar), y la lista sigue al mapa cuando la persona lo mueve.
//
// La API va simulada: el CI no tiene base ni salida a la fuente. Con `TABLE_AUDIT_SHOTS=1` (la
// entrada `shots` del workflow e2e) guarda capturas en los dos temas, escritorio y teléfono.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'

test.setTimeout(150_000)

const scotia = (credit: string) => ({
  bankId: 'scotiabank',
  bankName: 'Scotiabank',
  color: '#EC111A',
  creditDescription: credit,
  debitDescription: null,
  hasCredit: true,
  hasDebit: false,
  availableDays: null,
  matchedKinds: ['credit'],
})
const store = (id: string, name: string, lat: number, lng: number, credit: string) => ({
  locationId: id,
  brandId: id,
  brandName: name,
  categories: ['Restaurantes'],
  keywords: [],
  rating: 4.6,
  lat,
  lng,
  banks: [scotia(credit)],
  otherBanks: [],
})
const ITEMS = [
  store(
    'cafe-centro',
    'Café del Centro',
    -34.9058,
    -56.1913,
    '15% con Tarjetas de Crédito de Scotiabank y 25% con Crédito Platinum, Infinite, Gold'
  ),
  store(
    'parrilla-este',
    'Parrilla del Este',
    -34.9623,
    -54.9431,
    '30% con Tarjetas de Crédito de Scotiabank y 50% con Crédito Platinum, Infinite, Gold'
  ),
  store(
    'bistro-salto',
    'Bistró de Salto',
    -31.3833,
    -57.9667,
    '10% con tarjeta de crédito Platinum Card American Express de Scotiabank los jueves y domingos'
  ),
]

async function open(page: Page, theme: 'light' | 'dark' = 'light') {
  await page.addInitScript(mode => {
    localStorage.setItem('cu_theme', mode)
    if (!localStorage.getItem('bankos_cards_v1')) {
      localStorage.setItem('bankos_cards_v1', JSON.stringify(['scotiabank_credit']))
    }
  }, theme)
  await page.route('**/api/bankos/discounts?**', route =>
    route.fulfill({
      json: {
        source: 'live',
        generatedAt: '2026-12-18T12:00:00.000Z',
        banks: ['scotiabank'],
        brandsCount: ITEMS.length,
        locationsCount: ITEMS.length,
        items: ITEMS,
      },
    })
  )
  await page.route('**/api/bankos/brand-info', route => route.fulfill({ json: {} }))
  await page.goto('/descuentos-con-tarjeta-uruguay')
  await expect(page.locator('.comercios-lista .v-list-item')).toHaveCount(3, { timeout: 60_000 })
}

/** Qué hay en el mapa: para leer en el log por qué una captura salió sin pines. */
async function mapState(page: Page) {
  return page.evaluate(() => {
    const map = document.querySelector<HTMLElement>('.locations-map')
    const pane = document.querySelector<HTMLElement>('.leaflet-marker-pane')
    return {
      mapClass: map?.className,
      size: [map?.clientWidth, map?.clientHeight],
      column: map?.closest('.v-col')?.className,
      markers: pane?.children.length,
      markerHtml: pane?.innerHTML.slice(0, 500),
      mapPane: document.querySelector<HTMLElement>('.leaflet-map-pane')?.style.cssText,
    }
  })
}

const row = (page: Page, name: string) =>
  page.locator('.comercios-lista .v-list-item', { hasText: name })

/**
 * Las opciones de producto de una tarjeta. Con tarjetas guardadas el selector arranca plegado y
 * las opciones van a pedido: el aviso «Decinos cuál tenés…» las abre con su botón «Elegir».
 */
async function productsOf(page: Page, card: string) {
  await page.getByRole('button', { name: 'Elegir', exact: true }).click()
  const products = page.getByRole('group', { name: `Cuál ${card} tenés` })
  await expect(products).toBeVisible()
  return products
}

test('the chosen product sets the number, hides what asks for another card, and the list follows the map', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page)

  // Sin producto elegido: el techo de la frase, y el aviso que invita a elegir.
  await expect(row(page, 'Café del Centro').locator('.comercio-pct__value')).toHaveText('hasta 25%')
  await expect(page.getByText('ves tu porcentaje, no el máximo')).toBeVisible()
  await expect(page.locator('.map-pill__text', { hasText: 'hasta 50%' })).toHaveCount(1)

  // Platinum: su número, firme; el aviso se va; lo que es sólo de American Express sale.
  const products = await productsOf(page, 'Scotiabank Crédito')
  await products.getByRole('button', { name: 'Platinum', exact: true }).click()
  await expect(row(page, 'Café del Centro').locator('.comercio-pct__value')).toHaveText('25%')
  await expect(row(page, 'Parrilla del Este').locator('.comercio-pct__value')).toHaveText('50%')
  await expect(page.getByText('ves tu porcentaje, no el máximo')).toHaveCount(0)
  await expect(page.locator('.comercios-lista .v-list-item')).toHaveCount(2)
  await expect(page.getByText('1 comercio pide otra tarjeta del mismo banco.')).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem('bankos_card_products_v1') || '{}'))
    )
    .toEqual({ scotiabank_credit: 'platinum' })
  if (SHOTS) await page.screenshot({ path: test.info().outputPath('exact-desktop-light.png') })

  // Se puede volver a mostrar, y dice por qué no cuenta.
  await page.getByRole('button', { name: 'Mostrar', exact: true }).click()
  await expect(row(page, 'Bistró de Salto')).toContainText('No aplica con el producto que elegiste')
  await page.getByRole('button', { name: 'Ocultar', exact: true }).click()

  // Clásica: el tramo general.
  await products.getByRole('button', { name: 'Clásica', exact: true }).click()
  await expect(row(page, 'Café del Centro').locator('.comercio-pct__value')).toHaveText('15%')

  // «Mayor descuento» ordena por el número de SU tarjeta.
  // El texto elegido tapa al input del VSelect: se abre desde el campo.
  await page
    .locator('.v-select', { has: page.getByRole('combobox', { name: 'Ordenar' }) })
    .locator('.v-field')
    .click()
  await page.getByRole('option', { name: 'Mayor descuento' }).click()
  await expect(page.locator('.comercios-lista .v-list-item').first()).toContainText(
    'Parrilla del Este'
  )

  // Acercar el mapa: la lista pasa a «N lugares en esta zona» y «Ver todos» la devuelve.
  const map = page.locator('.locations-map')
  await map.scrollIntoViewIfNeeded()
  await map.hover()
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, -1200)
  await page.keyboard.up('Control')
  await expect(page.locator('.ranked-panel__title')).toContainText(/lugar(es)? en esta zona/, {
    timeout: 20_000,
  })
  await page.getByRole('button', { name: 'Ver todos', exact: true }).click()
  await expect(page.locator('.ranked-panel__title')).toContainText('Comercios con descuento')

  // El producto elegido sobrevive a recargar.
  await page.reload()
  await expect(row(page, 'Café del Centro').locator('.comercio-pct__value')).toHaveText('15%', {
    timeout: 60_000,
  })
})

test('phone: the product row and the list fit without sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await open(page, 'dark')
  const products = await productsOf(page, 'Scotiabank Crédito')
  await products.getByRole('button', { name: 'Infinite', exact: true }).click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(
    false
  )
  if (SHOTS) {
    await products.scrollIntoViewIfNeeded()
    await page.screenshot({ path: test.info().outputPath('exact-phone-dark-picker.png') })
  }
  console.log('MAPDIAG antes de Lista', JSON.stringify(await mapState(page)))
  await page.locator('.view-toggle').getByRole('button', { name: /Lista/ }).click()
  await expect(row(page, 'Parrilla del Este').locator('.comercio-pct__value')).toHaveText('50%')
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(
    false
  )
  if (SHOTS) {
    await row(page, 'Parrilla del Este').scrollIntoViewIfNeeded()
    await page.screenshot({ path: test.info().outputPath('exact-phone-dark-list.png') })
  }
  // Volver al mapa: los pines siguen ahí, con el porcentaje de la tarjeta elegida.
  await page.locator('.view-toggle').getByRole('button', { name: 'Mapa' }).click()
  await page.locator('.locations-map').scrollIntoViewIfNeeded()
  const pills = page.locator('.locations-map .map-pill__text')
  await pills
    .first()
    .waitFor({ timeout: 10_000 })
    .catch(async () => console.log('MAPDIAG', JSON.stringify(await mapState(page))))
  await expect(pills.first()).toBeVisible({ timeout: 10_000 })
  if (SHOTS) {
    await page.waitForTimeout(800)
    await page.screenshot({ path: test.info().outputPath('exact-phone-dark-map.png') })
  }
})

test('phone: with the map already drawn, list and back keeps the pins', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await open(page, 'dark')
  const pills = page.locator('.locations-map .map-pill__text')
  await expect(pills.first()).toBeVisible({ timeout: 30_000 })
  await page.waitForTimeout(1500)
  await page.locator('.view-toggle').getByRole('button', { name: /Lista/ }).click()
  await expect(row(page, 'Parrilla del Este')).toBeVisible()
  await page.locator('.view-toggle').getByRole('button', { name: 'Mapa' }).click()
  await pills
    .first()
    .waitFor({ timeout: 10_000 })
    .catch(async () => console.log('MAPDIAG dibujado', JSON.stringify(await mapState(page))))
  await expect(pills.first()).toBeVisible({ timeout: 10_000 })
})

test('the picker starts folded with saved cards, and a card toggles from the keyboard', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page)

  // Con tarjetas guardadas la persona viene a ver comercios: el selector arranca plegado y su
  // título dice cuáles tiene.
  const picker = page.locator('.cards-panel .v-expansion-panel-title')
  await expect(picker).toHaveAttribute('aria-expanded', 'false')
  await expect(picker).toContainText('Scotiabank')
  if (SHOTS)
    await page.screenshot({ path: test.info().outputPath('picker-folded-phone-light.png') })

  // Una tecla, un cambio. Como chip con un `@keydown` propio cada tecla alternaba dos veces y la
  // tarjeta quedaba como estaba: no se podía elegir sin mouse.
  await picker.click()
  const debit = page.getByRole('button', { name: 'Scotiabank Débito', exact: true })
  await expect(debit).toHaveAttribute('aria-pressed', 'false')
  await debit.focus()
  await page.keyboard.press('Enter')
  await expect(debit).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Space')
  await expect(debit).toHaveAttribute('aria-pressed', 'false')
  if (SHOTS) await page.screenshot({ path: test.info().outputPath('picker-open-phone-light.png') })

  // «Ver N comercios» cierra el selector: quien lo toca terminó de elegir.
  await page.getByRole('button', { name: /^Ver \d+ comercios$/ }).click()
  await expect(picker).toHaveAttribute('aria-expanded', 'false')
})

for (const theme of ['light', 'dark'] as const) {
  test(`desktop ${theme}: one tile per issuer in a grid, the chosen one marked`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, theme)

    // En escritorio el selector no se pliega: la grilla mide dos o tres renglones.
    await expect(page.locator('.cards-panel .v-expansion-panel-title')).toHaveAttribute(
      'aria-expanded',
      'true'
    )
    // Las fichas llenan el ancho: las dos primeras comparten renglón.
    const tiles = page.locator('.card-picker .bank-tile')
    const [first, second] = [await tiles.nth(0).boundingBox(), await tiles.nth(1).boundingBox()]
    expect(first && second && Math.abs(first.y - second.y) < 1 && second.x > first.x).toBe(true)

    // La ficha del emisor con una tarjeta puesta se marca, y deja de marcarse al sacarla.
    const scotiabank = page.getByRole('group', { name: 'Tarjetas de Scotiabank' })
    const tile = page.locator('.bank-tile', { has: scotiabank })
    await expect(tile).toHaveClass(/bank-tile--on/)
    await expect(page.locator('.card-picker .bank-tile--on')).toHaveCount(1)
    if (SHOTS) {
      await page.locator('.cards-panel').scrollIntoViewIfNeeded()
      await page.screenshot({ path: test.info().outputPath(`picker-desktop-${theme}.png`) })
    }
    await scotiabank.getByRole('button', { name: 'Scotiabank Crédito', exact: true }).click()
    await expect(page.locator('.card-picker .bank-tile--on')).toHaveCount(0)
  })
}

for (const theme of ['light', 'dark'] as const) {
  test(`phone ${theme}: the full-screen sheets leave room under their header`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page, theme)
    await page.locator('.view-toggle').getByRole('button', { name: 'Mapa' }).click()
    await page.getByRole('button', { name: 'Ver el mapa en pantalla completa' }).click()
    // Las hojas iban pegadas al encabezado: el buscador tocaba la línea y el rótulo flotante de
    // «Ordenar» salía cortado (reportado el 19/12/2026).
    const sheets = [
      { open: /^Tarjetas/, first: '.fs-sheet .bank-tile', shot: 'cards' },
      { open: /^Buscar/, first: '.fs-sheet .v-field', shot: 'filters' },
    ]
    for (const sheet of sheets) {
      await page.locator('.fs-bar').getByRole('button', { name: sheet.open }).click()
      const first = page.locator(sheet.first).first()
      await expect(first).toBeVisible()
      const gap = await page.evaluate(selector => {
        const header = document.querySelector('.fs-sheet .cu-dialog-header')
        const content = document.querySelector(selector)
        if (!header || !content) return -1
        return content.getBoundingClientRect().top - header.getBoundingClientRect().bottom
      }, sheet.first)
      expect(gap).toBeGreaterThanOrEqual(12)
      // La hoja sube con una transición: la captura, cuando terminó.
      if (SHOTS) await page.waitForTimeout(400)
      if (SHOTS)
        await page.screenshot({ path: test.info().outputPath(`sheet-${sheet.shot}-${theme}.png`) })
      await page.getByRole('button', { name: 'Volver al mapa' }).click()
      await expect(first).toBeHidden()
    }
  })
}

test('ticking the first card does not make the page jump', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() => localStorage.setItem('bankos_cards_v1', '[]'))
  await page.route('**/api/bankos/discounts?**', route =>
    route.fulfill({
      json: {
        source: 'live',
        generatedAt: '2026-12-18T12:00:00.000Z',
        banks: ['scotiabank'],
        brandsCount: ITEMS.length,
        locationsCount: ITEMS.length,
        items: ITEMS,
      },
    })
  )
  await page.route('**/api/bankos/brand-info', route => route.fulfill({ json: {} }))
  await page.goto('/descuentos-con-tarjeta-uruguay')
  const guide = page.getByRole('heading', { name: 'Cómo se usa' })
  await expect(guide).toBeVisible({ timeout: 60_000 })
  const choice = page.getByRole('button', { name: 'Scotiabank Crédito' })
  await choice.scrollIntoViewIfNeeded()
  // Se mide dentro de la página y con un clic directo: el de Playwright vuelve a hacer scroll si
  // algo se acomodó, y una página que todavía carga corre el botón sin que la guía tenga la culpa.
  await page.waitForTimeout(1500)
  const moved = await choice.evaluate(async el => {
    const top = el.getBoundingClientRect().top
    ;(el as HTMLElement).click()
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    return Math.abs(el.getBoundingClientRect().top - top)
  })
  await expect(choice).toHaveAttribute('aria-pressed', 'true')
  // La guía iba arriba del selector y el primer clic la borraba por encima del dedo. Desde el
  // 21/12/2026 va debajo: se va con la primera tarjeta, le deja el lugar a los comercios y el
  // botón tocado no se mueve.
  expect(moved).toBeLessThan(2)
  await expect(guide).toHaveCount(0)
  await expect(page.locator('.comercios-lista .v-list-item').first()).toBeVisible()
})
