import { expect, test } from '@playwright/test'
import { usePublicCatalogue } from './support/publicCatalogue'

// Las búsquedas recientes de un directorio (components/directory/RecentSearches.vue): un botón que
// abre un menú anclado SIN mover la página, sin repetidas, sin desliz de costado, y cada una se
// borra sola y se puede deshacer.

test.use({ extraHTTPHeaders: { 'Accept-Language': 'es-UY,es;q=0.9' } })

const KEY = 'cu_recent_searches_v1:alquileres'
const LONG =
  'Apartamento · Casa · Viviendas · Alquiler hasta: 35.000 · Dormitorios: 2 o más · Con garaje'

/** Lo que dejaba la versión vieja: la misma búsqueda con otro orden y un paso intermedio. */
function storedSearches(now: number) {
  const full = { types: 'apartamento,casa', residencias: 'ocultar', priceMax: '35000' }
  return [
    { params: { ...full, bedrooms: '2', parking: '1' }, label: LONG, total: 3851, at: now },
    {
      params: { ...full, bedrooms: '2', parking: '1', sort: 'precio' },
      label: LONG,
      total: 3851,
      at: now - 1000,
    },
    { params: full, label: 'Apartamento · Casa · Viviendas', total: 3990, at: now - 2000 },
    { params: { department: 'Florida' }, label: 'Florida', total: 1, at: now - 86_400_000 },
    { params: { department: 'Rocha', pets: '1' }, label: 'Rocha · Mascotas', total: 41, at: 0 },
  ].map(item => ({ ...item, at: item.at || now - 3 * 86_400_000 }))
}

for (const width of [360, 1280]) {
  test(`recent searches open in a menu, list each search once and undo a removal at ${width}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 800 })
    await page.addInitScript(
      ([key, value]) => {
        if (!sessionStorage.getItem('seeded')) localStorage.setItem(key!, value!)
        sessionStorage.setItem('seeded', '1')
      },
      [KEY, JSON.stringify(storedSearches(Date.now()))]
    )
    await usePublicCatalogue(page)
    await page.goto('/alquileres-uruguay')

    const section = page.getByTestId('recent-searches')
    const toggle = section.getByRole('button', { name: 'Búsquedas recientes (3)' })
    await expect(toggle).toBeVisible()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    // Las filas viven en el menú, que el navegador dibuja aparte (fuera de la sección).
    const menu = page.getByTestId('recent-searches-menu')
    const rows = menu.getByTestId('recent-search')
    await expect(rows.first()).toBeHidden()
    await section.screenshot({ path: info.outputPath(`cerrado-${width}.png`) })

    // Abrir no mueve la página: el contador de resultados queda donde estaba (el plegable de antes
    // lo bajaba 310 px).
    const summary = page.locator('.rentals-summary')
    const before = (await summary.boundingBox())!.y
    await toggle.click()
    await expect(rows).toHaveCount(3)
    await expect(rows.first()).toContainText(LONG)
    await page.waitForTimeout(400)
    expect(Math.abs((await summary.boundingBox())!.y - before)).toBeLessThan(1)
    await page.screenshot({ path: info.outputPath(`abierto-${width}.png`) })

    // El menú entra en la pantalla y nada se desliza de costado.
    const box = (await menu.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    expect(
      await menu.evaluate(element =>
        [element, ...element.querySelectorAll('*')].filter(
          child =>
            child.scrollWidth > child.clientWidth + 1 &&
            ['auto', 'scroll'].includes(getComputedStyle(child).overflowX)
        )
      )
    ).toEqual([])
    const remove = menu.getByTestId('recent-search-remove')
    for (const box of [await remove.first().boundingBox(), await rows.first().boundingBox()])
      expect(box!.height).toBeGreaterThanOrEqual(44)

    await remove.nth(1).click()
    await expect(rows).toHaveCount(2)
    await expect(rows.nth(1)).toContainText('Rocha')
    await page.getByTestId('recent-searches-undo').click()
    await expect(rows).toHaveCount(3)
    await expect(rows.nth(1)).toContainText('Florida')

    // «Deshacer» vive fuera del menú: tocarlo lo cierra, como cualquier toque afuera.
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    // El menú puede estar todavía terminando de cerrarse: se reabre hasta que quede quieto.
    const clearAll = menu.getByTestId('recent-searches-clear')
    await expect(async () => {
      if (!(await clearAll.isVisible())) await toggle.click()
      await clearAll.click({ timeout: 2000 })
    }).toPass({ timeout: 15000, intervals: [300, 600] })
    await expect(toggle).toBeHidden()
    expect(await page.evaluate(key => localStorage.getItem(key), KEY)).toBeNull()
    await page.getByTestId('recent-searches-undo').click()
    await expect(toggle).toBeVisible()

    // Elegir una búsqueda la abre y cierra el menú.
    await toggle.click()
    await rows.nth(1).click()
    await expect(page).toHaveURL(/department=Florida/)
  })
}
