import { expect, test } from '@playwright/test'
import { usePublicCatalogue } from './support/publicCatalogue'

// Las búsquedas recientes de un directorio (components/directory/RecentSearches.vue): plegadas,
// sin repetidas, sin desliz de costado, y cada una se borra sola y se puede deshacer.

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
  test(`recent searches fold, list each search once and undo a removal at ${width}px`, async ({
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
    const rows = section.getByTestId('recent-search')
    await expect(rows.first()).toBeHidden()
    await section.screenshot({ path: info.outputPath(`cerrado-${width}.png`) })

    await toggle.click()
    await expect(rows).toHaveCount(3)
    await expect(rows.first()).toContainText(LONG)
    await page.waitForTimeout(400)
    await section.screenshot({ path: info.outputPath(`abierto-${width}.png`) })

    // Nada se desliza de costado, y la cruz queda dentro del panel.
    expect(
      await section.evaluate(element =>
        [element, ...element.querySelectorAll('*')].filter(
          child =>
            child.scrollWidth > child.clientWidth + 1 &&
            ['auto', 'scroll'].includes(getComputedStyle(child).overflowX)
        )
      )
    ).toEqual([])
    const remove = section.getByTestId('recent-search-remove')
    for (const box of [await remove.first().boundingBox(), await rows.first().boundingBox()])
      expect(box!.height).toBeGreaterThanOrEqual(44)

    await remove.nth(1).click()
    await expect(rows).toHaveCount(2)
    await expect(rows.nth(1)).toContainText('Rocha')
    await page.getByTestId('recent-searches-undo').click()
    await expect(rows).toHaveCount(3)
    await expect(rows.nth(1)).toContainText('Florida')

    await section.getByTestId('recent-searches-clear').click()
    await expect(toggle).toBeHidden()
    expect(await page.evaluate(key => localStorage.getItem(key), KEY)).toBeNull()
    await page.getByTestId('recent-searches-undo').click()
    await expect(section.getByRole('button', { name: 'Búsquedas recientes (3)' })).toBeVisible()

    await rows.nth(1).click()
    await expect(page).toHaveURL(/department=Florida/)
  })
}
