import { expect, test, type Page } from '@playwright/test'

// Los bordes DIBUJADOS de la página son los del layout: el contenido empieza y termina donde
// empiezan y terminan los bloques que el layout agrega después (`.layout-tail`). El fuente lo vigila
// tests/unit/pageWidth.test.ts en todas las páginas; esto mira el resultado en una muestra de las
// formas que existían hasta el 21/12/2026 (tope en la raíz, `style`, columna centrada, ficha).
// Con `TABLE_AUDIT_SHOTS=1` (la entrada `shots` del workflow e2e) deja capturas de cada una.
test.use({ extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' }, serviceWorkers: 'block' })

const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'

const ROUTES = [
  '/novedades',
  '/acerca',
  '/asistente-ia',
  '/buscar-con-ia',
  '/horas-extras-uruguay',
  '/ley-de-usura-uruguay',
  '/garantia-de-alquiler-uruguay',
  '/impuesto-de-primaria-uruguay',
  '/precio-del-boleto-montevideo',
  '/prestamo-hipotecario-uruguay',
  '/contribucion-inmobiliaria-uruguay',
  '/descuentos-con-tarjeta-uruguay/cerca-de-mi',
  '/odoo-tipo-de-cambio-uruguay',
  '/cheques-uruguay',
  '/declarar-compra-exterior-uruguay',
  '/directorios-uruguay',
  '/comparar-plataformas-dolar-uruguay',
  '/banco-o-casa-de-cambio-uruguay',
  '/tarjetas-de-debito-uruguay/oca-blue',
  '/casas-de-cambio',
  '/glosario',
  '/privacidad',
]

/** Bordes interiores (sin el padding) de la página, de su columna centrada y del pie del layout. */
function edges(page: Page) {
  return page.evaluate(() => {
    const inner = (el: Element) => {
      const box = el.getBoundingClientRect()
      const css = getComputedStyle(el)
      return [
        Math.round(box.left + parseFloat(css.paddingLeft)),
        Math.round(box.right - parseFloat(css.paddingRight)),
      ]
    }
    const frame = document.querySelector('.container_custom')
    const root = frame?.querySelector(
      ':scope > .v-container, :scope > :not(.v-container) > .v-container'
    )
    const tail = frame?.querySelector('.layout-tail')
    if (!root || !tail) return null
    const column = root.querySelector(
      ':scope > .v-row:is(.justify--center, .justify-center) > .v-col:only-child'
    )
    const outer = column?.getBoundingClientRect()
    return {
      page: inner(root),
      tail: inner(tail),
      row: column && Math.round(column.parentElement!.getBoundingClientRect().width),
      column: outer && Math.round(outer.width),
    }
  })
}

test.setTimeout(120_000)

for (const route of ROUTES) {
  test(`${route} termina en los bordes del layout`, async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1000 })
    const response = await page.goto(route, { waitUntil: 'domcontentloaded' })
    expect(response?.status()).toBe(200)
    const found = await edges(page)
    expect(found).not.toBeNull()
    expect(found!.page).toEqual(found!.tail)
    if (found!.column) expect(found!.column).toBe(found!.row)
    if (SHOTS) {
      await page.waitForTimeout(2500)
      await page.screenshot({
        path: `test-results/width${route.replaceAll('/', '_')}.png`,
        clip: { x: 0, y: 0, width: 1920, height: 2600 },
        fullPage: true,
      })
    }
    await page.setViewportSize({ width: 360, height: 800 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
    if (SHOTS)
      await page.screenshot({ path: `test-results/width${route.replaceAll('/', '_')}-360.png` })
  })
}

test('la invitación al newsletter usa el ancho de su tarjeta', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1000 })
  await page.goto('/tarjetas-de-credito-uruguay', { waitUntil: 'load' })
  const card = page.locator('.nl-capture-card')
  const consent = page.getByTestId('cookie-consent-inline')
  await expect(async () => {
    await consent.getByRole('button', { name: 'Rechazar', exact: true }).click()
    await expect(consent).toBeHidden()
  }).toPass({ timeout: 60_000 })
  await expect(card).toHaveCount(1)
  await card.scrollIntoViewIfNeeded()
  const [box, head, form] = await Promise.all(
    [card, card.locator('.nl-capture-head'), card.locator('.nl-capture-form')].map(l =>
      l.boundingBox()
    )
  )
  // Lado a lado, y el formulario llega hasta el botón de cerrar.
  expect(form!.x).toBeGreaterThan(head!.x + head!.width)
  expect(box!.x + box!.width - (form!.x + form!.width)).toBeLessThan(80)
  if (SHOTS) await card.screenshot({ path: 'test-results/width-newsletter.png' })
  await page.setViewportSize({ width: 360, height: 800 })
  const phone = await Promise.all(
    [card.locator('.nl-capture-head'), card.locator('.nl-capture-form')].map(l => l.boundingBox())
  )
  expect(phone[1]!.y).toBeGreaterThanOrEqual(phone[0]!.y + phone[0]!.height)
  if (SHOTS) await card.screenshot({ path: 'test-results/width-newsletter-360.png' })
})

for (const theme of ['dark', 'light'] as const) {
  test(`los contadores de /sucursales se leen (${theme})`, async ({ page }) => {
    await page.addInitScript(mode => localStorage.setItem('cu_theme', mode), theme)
    await page.setViewportSize({ width: 1920, height: 1000 })
    await page.goto('/sucursales', { waitUntil: 'domcontentloaded' })
    const chip = page.locator('.on-dark .v-chip').first()
    await expect(chip).toBeVisible()
    await expect(chip).toHaveCSS('color', 'rgb(255, 255, 255)')
    if (SHOTS) await page.screenshot({ path: `test-results/width-sucursales-${theme}.png` })
  })
}
