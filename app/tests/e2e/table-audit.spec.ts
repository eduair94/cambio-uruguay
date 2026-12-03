import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'

// Ninguna tabla se desliza de costado en el teléfono. Nunca (regla del dueño, 2026-11-30).
//
// `tests/unit/tablesMobileContract.test.ts` mira las PLANTILLAS: que toda tabla ancha declare
// cómo se apila. No puede ver lo que sólo existe una vez dibujado: una celda con un
// `min-width`, un `white-space: nowrap` en una frase, una tabla dentro de un componente. Este
// spec abre cada página que tiene una tabla, a 360 y a 740 px, y mide lo que mide una persona
// con el dedo: si la tabla es más ancha que su caja, o si algún ancestro con `overflow-x`
// tiene adónde deslizarse.
//
// Sólo rutas estáticas: una ruta con parámetros necesita datos que el CI no tiene. Una página
// que en el CI no dibuja ninguna tabla (porque depende de la base) pasa sin medir nada; el
// archivo de su ruta en `test-results/table-audit/rows/` lo deja a la vista (`w360: []`).
//
// Con `TABLE_AUDIT_SHOTS=1` guarda además una captura de cada tabla a 360 y a 1280 px, para
// mirar el aspecto después de un barrido (workflow E2E, entrada `shots`).

const here = dirname(fileURLToPath(import.meta.url))
const PAGES = join(here, '..', '..', 'pages')
const SHOTS = process.env.TABLE_AUDIT_SHOTS === '1'
const OUT = join(here, '..', '..', 'test-results', 'table-audit')

const HAS_TABLE = /<(?:VTable|VDataTable|VDataTableServer|DataTableTools|table)\b/

// Páginas que piden sesión o son de administración: sin sesión no dibujan la tabla.
const SKIP = /^\/(?:estadisticas-|cuenta(?:\/|$)|admin(?:\/|$)|analiticas$|widget$)/

/** Rutas con una tabla que se desliza a propósito, con el motivo. Hoy ninguna. */
const KEEP: Readonly<Record<string, string>> = {}

function staticRoutes(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.includes('[')) continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      staticRoutes(full, out)
      continue
    }
    if (!entry.name.endsWith('.vue')) continue
    if (!HAS_TABLE.test(readFileSync(full, 'utf8'))) continue
    const route =
      '/' +
      relative(PAGES, full)
        .split('\\')
        .join('/')
        .replace(/\.vue$/, '')
        .replace(/(?:^|\/)index$/, '')
    if (!SKIP.test(route)) out.push(route === '/' ? route : route.replace(/\/$/, ''))
  }
  return out.sort()
}

function fileName(route: string): string {
  return route.slice(1).split('/').join('__') || 'home'
}

interface TableReading {
  /** Cuánto se puede deslizar de costado, en px. */
  slide: number
  label: string
}

async function readTables(page: Page): Promise<{ tables: TableReading[]; pageSlide: number }> {
  return page.evaluate(() => {
    const tables: { slide: number; label: string }[] = []
    for (const table of Array.from(document.querySelectorAll('table'))) {
      const box = table.getBoundingClientRect()
      if (box.width < 1 || box.height < 1) continue
      let slide = 0
      let node: HTMLElement | null = table.parentElement
      // La caja inmediata, y cualquier ancestro que de verdad tenga adónde deslizarse.
      if (node) slide = Math.max(slide, table.scrollWidth - node.clientWidth)
      while (node && node !== document.body) {
        const overflow = getComputedStyle(node).overflowX
        if (overflow === 'auto' || overflow === 'scroll') {
          slide = Math.max(slide, node.scrollWidth - node.clientWidth)
        }
        node = node.parentElement
      }
      const host = table.closest('.v-table') ?? table
      tables.push({ slide: Math.round(slide), label: String(host.className).slice(0, 80) })
    }
    const root = document.documentElement
    return { tables, pageSlide: root.scrollWidth - root.clientWidth }
  })
}

async function shoot(page: Page, route: string, width: number) {
  const hosts = page.locator('.v-table:visible, table:visible')
  const count = Math.min(await hosts.count(), 12)
  mkdirSync(OUT, { recursive: true })
  let taken = 0
  for (let index = 0; index < count && taken < 3; index++) {
    const host = hosts.nth(index)
    // Una tabla nativa dentro de un `.v-table` ya salió con su caja.
    if (await host.evaluate(node => node.tagName === 'TABLE' && !!node.closest('.v-table')))
      continue
    await host.scrollIntoViewIfNeeded().catch(() => {})
    await host
      .screenshot({
        path: join(OUT, `${fileName(route)}--${width}--${taken + 1}.png`),
        timeout: 10_000,
      })
      .catch(() => {})
    taken++
  }
}

const routes = staticRoutes(PAGES)

test.setTimeout(120_000)

test('encuentra las páginas que tiene que medir', () => {
  expect(routes.length).toBeGreaterThan(100)
})

for (const route of routes) {
  test(`tablas de ${route}`, async ({ page }) => {
    const mismatches: string[] = []
    page.on('console', message => {
      if (/hydrat/i.test(message.text())) mismatches.push(message.text().slice(0, 160))
    })

    const row: Record<string, unknown> = { route }
    for (const width of [360, 740]) {
      await page.setViewportSize({ width, height: 800 })
      const response = await page.goto(route, { waitUntil: 'load' })
      row.status = response?.status()
      // La hidratación puede redibujar la tabla (un VDataTable pasa a su modo apilado).
      await page.waitForTimeout(700)
      const reading = await readTables(page)
      row[`w${width}`] = reading.tables.map(table => table.slide)
      row[`page${width}`] = reading.pageSlide

      const sliding = KEEP[route] ? [] : reading.tables.filter(table => table.slide > 1)
      expect.soft(sliding, `${route} a ${width}px: tablas que se deslizan de costado`).toEqual([])
      expect.soft(reading.pageSlide, `${route} a ${width}px: la página se desliza`).toBeLessThan(2)

      if (SHOTS && width === 360) await shoot(page, route, 360)
    }
    if (SHOTS) {
      await page.setViewportSize({ width: 1280, height: 900 })
      await page.goto(route, { waitUntil: 'load' })
      await page.waitForTimeout(700)
      await shoot(page, route, 1280)
    }
    row.hydration = mismatches
    // Un archivo por ruta: una prueba que falla reinicia el proceso, y un resumen en memoria se
    // perdería con él.
    mkdirSync(join(OUT, 'rows'), { recursive: true })
    writeFileSync(join(OUT, 'rows', `${fileName(route)}.json`), JSON.stringify(row))
  })
}
