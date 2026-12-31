import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'
import { staticRoutes } from './staticRoutes'

// The share button at the top of a page: there, in reach of the thumb and over nothing.
//
// `tests/unit/shareablePages.test.ts` reads the templates: that every shareable page asks for it.
// What only exists once drawn is measured here: a title that runs under it, a crumb it covers, a
// flex row that sends it to the left. One page per way of placing it; with `TABLE_AUDIT_SHOTS=1`
// (workflow E2E, input `shots`) every static page that has one, with a capture of its top.

const here = dirname(fileURLToPath(import.meta.url))
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const OUT = join(here, '..', '..', 'test-results', 'share-button')

/** Crumbs, `PageHead`, corner of a hero, title row, `ContentPage` and a directory. */
const SAMPLE = [
  '/alquileres-uruguay',
  '/autos-usados-uruguay',
  '/apps-utiles-uruguay',
  '/bono-escolar-uruguay',
  '/comparar',
  '/guias',
  '/historico',
  '/pizarra',
  '/que-auto-comprar-uruguay',
]
/** `/mi-lista` shares a list, and has none to share until something is saved. The home keeps the
 *  button among the actions of its hero, under the rates. */
const ELSEWHERE = new Set(['/', '/mi-lista'])
/** Pages with the button in the toolbar of the results, next to «Filtros»: it ends where that row
 *  does, not at the edge of the screen. */
const IN_TOOLBAR = new Set([
  '/venta-viviendas-uruguay',
  '/casas-en-venta',
  '/apartamentos-en-venta',
  '/oportunidades-compra-para-alquilar-uruguay',
  '/apartamentos-en-pozo-uruguay',
])
/** On a wide screen `/alquileres-uruguay` shares from its toolbar, with a labelled button that copies
 *  the search. */
const TRIGGER = 'main .share-trigger, main [data-cta="rental-share-search"]'
/** The button, or a component that brings it (`CARRIERS` in shareablePages.test.ts). */
const BRINGS_IT =
  /<(?:ShareButtons|PageCrumbs|ContentPage|ToolShell|CasasComparativa|ClosedPage|MostViewedPage|(?:Rentals|Computadoras|PropertySales)Directory)\b/
const routes = SHOTS ? staticRoutes(BRINGS_IT).filter(r => !ELSEWHERE.has(r)) : SAMPLE

/** How far down the first button may start: the first screen of a phone. */
const FIRST_SCREEN = 640

async function readButton(page: Page) {
  return page.evaluate(selector => {
    const visible = (el: Element) => {
      const box = el.getBoundingClientRect()
      return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== 'hidden'
    }
    const trigger = Array.from(document.querySelectorAll(selector)).find(visible)
    if (!trigger) return null
    const box = trigger.getBoundingClientRect()

    // The lines of text of the title and the crumbs, not their boxes: a title floated around the
    // button has a box that passes under it and no letter there. A line's rectangle is the font's
    // whole ascent and descent, taller than the letters (a 44px one for 30px capitals), so its
    // first and last sixth do not count.
    const covered: string[] = []
    for (const el of Array.from(document.querySelectorAll('main h1, main .v-breadcrumbs-item'))) {
      const range = document.createRange()
      range.selectNodeContents(el)
      for (const line of Array.from(range.getClientRects())) {
        const across = Math.min(line.right, box.right) - Math.max(line.left, box.left)
        const air = line.height / 6
        const down = Math.min(line.bottom - air, box.bottom) - Math.max(line.top + air, box.top)
        if (across > 1 && down > 3) covered.push((el.textContent ?? '').trim().slice(0, 60))
      }
    }
    const root = document.documentElement
    return {
      top: Math.round(box.top + window.scrollY),
      right: Math.round(root.clientWidth - box.right),
      height: Math.round(box.height),
      covered: [...new Set(covered)],
      pageSlide: root.scrollWidth - root.clientWidth,
    }
  }, TRIGGER)
}

/** How far the button of the crumbs ends from the inner edge of a directory's frame, where its grid
 *  ends (`expectGridFillsFrame` in repuestos.spec.ts). The frame and not the grid: without a database
 *  a directory draws no results. */
async function gapToFrame(page: Page) {
  return page.evaluate(() => {
    const container = document.querySelector('.container_custom--wide > .v-container')
    const button = document.querySelector('.page-crumbs .share-trigger')
    if (!container || !button) return null
    const inner =
      container.getBoundingClientRect().right - parseFloat(getComputedStyle(container).paddingRight)
    return Math.round(inner - button.getBoundingClientRect().right)
  })
}

test.describe.configure({ mode: 'parallel' })

// The crumbs of a directory were capped at the 1224px of its text, so on a wide screen the button
// floated 500px short of the grid, in line with nothing (owner, 2026-12-28).
for (const route of ['/computadoras-usadas-uruguay', '/autos-usados-uruguay']) {
  test(`compartir termina donde termina la grilla en ${route}`, async ({ page }) => {
    for (const width of [1440, 2000]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(route, { waitUntil: 'load' })
      await expect
        .poll(async () => Math.abs((await gapToFrame(page)) ?? 999), {
          message: `${route} a ${width}px`,
        })
        .toBeLessThanOrEqual(1)
    }
  })
}

for (const route of routes) {
  test(`compartir en ${route}`, async ({ page }) => {
    for (const width of [360, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(route, { waitUntil: 'load' })
      await page.waitForTimeout(500)
      if (SHOTS) {
        mkdirSync(OUT, { recursive: true })
        const name = route.slice(1).split('/').join('__') || 'home'
        await page.screenshot({ path: join(OUT, `${name}--${width}.png`) })
      }
      const button = await readButton(page)
      const at = `${route} a ${width}px`
      expect.soft(button, `${at}: no hay botón de compartir`).not.toBeNull()
      if (!button) continue
      expect.soft(button.covered, `${at}: el botón tapa texto`).toEqual([])
      expect.soft(button.top, `${at}: fuera de la primera pantalla`).toBeLessThan(FIRST_SCREEN)
      expect.soft(button.right, `${at}: se sale por la derecha`).toBeGreaterThanOrEqual(0)
      expect.soft(button.pageSlide, `${at}: la página se desliza`).toBeLessThan(2)
      if (width === 360 && !IN_TOOLBAR.has(route))
        expect.soft(button.right, `${at}: no está al final de la fila`).toBeLessThan(60)
    }
  })
}
