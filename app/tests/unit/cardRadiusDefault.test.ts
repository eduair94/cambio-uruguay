import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * LA TARJETA DEL SITIO VIVE EN LA CONFIGURACIÓN (2026-12-03).
 *
 * La tarjeta del sitio tiene 12 px de radio (DESIGN.md, «Shapes») y la escala de Vuetify no
 * tiene ese paso: su `VCard` sale con 4 px. Hasta ese día cada página le escribía el radio a
 * sus tarjetas, y la que se olvidaba quedaba con los 4 de fábrica. Medido en 93 páginas
 * publicadas: 536 de 2.184 tarjetas, y las dos formas conviviendo en 47 páginas.
 *
 * El dueño eligió, con las capturas de antes y después a la vista, que el radio pase a una
 * subcapa de `vuetify-overrides` en `critical.css`. Este test fija tres cosas:
 *
 *   1. la subcapa existe y dice 12 px, con las cuatro formas que Vuetify le da a una tarjeta
 *      según dónde está (diálogo, diálogo a pantalla completa, hoja inferior, menú): una regla
 *      suelta en una capa posterior las aplastaría a todas;
 *   2. ninguna hoja global le pone radio a `.v-card` FUERA de una capa: le ganaría a las
 *      utilidades `rounded-*` y al CSS de cada página que hoy elige otro radio;
 *   3. las páginas dejan de repetir el valor por defecto. Las tarjetas que todavía escriben
 *      «12 px» son deuda que sólo puede bajar.
 */
const APP = join(__dirname, '..', '..')

/**
 * Tarjetas de Vuetify cuya clase, en el CSS de su página, vuelve a decir «radio 12 px». Es un
 * techo: borrar una no rompe nada (bajá el número cuando puedas), agregar una sí.
 */
const REDUNDANT_MAX = 808

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return vueFiles(full)
    return entry.name.endsWith('.vue') ? [full] : []
  })
}

function layerBlock(css: string, name: string): string {
  const start = css.indexOf(`@layer ${name} {`)
  if (start < 0) return ''
  let depth = 0
  for (let i = css.indexOf('{', start); i < css.length; i++) {
    if (css[i] === '{') depth++
    if (css[i] === '}' && --depth === 0) return css.slice(start, i + 1)
  }
  return ''
}

/** Cuántas `<VCard>` llevan una clase a la que el `<style>` del archivo le da 12 px de radio. */
function redundantCards(source: string): number {
  const end = source.lastIndexOf('</template>')
  if (end < 0) return 0
  const template = source.slice(0, end).replace(/<!--[\s\S]*?-->/g, '')
  const css = [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)]
    .map(match => match[1])
    .join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, '')
  const twelve = new Set<string>()
  for (const rule of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!/border-radius\s*:\s*12px\s*(?:!important\s*)?(?:;|$)/.test(rule[2]!)) continue
    for (const name of rule[1]!.matchAll(/\.([\w-]+)/g)) twelve.add(name[1]!)
  }
  if (!twelve.size) return 0
  let count = 0
  for (const tag of template.matchAll(/<(?:VCard|v-card)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g)) {
    const classes = /(?:^|\s)class="([^"]*)"/.exec(tag[1]!)?.[1]?.split(/\s+/) ?? []
    if (classes.some(name => twelve.has(name))) count++
  }
  return count
}

describe('la tarjeta del sitio en la configuración de Vuetify', () => {
  const critical = readFileSync(join(APP, 'assets/css/critical.css'), 'utf8')
  const block = layerBlock(critical, 'vuetify-overrides.cu-cards')

  it('la subcapa dice 12 px y conserva las cuatro formas de Vuetify', () => {
    expect(block, 'falta @layer vuetify-overrides.cu-cards en critical.css').not.toBe('')
    expect(block).toMatch(/\n {2}\.v-card \{\s*border-radius: 12px;/)
    expect(block).toMatch(
      /\.v-dialog > \.v-overlay__content > \.v-card,[^{]*\{\s*border-radius: 16px;/
    )
    expect(block).toMatch(
      /\.v-dialog--fullscreen > \.v-overlay__content > \.v-card,[^{]*\.v-bottom-sheet[^{]*\{\s*border-radius: 0;/
    )
    expect(block).toMatch(/\.v-menu > \.v-overlay__content > \.v-card \{\s*border-radius: inherit;/)
    // El orden es el de Vuetify: la pantalla completa va DESPUÉS del diálogo, que pesa lo mismo.
    expect(block.indexOf('.v-dialog--fullscreen')).toBeGreaterThan(block.indexOf('16px'))
  })

  it('ninguna hoja global le pone radio a .v-card fuera de una capa', () => {
    for (const name of ['critical.css', 'legacy-vuetify.css', 'collapsibles.css']) {
      let css = readFileSync(join(APP, 'assets/css', name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
      // Fuera las capas enteras: lo que queda es CSS sin capa.
      for (let start = css.indexOf('@layer '); start >= 0; start = css.indexOf('@layer ')) {
        const open = css.indexOf('{', start)
        const semicolon = css.indexOf(';', start)
        if (open < 0 || (semicolon >= 0 && semicolon < open)) {
          css = css.slice(0, start) + css.slice(semicolon + 1)
          continue
        }
        let depth = 0
        let close = open
        for (; close < css.length; close++) {
          if (css[close] === '{') depth++
          if (css[close] === '}' && --depth === 0) break
        }
        css = css.slice(0, start) + css.slice(close + 1)
      }
      const offenders = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(rule => /(?:^|[\s,>+~])\.v-card\s*(?:,|$)/.test(rule[1]!.trim()))
        .filter(rule => /border-radius/.test(rule[2]!))
        .map(rule => rule[1]!.trim())
      expect(offenders, name).toEqual([])
    }
  })

  it('las páginas no vuelven a escribir el valor por defecto', () => {
    const files = ['components', 'pages', 'layouts'].flatMap(dir => vueFiles(join(APP, dir)))
    let total = 0
    for (const file of files) total += redundantCards(readFileSync(file, 'utf8'))
    // Un techo y no un número exacto, a propósito: varias sesiones trabajan en este repo a la
    // vez, y un número exacto pone en rojo a la rama principal cuando dos PRs que no se vieron
    // se mergean el mismo día.
    expect(
      total,
      'Una <VCard> ya sale con 12 px: no hace falta `border-radius: 12px` en su clase. ' +
        `Hay ${total} y el techo es ${REDUNDANT_MAX}.`
    ).toBeLessThanOrEqual(REDUNDANT_MAX)
  }, 30_000)

  it('reconoce una tarjeta que repite el radio y deja pasar la que elige otro', () => {
    const page = (radius: string) =>
      `<template><VCard class="caja pa-4">x</VCard><VCard class="otra">y</VCard></template>\n<style scoped>\n.caja { border-radius: ${radius}; }\n</style>`
    expect(redundantCards(page('12px'))).toBe(1)
    expect(redundantCards(page('12px !important'))).toBe(1)
    expect(redundantCards(page('16px'))).toBe(0)
    expect(redundantCards(page('12px 12px 0 0'))).toBe(0)
  })
})
