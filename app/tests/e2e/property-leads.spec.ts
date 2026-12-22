import { expect, test, type Page } from '@playwright/test'

// /contactos-inmobiliarios-uruguay (y las de autos y productos, la misma mesa en LeadDesk) salió el 8/12/2026 con un `<template #item>` que pisaba TODAS
// las filas: en escritorio cada contacto era un <div> suelto dentro de <tbody>, bajo nueve
// encabezados que no correspondían a nada. Este spec dibuja la tabla con una respuesta fija de la
// API y mira las dos formas que tiene que tomar: filas de verdad en escritorio y fichas apiladas
// en el teléfono, sin deslizarse de costado en ninguna.

const ROWS = Array.from({ length: 3 }, (_, index) => ({
  id: `fixture-${index}`,
  listingId: `infocasas-${index}`,
  phone: '+598 99 *** 123',
  masked: true,
  origin: 'ui_whatsapp',
  operation: index === 1 ? 'sale' : 'rent',
  sellerType: 'inmobiliaria',
  agency: `Inmobiliaria de prueba ${index}`,
  title:
    'Apartamento de 2 dormitorios con balcón al frente y garaje en Pocitos, cerca de la rambla',
  department: 'Montevideo',
  neighborhood: 'Pocitos',
  propertyType: 'apartamento',
  bedrooms: 2,
  price: index === 1 ? 185000 : 32000,
  currency: index === 1 ? 'USD' : 'UYU',
  observedAt: '2026-12-07T15:00:00.000Z',
  url: `https://www.infocasas.com.uy/aviso-${index}`,
  propertyKey: null,
}))

async function mockApi(page: Page) {
  await page.route('**/api/property-leads?**', route =>
    route.fulfill({
      json: {
        rows: ROWS,
        total: 716,
        pages: 29,
        access: { full: false, signedIn: false },
      },
    })
  )
}

async function slides(page: Page) {
  return page.evaluate(() => {
    const wrapper = document.querySelector('.lead-desk__table .v-table__wrapper')
    return {
      page: document.documentElement.scrollWidth > window.innerWidth,
      table: wrapper ? wrapper.scrollWidth > wrapper.clientWidth + 1 : true,
      // Si algo se sale, quién: sin esto la falla sólo dice «true».
      wider: [...document.querySelectorAll('.lead-desk *')]
        .filter(el => el.getBoundingClientRect().right > window.innerWidth + 1)
        .slice(0, 5)
        .map(el => `${el.tagName}.${String(el.className).slice(0, 60)}`),
    }
  })
}

test.setTimeout(120_000)

// 960 px es el corte del sitio (vuetifyDefaults): de ahí para arriba, tabla.
for (const width of [1280, 1024]) {
  test(`escritorio a ${width} px: una fila de tabla por contacto, cinco columnas`, async ({
    page,
  }) => {
    await mockApi(page)
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/contactos-inmobiliarios-uruguay')
    const body = page.locator('.lead-desk__table tbody')
    await expect(body.locator('> tr')).toHaveCount(ROWS.length, { timeout: 45_000 })
    await expect(body.locator('> div')).toHaveCount(0)
    await expect(page.locator('.lead-desk__table thead th')).toHaveCount(5)
    await expect(body.locator('> tr').first().locator('> td')).toHaveCount(5)
    await expect(
      page.getByRole('link', { name: /Apartamento de 2 dormitorios/ }).first()
    ).toBeVisible()
    await expect(page.getByText('716 contactos')).toBeVisible()
    expect(await slides(page)).toEqual({ page: false, table: false, wider: [] })
    await page
      .locator('.lead-desk')
      .screenshot({ path: test.info().outputPath(`contactos-${width}.png`) })
  })
}

for (const width of [360, 740]) {
  test(`teléfono a ${width} px: fichas apiladas sin deslizarse`, async ({ page }) => {
    await mockApi(page)
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/contactos-inmobiliarios-uruguay')
    const rows = page.locator('.lead-desk__table tbody > tr.v-data-table__tr--mobile')
    await expect(rows).toHaveCount(ROWS.length, { timeout: 45_000 })
    await expect(rows.first().locator('td.cu-cell-title')).toContainText('Inmobiliaria de prueba 0')
    expect(await slides(page)).toEqual({ page: false, table: false, wider: [] })
    await page
      .locator('.lead-desk')
      .screenshot({ path: test.info().outputPath(`contactos-${width}.png`) })
  })
}

