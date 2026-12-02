import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * NINGUNA FRANJA DE COLOR DE UN SOLO LADO (2026-12-01).
 *
 * DESIGN.md, «The No Side Tab Rule»: una tarjeta, un ítem de lista o un aviso nunca lleva un borde
 * de color de más de 1 px de un solo lado; el estado va en un chip rotulado, no en una franja.
 * Hasta ese día había 90 en 61 archivos, más cuatro que el primer censo no vio porque estaban
 * disfrazadas, y son las tres formas que este test busca en cada bloque `<style>` y en
 * `assets/css`:
 *
 *   1. `border-left|right|inline-start|inline-end: <2 px o más> …` — también con `transparent`,
 *      que es la base que otra regla pinta al pasar el puntero o al elegir la fila;
 *   2. `border-<lado>-width: <2 px o más>`;
 *   3. `box-shadow: inset <2 px o más> 0 0 <color>`, la misma franja dibujada como sombra.
 *
 * Y una cuarta, en la PLANTILLA, que apareció al medir producción después del primer barrido: la
 * franja que dibuja la propia biblioteca, `<VAlert border="start">` (8 px del color del aviso).
 * Había 21. Un aviso tonal ya dice qué es con su fondo, su ícono y su texto.
 *
 * Lo que NO ve: una barra hecha con `::before` (había una, en los títulos de las herramientas) y
 * un `border-width` de cuatro valores. Si aparece una, se suma su patrón acá.
 *
 * Qué va en lugar de la franja (DESIGN.md lo detalla):
 *   - estado (bien / mal / dudoso) → la palabra, en un `VChip` chico y tonal;
 *   - aviso o nota → borde completo de 1 px con el token del tema, o nada si ya tiene fondo;
 *   - cita, línea de tiempo, sangría → el filete de 1 px: `rgba(var(--v-border-color),
 *     var(--v-border-opacity))`;
 *   - título de sección → sólo tipografía.
 *
 * `KEEP` son los que no son una franja aunque el patrón los encuentre. Tiene que coincidir
 * exacto: una entrada de más (ya no está) falla igual que una de menos.
 */
const APP = join(__dirname, '..', '..')

// Vacío desde que se fue TableTools, cuya flecha de orden era un chevron dibujado con dos bordes.
const KEEP: Record<string, number> = {}

function sourceFiles(dir: string, extensions: RegExp): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(full, extensions)
    return extensions.test(entry.name) ? [full] : []
  })
}

/** El CSS de un archivo: los bloques `<style>` de un `.vue`, o el archivo entero. Sin comentarios. */
function cssOf(file: string, source: string): string {
  const css = file.endsWith('.vue')
    ? [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map(match => match[1]).join('\n')
    : source
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

/** Ancho en px del primer largo de un valor de borde; `medium` y `thick` son 3 y 5. */
function widthOf(value: string): number {
  const length = /(-?(?:\d+(?:\.\d+)?|\.\d+))(px|rem|em)\b/.exec(value)
  if (length) return Number(length[1]) * (length[2] === 'px' ? 1 : 16)
  if (/\bthick\b/.test(value)) return 5
  if (/\bmedium\b/.test(value)) return 3
  return 0
}

const SIDE = '(?:left|right|inline-start|inline-end)'
const BORDER = new RegExp(`border-${SIDE}(?:-width)?\\s*:([^;}{]+)`, 'g')
const INSET = /box-shadow\s*:[^;}{]*\binset\s+-?(\d+(?:\.\d+)?|\.\d+)px\s+0(?:px)?\s+0(?:px)?\b/g

function sideTabs(css: string): number {
  let count = 0
  for (const match of css.matchAll(BORDER)) {
    const value = match[1].trim()
    if (/^(?:0(?:px|rem|em)?|none|inherit|unset|initial)(?:\s|$)/.test(value)) continue
    if (widthOf(value) >= 2) count++
  }
  for (const match of css.matchAll(INSET)) {
    if (Number(match[1]) >= 2) count++
  }
  return count
}

describe('The No Side Tab Rule', () => {
  it('reconoce las tres formas de la franja y deja pasar el filete de 1 px', () => {
    expect(sideTabs('.a { border-left: 3px solid rgb(var(--v-theme-primary)); }')).toBe(1)
    expect(sideTabs('.a { border-inline-start: 0.25rem solid currentColor; }')).toBe(1)
    expect(sideTabs('.a { border-left: 3px solid transparent; }')).toBe(1)
    expect(sideTabs('.a { border-left-width: 4px; }')).toBe(1)
    expect(sideTabs('.a { box-shadow: inset 3px 0 0 rgb(var(--v-theme-primary)); }')).toBe(1)
    expect(
      sideTabs(
        '.a { border-left: 1px solid rgba(var(--v-border-color), var(--v-border-opacity)); }'
      )
    ).toBe(0)
    expect(sideTabs('.a { border-left: 0; border-right: none; }')).toBe(0)
    expect(
      sideTabs('.a { border-top: 2px solid currentColor; box-shadow: inset 0 1px 0 currentColor; }')
    ).toBe(0)
  })

  // Los dos recorren el árbol entero (1.300 archivos): con el tiempo por defecto, una máquina
  // ocupada los corta antes de que terminen de leer.
  const WALK_TIMEOUT = 30_000

  it(
    'no queda ninguna fuera de KEEP',
    () => {
      const files = [
        ...['components', 'pages', 'layouts'].flatMap(dir => sourceFiles(join(APP, dir), /\.vue$/)),
        ...sourceFiles(join(APP, 'assets', 'css'), /\.s?css$/),
        join(APP, 'app.vue'),
        join(APP, 'error.vue'),
      ]
      const found: Record<string, number> = {}
      for (const file of files) {
        const count = sideTabs(cssOf(file, readFileSync(file, 'utf8')))
        if (count) found[relative(APP, file).replace(/\\/g, '/')] = count
      }
      expect(found).toEqual(KEEP)
    },
    WALK_TIMEOUT
  )

  it(
    'ninguna plantilla le pide la franja a Vuetify con la prop border',
    () => {
      const files = ['components', 'pages', 'layouts'].flatMap(dir =>
        sourceFiles(join(APP, dir), /\.vue$/)
      )
      const found: string[] = []
      for (const file of files) {
        const source = readFileSync(file, 'utf8')
        const template = source.slice(0, source.lastIndexOf('</template>') + 1)
        if (/\s:?border="(?:start|end|left|right)"/.test(template)) {
          found.push(relative(APP, file).replace(/\\/g, '/'))
        }
      }
      expect(found).toEqual([])
    },
    WALK_TIMEOUT
  )
})
