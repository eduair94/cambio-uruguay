import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { VUETIFY_DEFAULTS } from '../../utils/vuetifyDefaults'

/**
 * TODO LO PLEGABLE ES UN PANEL DE VUETIFY, CON UN SOLO ASPECTO (2026-11-30).
 *
 * Hasta ese día convivían 60 `<details>` hechos a mano —cada uno con su triángulo, su borde y sin
 * animación— y 140 acordeones de Vuetify con el aspecto de fábrica (sombra, interlineado 1 que
 * apretaba las preguntas de dos líneas, un encabezado que saltaba de 48 a 64 px al abrir y dos
 * íconos que se turnaban). El dueño pidió unificarlos: siempre la biblioteca, con animación y de
 * forma estándar. Este test fija las tres piezas:
 *
 *   1. ningún `<details>` en una plantilla, salvo los MENÚS desplegables de KEEP (no son un
 *      plegable: son una lista de enlaces que flota sobre la página y abre antes de hidratar);
 *   2. el aspecto global vive en `assets/css/collapsibles.css`, en la subcapa
 *      `vuetify-overrides.cu-panels` (sin capa le ganaría a `rounded-0`/`elevation-*`);
 *   3. el chevron único que gira (`collapseIcon: '$expand'`) y el componente de un bloque,
 *      `components/CollapsibleSection.vue`, con el contenido en el HTML del servidor.
 *
 * Para un plegable nuevo: `<CollapsibleSection>` si es un bloque, `<VExpansionPanels>` con un
 * panel por ítem si es una lista. DESIGN.md, «Collapsibles».
 */
const APP = join(__dirname, '..', '..')

/** Menús desplegables que siguen siendo `<details>` a propósito, con cuántos tiene cada archivo. */
const KEEP: Record<string, number> = {
  // Menú de la familia de páginas en el celular: enlaces, abre sin JavaScript.
  'components/FamiliaNav.vue': 1,
  // Las categorías de /apps-utiles-uruguay debajo de 960 px, calcado de FamiliaNav.
  'components/usefulApps/UsefulAppsCategoryNav.vue': 1,
  // El tipo de producto de /productos-que-te-cambian-la-vida-uruguay en el celular.
  'components/productosVida/ProductosVidaFilters.vue': 1,
}

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return vueFiles(full)
    return entry.name.endsWith('.vue') ? [full] : []
  })
}

/** La plantilla sin comentarios, sin `<script>` y sin `<style>`: un comentario que nombra el
 *  `<details>` que había no cuenta. */
function templateOf(source: string): string {
  return source
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[\s\S]*?<\/script>/g, '')
    .replace(/<style\b[\s\S]*?<\/style>/g, '')
}

describe('plegables de Vuetify', () => {
  it('no queda ningún <details> fuera de los menús de KEEP', () => {
    const found: Record<string, number> = {}
    const files = ['components', 'pages', 'layouts'].flatMap(dir => vueFiles(join(APP, dir)))
    files.push(join(APP, 'app.vue'), join(APP, 'error.vue'))
    for (const file of files) {
      const count = templateOf(readFileSync(file, 'utf8')).match(/<details[\s>]/g)?.length ?? 0
      if (count) found[relative(APP, file).replace(/\\/g, '/')] = count
    }
    expect(found).toEqual(KEEP)
  })

  // Un `<details>` también se puede pedir sin escribir la etiqueta:
  // `<component :is="mobile ? 'details' : 'div'">`. Así siguieron hasta el 2026-12-02 los grupos
  // «Más filtros» de oportunidades y «Características» de ventas en el teléfono, dos días después
  // de que el barrido los diera por convertidos: la búsqueda de arriba no los podía ver.
  it('ningún <details> entra por un :is', () => {
    const found: string[] = []
    const files = ['components', 'pages', 'layouts'].flatMap(dir => vueFiles(join(APP, dir)))
    for (const file of files) {
      const template = templateOf(readFileSync(file, 'utf8'))
      if (/:is="[^"]*'details'/.test(template)) found.push(relative(APP, file).replace(/\\/g, '/'))
    }
    expect(found).toEqual([])
  })

  it('el aspecto global está en su subcapa', () => {
    const css = readFileSync(join(APP, 'assets/css/collapsibles.css'), 'utf8')
    const start = css.indexOf('@layer vuetify-overrides.cu-panels {')
    expect(start, 'falta @layer vuetify-overrides.cu-panels').toBeGreaterThan(-1)
    const block = css.slice(start)
    expect(block).toMatch(/\.v-expansion-panel__shadow\s*\{\s*box-shadow:\s*none;/)
    expect(block).toMatch(/border-radius:\s*12px/)
    expect(block).toMatch(
      /\.v-expansion-panel-title--active \.v-expansion-panel-title__icon \.v-icon\s*\{\s*transform:\s*rotate\(180deg\)/
    )
    expect(block).toMatch(/line-height:\s*1\.5/)
    // Two closed cards that touch share one line.
    expect(block).toMatch(
      /> \.v-expansion-panel:not\(\.v-expansion-panel--active\)\s*\+ \.v-expansion-panel:not\(\.v-expansion-panel--active\)\s*\{\s*border-top-width:\s*0;/
    )
    // Ninguna regla de panel fuera de una capa: le ganaría a `rounded-0` y a las páginas en capa.
    const before = css.slice(0, start)
    expect(before).not.toMatch(/\.v-expansion-panel/)
  })

  it('un solo chevron que gira', () => {
    expect(VUETIFY_DEFAULTS.VExpansionPanels.collapseIcon).toBe('$expand')
  })

  // Sin escribirla, la prop `rounded` (Boolean) llega como `false` y Vuetify le pone `rounded-0`
  // al acordeón: los 12 px del sitio no se veían en ninguna página (producción, 30/11/2026).
  it('las esquinas de 12 px no las pisa un rounded-0 de Vuetify', () => {
    expect(VUETIFY_DEFAULTS.VExpansionPanels.rounded).toBe(true)
  })

  it('CollapsibleSection es un panel de Vuetify con el contenido en el HTML del servidor', () => {
    const source = readFileSync(join(APP, 'components/CollapsibleSection.vue'), 'utf8')
    expect(source).toMatch(/<VExpansionPanels\b/)
    expect(source).toMatch(/<VExpansionPanel\b[^>]*:eager="eager"/)
    expect(source).toMatch(/eager: true/)
    expect(templateOf(source)).not.toMatch(/<details[\s>]/)
  })
})