test('un filtro vuelve a pedir la lista sin tocar «Aplicar»', async ({ page }) => {
  const asked: string[] = []
  await page.route('**/api/property-leads?**', route => {
    asked.push(new URL(route.request().url()).search)
    return route.fulfill({
      json: { rows: ROWS, total: 3, pages: 1, access: { full: false, signedIn: false } },
    })
  })
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/contactos-inmobiliarios-uruguay')
  await expect(page.locator('.lead-desk__table tbody > tr')).toHaveCount(ROWS.length, {
    timeout: 45_000,
  })
  await page.getByRole('button', { name: /Filtros/ }).click()
  await page.getByLabel('Barrio', { exact: true }).fill('Pocitos')
  await expect.poll(() => asked.some(search => search.includes('neighborhood=Pocitos'))).toBe(true)
})

test('un enlace con filtros abre la mesa ya filtrada', async ({ page }) => {
  const asked: string[] = []
  await page.route('**/api/property-leads?**', route => {
    asked.push(new URL(route.request().url()).search)
    return route.fulfill({
      json: { rows: ROWS, total: 3, pages: 1, access: { full: false, signedIn: false } },
    })
  })
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/contactos-inmobiliarios-uruguay?operation=rent&department=Montevideo&wa=yes')
  await expect(page.locator('.lead-desk__table tbody > tr')).toHaveCount(ROWS.length, {
    timeout: 45_000,
  })
  expect(asked[0]).toContain('operation=rent')
  expect(asked[0]).toContain('department=Montevideo')
  expect(asked[0]).toContain('wa=yes')
})

