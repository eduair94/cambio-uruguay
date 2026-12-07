import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * LA ESCALA DE RADIOS ES LITERAL (DESIGN.md, «Shapes»): 4, 8, 12 y 16 px, píldora (999px) y
 * círculo (50 %).
 *
 * El 2026-08-11 se llevaron a la escala 111 declaraciones que estaban en los puntos intermedios
 * de antes (10, 14, 18, 20 px). Como la regla quedó sólo en prosa, para el 2026-12-02 había 62
 * de nuevo: 36 de 14 px, 14 de 10, 9 de 6, dos insignias de 9 y un esqueleto de 13. Se volvieron
 * a llevar (14 y 10 → 12, 6 → 8, las píldoras a medio alto → 999px) y este test las cuenta.
 *
 * Qué pasa:
 *   - 0, 4, 8, 12, 16 px;
 *   - 99 px o más: una píldora. Se escribe 999px, no la mitad del alto: la mitad deja de ser
 *     píldora el día que el elemento crece;
 *   - menos de 4 px: una MARCA, no una superficie (el tramo de una barra, una muestra de color
 *     de una leyenda). Hoy son cinco;
 *   - cualquier valor que no esté en px (`50%`, un `calc()`, una variable).
 *
 * `KEEP` es para el radio que tenga que quedar fuera de la escala, con el motivo. Hoy vacío, y
 * tiene que coincidir exacto.
 */
const APP = join(__dirname, '..', '..')
const SCALE = new Set([0, 4, 8, 12, 16])
const KEEP: Record<string, string[]> = {}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(full)
    return /\.(?:vue|css|scss)$/.test(entry.name) ? [full] : []
  })
}

/** El CSS de un archivo: los bloques `<style>` de un `.vue`, o el archivo entero. Sin comentarios. */
function cssOf(file: string, source: string): string {
  const css = file.endsWith('.vue')
    ? [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map(match => match[1]).join('\n')
    : source
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

const RADIUS = /border(?:-[a-z]+-[a-z]+)?-radius\s*:([^;}{]+)/g

/** Los valores en px de las declaraciones de radio que no están en la escala. */
function offScale(css: string): string[] {
  const found: string[] = []
  for (const match of css.matchAll(RADIUS)) {
    for (const token of match[1]!.matchAll(/(\d+(?:\.\d+)?)px/g)) {
      const value = Number(token[1])
      if (SCALE.has(value) || value >= 99 || value < 4) continue
      found.push(`${token[1]}px`)
    }
  }
  return found
}

describe('la escala de radios', () => {
  it('reconoce lo que está fuera y deja pasar la escala, las píldoras y las marcas', () => {
    expect(offScale('.a { border-radius: 14px; }')).toEqual(['14px'])
    expect(offScale('.a { border-radius: 0 10px 10px 0; }')).toEqual(['10px', '10px'])
    expect(offScale('.a { border-top-left-radius: 6px; }')).toEqual(['6px'])
    expect(offScale('.a { border-radius: 12px; } .b { border-radius: 8px 8px 0 0; }')).toEqual([])
    expect(offScale('.a { border-radius: 999px; } .b { border-radius: 50%; }')).toEqual([])
    expect(offScale('.a { border-radius: 2px; } .b { border-radius: 3px; }')).toEqual([])
    expect(offScale('.a { border-radius: calc(var(--v-chip-height, 2em) / 2); }')).toEqual([])
  })

  it('ningún radio queda fuera de la escala', () => {
    const files = [
      ...['components', 'pages', 'layouts', 'assets'].flatMap(dir => sourceFiles(join(APP, dir))),
      join(APP, 'app.vue'),
      join(APP, 'error.vue'),
    ]
    const found: Record<string, string[]> = {}
    for (const file of files) {
      const values = offScale(cssOf(file, readFileSync(file, 'utf8')))
      if (values.length) found[relative(APP, file).replace(/\\/g, '/')] = values
    }
    expect(found).toEqual(KEEP)
  }, 30_000)
})
