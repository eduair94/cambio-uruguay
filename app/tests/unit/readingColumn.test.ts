import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * LA PÁGINA USA LA COLUMNA QUE LE DA EL LAYOUT (2026-12-01).
 *
 * El dueño vio /tarjetas-de-debito-uruguay/oca-blue «súper chico»: al lado del riel de anuncios la
 * columna de lectura mide ~900 px y la página, envuelta en un `<VCol md="10" lg="9">` centrado
 * pensado para un contenedor de ancho completo, usaba 669. Lo mismo en ~50 páginas. Y Vuetify topa
 * `.v-container` por el ancho de la VENTANA (1000 px entre 1145 y 1544), no por su columna, así que
 * sin riel la página quedaba 1000 dentro de un marco de 1256.
 *
 * El arreglo vive una vez, en `layouts/default.vue` («Reading column», capa
 * `vuetify-overrides.cu-frame`), y `npm run audit:column` lo mide en todas las plantillas. Este
 * test fija las dos reglas y que el script mida con las mismas.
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

  it('junto al riel, una columna centrada única toma toda la columna de lectura', () => {
    expect(block).toMatch(/@media \(min-width: 1280px\)/)
    expect(block).toContain(
      '.container_custom--rail > .v-container > .v-row:is(.justify--center, .justify-center) > .v-col:only-child'
    )
    expect(block).toMatch(/flex: 0 0 100%; max-width: 100%;/)
  })

  it('va en una capa, así una página que fija su ancho a propósito sigue ganando', () => {
    const before = layout.slice(0, layout.indexOf('@layer vuetify-overrides.cu-frame {'))
    expect(before).not.toMatch(/\.v-col:only-child/)
  })

  it('el script de auditoría mide con las mismas reglas', () => {
    const audit = readFileSync(join(APP, 'scripts/column-width-audit.mjs'), 'utf8')
    const fix = flat(
      audit.slice(
        audit.indexOf('const FIX_CSS = `'),
        audit.indexOf('`\n', audit.indexOf('const FIX_CSS = `') + 20)
      )
    )
    expect(fix).toContain(
      '.container_custom > .v-container, .container_custom > :not(.v-container) > .v-container { max-width: none; }'
    )
    expect(fix).toContain(
      '.container_custom--rail > .v-container > .v-row:is(.justify--center, .justify-center) > .v-col:only-child'
    )
    expect(
      JSON.parse(readFileSync(join(APP, 'package.json'), 'utf8')).scripts['audit:column']
    ).toBe('node scripts/column-width-audit.mjs')
  })
})
