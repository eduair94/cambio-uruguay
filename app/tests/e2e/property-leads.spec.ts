import { expect, test, type Page } from '@playwright/test'

// /contactos-inmobiliarios-uruguay (y /contactos-autos-uruguay, la misma mesa en LeadDesk) salió el 8/12/2026 con un `<template #item>` que pisaba TODAS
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
