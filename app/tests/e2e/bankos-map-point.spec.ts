import { expect, test, type Locator, type Page } from '@playwright/test'

// /descuentos-con-tarjeta-uruguay, el mapa a pantalla completa (21/12/2026).
//
// El dueño: «En la vista pantalla completa no puedo cambiar el punto del mapa de posición. Hacer
// los controles fáciles, intuitivos y agregar el cómo se controla en la parte inferior para que el
// usuario tenga dónde buscar la información con los ojos si no puede hacer algo».
//
//   - al pie del mapa, arriba de la barra, hay una leyenda con los gestos y qué hace cada uno;
//   - «Punto» deja poner con un toque el lugar desde donde se busca, y la leyenda lo dice;
//   - el punto puesto se arrastra, o se mueve con las flechas, sin que el mapa se reencuadre;
//   - la leyenda se pliega y queda plegada.
//
// La API va simulada (el CI no tiene base). `TABLE_AUDIT_SHOTS=1` guarda capturas.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const PATH = '/descuentos-con-tarjeta-uruguay'

test.setTimeout(180_000)

const place = (id: string, name: string, lat: number, lng: number) => ({
  locationId: id,
  brandId: id,
  brandName: name,
  categories: ['Restaurantes'],
  keywords: [],
  rating: 4.2,
  lat,
  lng,
  otherBanks: [],
  banks: [
    {
      bankId: 'itau',
      bankName: 'Itaú',
      color: '#EC7000',
      creditDescription: '10% con tarjetas de crédito Itaú',
      debitDescription: null,
      hasCredit: true,
      hasDebit: false,
      availableDays: null,
      matchedKinds: ['credit'],
    },
  ],
})

const DISCOUNTS = {
  source: 'live',
  generatedAt: '2026-12-21T12:00:00.000Z',
  banks: ['itau'],
  brandsCount: 2,
  locationsCount: 2,
  items: [
    place('cafe-centro', 'Café del Centro', -34.9058, -56.1913),
    place('resto-pocitos', 'Resto de Pocitos', -34.9141, -56.1502),
  ],
  sources: {
    bankos: { state: 'live', generatedAt: '2026-12-21T12:00:00.000Z' },
    kingui: { state: 'ok', generatedAt: '2026-12-21T04:05:30.000Z' },
  },
  brandOnly: [],
  brandFacts: {},
  products: [],
  today: '2026-12-21',
}

async function open(page: Page, theme: 'light' | 'dark') {
  await page.addInitScript(mode => {
    localStorage.setItem('cu_theme', mode)
    if (!localStorage.getItem('bankos_cards_v1')) {
      localStorage.setItem('bankos_cards_v1', JSON.stringify(['itau_credit']))
    }
  }, theme)
  await page.route('**/api/bankos/discounts?**', route => route.fulfill({ json: DISCOUNTS }))
  await page.route('**/api/bankos/brand-info', route => route.fulfill({ json: {} }))
  await page.goto(PATH)
  await expect(page.locator('.locations-map .leaflet-marker-icon').first()).toBeVisible({
    timeout: 90_000,
  })
}

