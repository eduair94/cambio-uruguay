import { expect, test } from '@playwright/test'
import { staticRoutes } from './staticRoutes'

// Las listas de filas (RowList) y los pares de acciones (`cu-actions`) en el teléfono: cada fila de
// 48 px o más y todas del mismo ancho, y cada renglón de acciones terminando en la misma vertical.
// Con `TABLE_AUDIT_SHOTS=1` (entrada `shots` del workflow E2E) guarda además una captura.
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const ROWS = staticRoutes(/<RowList\b/)
const ROUTES = [...new Set([...ROWS, ...staticRoutes(/cu-actions/)])].sort()

// Cada página se mide por separado y sin estado compartido: en modo paralelo la suite partida
// (e2e.yml) reparte estas pruebas entre las particiones en vez de dejar el archivo entero en una.
test.describe.configure({ mode: 'parallel' })

test('hay páginas con listas de filas para medir', () => {
  expect(ROWS.length).toBeGreaterThan(40)
})

for (const route of ROUTES) {
  test(`${route}: filas y acciones parejas a 390 px`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(route, { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => document.fonts.ready)
    const bad = await page.evaluate(() => {
      const problems: string[] = []
      const box = (el: Element) => el.getBoundingClientRect()
      for (const list of document.querySelectorAll('.cu-rows')) {
        if (!box(list).width) continue
        const rows = [...list.querySelectorAll('.cu-row')]
        if (!rows.length) problems.push('lista vacía')
        for (const row of rows) {
          const text = (row.textContent ?? '').trim()
          if (box(row).height < 48) problems.push(`${text}: ${box(row).height} px de alto`)
          if (Math.abs(box(row).width - box(rows[0]!).width) > 1)
            problems.push(`${text}: ${box(row).width} px de ancho`)
        }
      }
      for (const group of document.querySelectorAll('.cu-actions')) {
        const buttons = [...group.querySelectorAll(':scope > .v-btn:not(.v-btn--icon)')].filter(
          b => box(b).width
        )
        const ends = new Map<number, number>()
        for (const button of buttons) {
          const line = Math.round(box(button).top)
          ends.set(line, Math.max(ends.get(line) ?? 0, box(button).right))
        }
        const values = [...ends.values()]
        if (values.length > 1 && Math.max(...values) - Math.min(...values) > 1)
          problems.push(`acciones desparejas: ${(group.textContent ?? '').trim().slice(0, 60)}`)
      }
      if (document.documentElement.scrollWidth > innerWidth) problems.push('la página desliza')
      return problems
    })
    if (SHOTS) {
      // Las llegadas (`v-reveal`) dejan el bloque transparente hasta que entra en pantalla.
      await page.emulateMedia({ reducedMotion: 'reduce' })
      const target = page.locator('.cu-rows, .cu-actions').last()
      const name = route.replace(/\W+/g, '_')
      for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 844 })
        if (await target.isVisible()) {
          await target.scrollIntoViewIfNeeded()
          await page.waitForTimeout(700)
          await target.screenshot({
            path: `test-results/row-lists/${name}-${width}.png`,
            animations: 'disabled',
          })
        }
      }
    }
    expect(bad).toEqual([])
  })
}