test('sin aporte ofrece desbloquear, y la libreta del celular pide el aporte', async ({ page }) => {
  await mockApi(page)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/contactos-inmobiliarios-uruguay')
  await expect(page.getByTestId('lead-unlock')).toBeVisible({ timeout: 45_000 })
  await expect(page.getByRole('link', { name: 'Ver los números completos' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ver el número completo' }).first()).toBeVisible()
  await page.getByRole('button', { name: /Filtros/ }).click()
  await page.getByTestId('lead-download').click()
  await expect(page.getByTestId('lead-download-advertisers')).toBeVisible()
  await expect(page.getByTestId('lead-download-vcf')).toContainText('Con el aporte')
})

test('si la API falla, lo dice y deja reintentar', async ({ page }) => {
  await page.route('**/api/property-leads?**', route => route.fulfill({ status: 503, body: '' }))
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/contactos-inmobiliarios-uruguay')
  await expect(page.getByText('No se pudieron leer los contactos.')).toBeVisible({
    timeout: 45_000,
  })
  await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible()
})

const CAR_ROWS = Array.from({ length: 3 }, (_, index) => ({
  id: `car-${index}`,
  listingId: `ml-${index}`,
  phone: '+598 99 *** 456',
  masked: true,
  origin: 'advert_text',
  sellerType: index === 1 ? 'private' : 'dealer',
  dealerName: index === 1 ? null : `Automotora de prueba ${index}`,
  source: 'mercadolibre',
  sourceName: 'Mercado Libre',
  brand: 'Toyota',
  model: 'Hilux',
  title: 'Toyota Hilux 2.8 Srx 4x4 Automática impecable, único dueño, service oficial al día',
  year: 2018,
  km: 98000,
  price: 32990,
  currency: 'USD',
  fuel: 'diesel',
  bodyType: 'pickup',
  department: 'Montevideo',
  neighborhood: null,
  observedAt: '2026-12-07T15:00:00.000Z',
  url: `https://auto.mercadolibre.com.uy/MLU-${index}`,
}))

for (const width of [1280, 360]) {
  test(`autos a ${width} px: la misma mesa, sin deslizarse`, async ({ page }) => {
    await page.route('**/api/car-leads?**', route =>
      route.fulfill({
        json: { rows: CAR_ROWS, total: 3, pages: 1, access: { full: false, signedIn: false } },
      })
    )
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/contactos-autos-uruguay')
    const rows = page.locator('.lead-desk__table tbody > tr')
    await expect(rows).toHaveCount(CAR_ROWS.length, { timeout: 45_000 })
    await expect(page.locator('.lead-desk__table tbody > div')).toHaveCount(0)
    await expect(rows.first().locator('td.cu-cell-title')).toContainText('Toyota Hilux 2018')
    expect(await slides(page)).toEqual({ page: false, table: false, wider: [] })
    await page
      .locator('.lead-desk')
      .screenshot({ path: test.info().outputPath(`autos-${width}.png`) })
  })
}

const PRODUCT_ROWS = Array.from({ length: 3 }, (_, index) => ({
  id: `fb:${index}`,
  phone: '+598 99 *** 456',
  masked: true,
  source: 'facebook',
  category: index === 1 ? 'computadora' : 'moto',
  categoryLabel: index === 1 ? 'Computadora' : 'Moto',
  title: 'Yumbo City 125 impecable, papeles al día, con casco y baúl de regalo',
  condition: 'used',
  sellerType: 'private',
  price: 42000,
  currency: 'UYU',
  department: 'Canelones',
  location: 'Las Piedras',
  observedAt: '2026-12-20T15:00:00.000Z',
  url: `https://www.facebook.com/marketplace/item/${index}/`,
  whatsapp: index === 0 ? true : null,
}))

for (const width of [1280, 740, 360]) {
  test(`productos a ${width} px: la misma mesa, con varias opciones por filtro`, async ({
    page,
  }) => {
    const asked: string[] = []
    await page.route('**/api/product-leads?**', route => {
      asked.push(new URL(route.request().url()).search)
      return route.fulfill({
        json: {
          rows: PRODUCT_ROWS,
          total: 3,
          pages: 1,
          access: { full: false, signedIn: false },
          categories: [
            { value: 'moto', label: 'Moto', count: 61 },
            { value: 'computadora', label: 'Computadora', count: 40 },
          ],
        },
      })
    })
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/contactos-productos-uruguay')
    const rows = page.locator('.lead-desk__table tbody > tr')
    await expect(rows).toHaveCount(PRODUCT_ROWS.length, { timeout: 45_000 })
    await expect(rows.first().locator('td.cu-cell-title')).toContainText('Yumbo City 125')
    const tabTops = await page
      .locator('.lead-desk__tabs .v-tab')
      .evaluateAll(tabs => tabs.map(tab => Math.round(tab.getBoundingClientRect().top)))
    expect(tabTops).toHaveLength(3)
    expect(new Set(tabTops).size).toBe(1)
    await page.getByRole('button', { name: /Filtros/ }).click()
    await page.getByTestId('lead-filter-category').locator('input').click()
    await page.getByRole('option', { name: /Moto/ }).click()
    await page.getByRole('option', { name: /Computadora/ }).click()
    await expect
      .poll(() => asked.some(search => search.includes('category=moto%2Ccomputadora')))
      .toBe(true)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('listbox')).toHaveCount(0)
    expect(await slides(page)).toEqual({ page: false, table: false, wider: [] })
    await page
      .locator('.lead-desk')
      .screenshot({ path: test.info().outputPath(`productos-${width}.png`) })
  })
}

// El popup de WhatsApp de una fila (LeadWhatsappDialog.vue, 9/12/2026): lo que dijo el checker y,
// con el número completo, el perfil de la cuenta y el botón para escribir. Con `TABLE_AUDIT_SHOTS=1`
// guarda capturas en los dos temas, a 390 y 1280 px.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const FULL_ROWS = ROWS.map(row => ({
  ...row,
  phone: '+598 99 000 123',
  masked: false,
  whatsapp: true,
}))
const DETAIL = {
  phone: '+598 99 000 123',
  masked: false,
  status: 'yes',
  lineType: 'MOBILE',
  checkedAt: '2026-12-09T11:42:00.000Z',
  isBusiness: true,
  profileAt: '2026-12-09T12:10:00.000Z',
  waUrl: 'https://wa.me/59899000123?text=Hola',
  profile: {
    name: 'Inmobiliaria de prueba 0',
    about: 'Atendemos de lunes a sábado',
    aboutHistory: [
      { about: 'Atendemos de lunes a sábado', date: '2026-10-01T00:00:00.000Z' },
      { about: 'De vacaciones hasta el 15', date: '2026-01-05T00:00:00.000Z' },
    ],
    photoUrl: null,
    isEnterprise: false,
    isVerified: false,
    business: {
      name: 'Inmobiliaria de prueba 0',
      description: 'Alquiler y venta de inmuebles en Montevideo y la Costa de Oro desde 1998.',
      categories: ['Real Estate'],
      email: 'contacto@inmobiliaria-de-prueba.com.uy',
      websites: ['https://inmobiliaria-de-prueba.com.uy/'],
      address: 'Avenida Brasil 2500, Pocitos, Montevideo',
      location: null,
      hours: { mon: '09:00–18:00', tue: '09:00–18:00', sat: 'open_24h', sun: 'closed' },
      memberSince: '2022-01-25T22:27:17.000Z',
      verifiedLevel: 'low',
      official: false,
      linkedToFacebook: false,
    },
  },
}