const center = async (locator: Locator) => {
  const box = await locator.boundingBox()
  if (!box) throw new Error('sin caja')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

for (const [width, height] of [
  [1280, 900],
  [390, 844],
  [320, 640],
] as const) {
  for (const theme of ['light', 'dark'] as const) {
    if (theme === 'dark' && (!SHOTS || width === 320)) continue

    test(`full-screen map at ${width}px (${theme}): the point is placed, moved and explained`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height })
      await open(page, theme)

      await page.getByRole('button', { name: 'Ver el mapa en pantalla completa' }).click()
      const frame = page.locator('.locations-map-frame--fullscreen')
      await expect(frame).toBeVisible()

      // La leyenda: al pie, arriba de la barra, con los gestos del mouse (el runner no es táctil).
      const legend = frame.locator('.map-legend')
      const bar = frame.locator('.fs-bar')
      await expect(legend).toContainText('Cómo se usa el mapa')
      await expect(legend).toContainText('mover el mapa')
      await expect(legend).toContainText('ver el comercio')
      await expect(legend).toContainText('elegir desde dónde buscar')
      await expect(legend).toContainText('salir de pantalla completa')
      const legendBox = (await legend.boundingBox())!
      const barBox = (await bar.boundingBox())!
      expect(legendBox.y + legendBox.height).toBeLessThanOrEqual(barBox.y)
      expect(barBox.y + barBox.height).toBeLessThanOrEqual(height)
      expect(legendBox.x).toBeGreaterThanOrEqual(0)
      expect(legendBox.x + legendBox.width).toBeLessThanOrEqual(width)

      // Cuatro botones y ningún rótulo cortado, tampoco a 320 px.
      await expect(bar.locator('.v-btn')).toHaveCount(4)
      const clipped = await bar
        .locator('.v-btn')
        .evaluateAll(buttons =>
          buttons
            .filter(b => b.scrollWidth > b.clientWidth + 1)
            .map(b => (b.textContent || '').trim())
        )
      expect(clipped, 'rótulos que no entran en su botón').toEqual([])
      if (SHOTS) {
        await page.waitForTimeout(600)
        await page.screenshot({ path: test.info().outputPath(`map-${width}-${theme}-legend.png`) })
      }

      // «Punto»: la leyenda pasa a decir qué hace el próximo toque, y el mapa espera ese toque.
      const point = bar.getByTestId('fs-point')
      await point.click()
      await expect(point).toHaveAttribute('aria-pressed', 'true')
      await expect(legend).toContainText('Tocá el mapa en el lugar desde donde querés buscar')
      await expect(legend.getByRole('button', { name: 'Usar mi ubicación' })).toBeVisible()
      await expect(frame).toHaveClass(/locations-map-frame--pick/)
      if (SHOTS) {
        await page.waitForTimeout(300)
        await page.screenshot({ path: test.info().outputPath(`map-${width}-${theme}-pick.png`) })
      }

      // Un toque en el mapa, lejos de los pines y de los controles, pone el punto.
      await page.mouse.click(width * 0.3, height * 0.3)
      const pin = frame.locator('.user-pin')
      await expect(pin).toBeVisible()
      await expect(point).toHaveAttribute('aria-pressed', 'false')
      await expect(frame).not.toHaveClass(/locations-map-frame--pick/)
      await expect(legend).toContainText('Arrastrar el punto azul')
      await expect(legend).not.toContainText('elegir desde dónde buscar')

      // El mapa se encuadra una vez sobre el punto nuevo; después se queda quieto.
      await page.waitForTimeout(1200)
      const before = await center(pin)
      await page.mouse.move(before.x, before.y)
      await page.mouse.down()
      await page.mouse.move(before.x + 30, before.y + 20, { steps: 4 })
      await page.mouse.move(before.x + 70, before.y + 50, { steps: 6 })
      await page.mouse.up()
      await page.waitForTimeout(600)
      const dropped = await center(pin)
      expect(Math.abs(dropped.x - (before.x + 70)), 'el punto queda donde se soltó').toBeLessThan(8)
      expect(Math.abs(dropped.y - (before.y + 50))).toBeLessThan(8)

      // Sin puntero: las flechas lo mueven y el foco sigue en el punto.
      await pin.focus()
      await page.keyboard.press('ArrowLeft')
      await page.waitForTimeout(400)
      const nudged = await center(pin)
      expect(Math.abs(nudged.x - (dropped.x - 24))).toBeLessThan(6)
      expect(Math.abs(nudged.y - dropped.y)).toBeLessThan(6)
      await expect(pin).toBeFocused()
      if (SHOTS) {
        await page.screenshot({ path: test.info().outputPath(`map-${width}-${theme}-point.png`) })
      }

      // «Punto» otra vez: ahora también se puede quitar.
      await point.click()
      await legend.getByRole('button', { name: 'Quitar el punto' }).click()
      await expect(pin).toHaveCount(0)
      await expect(legend).toContainText('elegir desde dónde buscar')

      // Plegada, la leyenda queda como un botón en el mismo lugar, y así vuelve.
      await legend.getByRole('button', { name: 'Cómo se usa el mapa' }).click()
      await expect(legend.locator('.map-legend__list')).toBeHidden()
      await page.getByRole('button', { name: 'Salir de pantalla completa' }).click()
      await expect(page.locator('.locations-map-frame--fullscreen')).toHaveCount(0)
      await page.getByRole('button', { name: 'Ver el mapa en pantalla completa' }).click()
      await expect(frame.locator('.map-legend')).toContainText('Cómo se usa el mapa')
      await expect(frame.locator('.map-legend__list')).toBeHidden()
      if (SHOTS) {
        await page.waitForTimeout(300)
        await page.screenshot({ path: test.info().outputPath(`map-${width}-${theme}-folded.png`) })
      }
    })
  }
}
