import { expect, test, type Page } from '@playwright/test'

// «Calcular mi trayecto en el mapa» del asesor de bicicletas y de monopatines. Los servicios de
// OpenStreetMap se simulan: el CI no los llama.
const LINEA = [
  [-34.912, -56.1505],
  [-34.905, -56.17],
  [-34.9065, -56.2045],
]
const TILE = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==',
  'base64'
)

async function simular(page: Page, ruta: Record<string, unknown> = {}) {
  await page.route('**/tile.openstreetmap.org/**', route =>
    route.fulfill({ contentType: 'image/png', body: TILE })
  )
  await page.route('**/api/movilidad/lugares**', route => {
    const q = new URL(route.request().url()).searchParams.get('q')
    return route.fulfill({
      json: {
        items: [
          q
            ? { id: 'N1', label: 'Ejido 1234, Centro, Montevideo', lat: -34.9065, lng: -56.2045 }
            : { id: 'N2', label: 'Avenida Brasil 2800, Pocitos', lat: -34.91, lng: -56.15 },
        ],
      },
    })
  })
  await page.route('**/api/movilidad/trayecto**', route =>
    route.fulfill({
      json: {
        ok: true,
        reason: null,
        km: 9.6,
        subidas: { terreno: 'muchas', idaM: 101, vueltaM: 80 },
        linea: LINEA,
        attribution: [{ label: 'Ruta calculada con BRouter', url: 'https://brouter.de/' }],
        ...ruta,
      },
    })
  )
}

/** Los dos marcadores enteros dentro del mapa, con la letra centrada. */
async function marcadoresALaVista(page: Page) {
  const fuera = await page.getByTestId('trayecto-mapa').evaluate(mapa => {
    const box = mapa.getBoundingClientRect()
    return [...mapa.querySelectorAll('.leaflet-marker-icon')].filter(pin => {
      const r = pin.getBoundingClientRect()
      const range = document.createRange()
      range.selectNodeContents(pin)
      const t = range.getBoundingClientRect()
      const centrada =
        Math.abs(t.left + t.width / 2 - (r.left + r.width / 2)) < 2 &&
        Math.abs(t.top + t.height / 2 - (r.top + r.height / 2)) < 3
      const dentro =
        r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom
      return !centrada || !dentro
    }).length
  })
  expect(fuera).toBe(0)
}

async function abrir(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'load' })
  const boton = page.getByTestId('trayecto-abrir')
  const dialogo = page.getByTestId('trayecto-dialogo')
  await expect(async () => {
    await boton.click({ timeout: 2000 })
    await expect(dialogo).toBeVisible({ timeout: 1500 })
  }).toPass({ timeout: 30_000 })
  await expect(page.locator('[data-testid="trayecto-mapa"].leaflet-container')).toBeVisible()
  return dialogo
}

for (const { path, km } of [
  { path: '/bicicletas-electricas-uruguay', km: '19 km' },
  { path: '/monopatines-electricos-uruguay', km: '19 km' },
])
  test(`${path}: salida en el mapa, llegada en el buscador, y llena el asesor`, async ({
    page,
  }, info) => {
    await simular(page)
    const dialogo = await abrir(page, path)
    const usar = dialogo.getByTestId('trayecto-usar')
    await expect(usar).toBeDisabled()

    await dialogo.getByTestId('trayecto-mapa').click({ position: { x: 120, y: 120 } })
    await expect(dialogo.getByLabel('Salida').first()).toHaveValue(/Cerca de Avenida Brasil/)

    await dialogo.getByLabel('Llegada').first().fill('ejido 1234')
    await page.getByRole('option', { name: /Ejido 1234/ }).click()
    await expect(dialogo.getByTestId('trayecto-resultado')).toContainText('9,6 km')
    await expect(dialogo.getByTestId('trayecto-resultado')).toContainText('Muchas')
    await expect(dialogo.locator('.leaflet-marker-icon')).toHaveCount(2)
    await marcadoresALaVista(page)
    await expect(usar).toBeEnabled()
    await expect(page.getByRole('option')).toHaveCount(0)
    await page.screenshot({ path: info.outputPath('trayecto.png'), animations: 'disabled' })

    await usar.click()
    await expect(dialogo).toBeHidden()
    const controles = page.locator('.asesor__controls')
    await expect(controles.locator('.asesor__value').first()).toHaveText(km)
    await expect(controles.getByRole('button', { name: 'Muchas' })).toHaveClass(/v-btn--active/)
    await expect(controles).toContainText('Según tu trayecto: 9,6 km de ida, 19 km por día')
    await controles.screenshot({ path: info.outputPath('asesor.png') })
  })

test('en el celular entra a lo ancho, y sin altura deja las subidas como estaban', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await simular(page, { subidas: null })
  const dialogo = await abrir(page, '/bicicletas-electricas-uruguay')
  const mapa = dialogo.getByTestId('trayecto-mapa')
  await mapa.click({ position: { x: 90, y: 90 } })
  await mapa.click({ position: { x: 200, y: 160 } })
  await expect(dialogo.getByTestId('trayecto-resultado')).toContainText('no pudimos leer la altura')
  const overflow = await dialogo.evaluate(el =>
    [...el.querySelectorAll('.v-card-text')].map(box => box.scrollWidth - box.clientWidth)
  )
  expect(Math.max(...overflow)).toBeLessThanOrEqual(1)
  await expect(dialogo.locator('.leaflet-marker-icon')).toHaveCount(2)
  await marcadoresALaVista(page)
  await expect(dialogo.getByTestId('trayecto-usar')).toBeEnabled()
  await page.screenshot({ path: info.outputPath('trayecto-360.png'), animations: 'disabled' })
  await dialogo.locator('.v-card-text').evaluate(el => el.scrollTo(0, 0))
  await page.screenshot({
    path: info.outputPath('trayecto-360-arriba.png'),
    animations: 'disabled',
  })
  await dialogo.getByTestId('trayecto-usar').click()
  await expect(
    page.locator('.asesor__controls').getByRole('button', { name: 'Algunas' })
  ).toHaveClass(/v-btn--active/)
})