async function openWhatsapp(page: Page, theme: 'dark' | 'light' = 'dark') {
  await page.addInitScript(value => localStorage.setItem('cu_theme', value), theme)
  await page.route('**/api/property-leads?**', route =>
    route.fulfill({
      json: { rows: FULL_ROWS, total: 3, pages: 1, access: { full: true, signedIn: true } },
    })
  )
  await page.route('**/api/lead-whatsapp?**', route => route.fulfill({ json: DETAIL }))
  await page.goto('/contactos-inmobiliarios-uruguay')
  await page.getByTestId('lead-whatsapp-open').first().click({ timeout: 45_000 })
  const dialog = page.getByTestId('lead-whatsapp-dialog')
  await expect(dialog).toBeVisible()
  return dialog
}

test('el popup de WhatsApp muestra el perfil de la empresa y el botón para escribir', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  const dialog = await openWhatsapp(page)
  await expect(dialog.getByRole('heading', { name: 'WhatsApp del contacto' })).toBeVisible()
  await expect(dialog.getByText('Tiene WhatsApp')).toBeVisible()
  await expect(dialog.getByText('Cuenta de empresa')).toBeVisible()
  await expect(dialog.getByText('Inmobiliaria', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('link', { name: /Avenida Brasil 2500/ })).toBeVisible()
  await expect(
    dialog.getByRole('link', { name: 'inmobiliaria-de-prueba.com.uy', exact: true })
  ).toBeVisible()
  await expect(dialog.getByText('Abierto las 24 horas')).toBeVisible()
  await expect(dialog.getByTestId('lead-whatsapp-write')).toHaveAttribute('href', DETAIL.waUrl)
  if (SHOTS)
    await page.screenshot({
      path: 'test-results/leads/whatsapp-1280-dark.png',
      animations: 'disabled',
    })
  // Atrás cierra el popup y deja la mesa donde estaba.
  await page.goBack()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/contactos-inmobiliarios-uruguay/)
})

for (const theme of ['dark', 'light'] as const) {
  test(`el popup de WhatsApp entra en un teléfono (${theme})`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    const dialog = await openWhatsapp(page, theme)
    await expect(dialog.getByTestId('lead-whatsapp-write')).toBeVisible()
    const overflow = await dialog.evaluate(el => {
      const card = el.getBoundingClientRect()
      return [...el.querySelectorAll('*')]
        .filter(child => child.getBoundingClientRect().right > card.right + 1)
        .slice(0, 5)
        .map(child => `${child.tagName}.${String(child.className).slice(0, 60)}`)
    })
    expect(overflow).toEqual([])
    if (SHOTS) {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.waitForTimeout(400)
      await page.screenshot({ path: `test-results/leads/whatsapp-390-${theme}.png` })
    }
  })
}

test('con el número censurado el popup no trae perfil y el botón queda apagado', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await mockApi(page)
  await page.route('**/api/lead-whatsapp?**', route =>
    route.fulfill({
      json: {
        ...DETAIL,
        phone: '+598 99 *** 123',
        masked: true,
        profile: null,
        profileAt: null,
        waUrl: null,
      },
    })
  )
  await page.goto('/contactos-inmobiliarios-uruguay')
  await page.getByTestId('lead-whatsapp-open').first().click({ timeout: 45_000 })
  const dialog = page.getByTestId('lead-whatsapp-dialog')
  await expect(dialog.getByText(/se ven con el número completo/)).toBeVisible()
  await expect(dialog.getByTestId('lead-whatsapp-write')).toBeDisabled()
  if (SHOTS)
    await page.screenshot({
      path: 'test-results/leads/whatsapp-masked-1280.png',
      animations: 'disabled',
    })
})
