import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * LA PÁGINA USA LA COLUMNA QUE LE DA EL LAYOUT (2026-12-01 y 2026-12-21).
 *
 * El dueño vio /tarjetas-de-debito-uruguay/oca-blue «súper chico»: ~50 páginas envuelven todo en un
 * `<VCol md="10" lg="9">` centrado. El primer arreglo sólo corría al lado del riel de anuncios; sin
 * riel seguían en 837–942 px dentro de un marco de 1224, y el 21/12 lo volvió a ver en /novedades.
 * Desde entonces corre siempre. El arreglo vive una vez, en `layouts/default.vue` («Reading
 * column»), y `npm run audit:column` lo mide. Que una página no fije su propio ancho lo vigila
 * `pageWidth.test.ts`.
 */
const APP = join(__dirname, '..', '..')
const layout = readFileSync(join(APP, 'layouts/default.vue'), 'utf8')
const flat = (css: string) => css.replace(/\s+/g, ' ')

function frameBlock(source: string): string {
  const start = source.indexOf('@layer vuetify-overrides.cu-frame {')
  expect(start, 'falta @layer vuetify-overrides.cu-frame').toBeGreaterThan(-1)
  return flat(source.slice(start, source.indexOf('</style>', start)))
}

describe('columna de lectura', () => {
  const block = frameBlock(layout)

  it('el contenedor de la página llena el marco, sin el tope por ventana de Vuetify', () => {
    expect(block).toContain(
      '.container_custom > .v-container, .container_custom > :not(.v-container) > .v-container { max-width: none; }'
    )
  })

  it('una columna centrada única toma toda la columna de lectura, con riel o sin él', () => {
    expect(block).toContain(
      '.container_custom > .v-container > .v-row:is(.justify--center, .justify-center):not(.cu-form-column) > .v-col:only-child'
    )
    expect(block).toMatch(/flex: 0 0 100%; max-width: 100%;/)
    expect(block).not.toContain('--rail')
    expect(block).not.toContain('data-cu-adfree')
    expect(block).not.toContain('@media')
  })

  it('el texto de esa columna conserva la medida de lectura', () => {
    expect(block).toMatch(/:where\(p, blockquote, [^{]*\{ max-width: 72ch; \}/)
  })

  it('el script de auditoría mide con las mismas reglas', () => {
    const audit = readFileSync(join(APP, 'scripts/column-width-audit.mjs'), 'utf8')
    const start = audit.indexOf('@layer vuetify-overrides.cu-frame {')
    const fix = flat(audit.slice(start, audit.indexOf('`', start)))
    expect(fix.trim()).toBe(block.trim())
    expect(
      JSON.parse(readFileSync(join(APP, 'package.json'), 'utf8')).scripts['audit:column']
    ).toBe('node scripts/column-width-audit.mjs')
  })
})
