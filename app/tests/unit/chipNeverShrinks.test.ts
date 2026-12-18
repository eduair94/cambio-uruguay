import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Un chip nunca cede su rótulo. `.v-chip` lleva `overflow: hidden` y `white-space: nowrap`, y en
 * una fila flex (un título a la izquierda, «Más barata» a la derecha) se encogía con el
 * `flex-shrink: 1` por defecto: un título largo le comía el ancho y el rótulo quedaba cortado a
 * mitad de palabra (/llevar-dolares-o-reales-a-brasil, 30/11/2026). La regla vive en
 * `assets/css/legacy-vuetify.css`; `scripts/chip-clip-audit.mjs` barre todas las plantillas en el
 * navegador y su `FIX_CSS` tiene que medir esta misma regla.
 */
const APP = resolve(__dirname, '../..')
const RULE =
  /:where\(\.v-chip, \.v-badge__badge\) \{\s*flex-shrink: 0;\s*\}\s*:where\(\.v-chip\) \{\s*height: auto;\s*min-height: var\(--v-chip-height\);\s*white-space: normal;/

describe('un chip nunca cede su rótulo', () => {
  it('la regla está en legacy-vuetify.css', () => {
    expect(readFileSync(resolve(APP, 'assets/css/legacy-vuetify.css'), 'utf8')).toMatch(RULE)
  })

  // Vuetify fija en 1,5rem cada selección de un autocompletar: un chip de dos líneas se salía de
  // esa caja y pisaba la etiqueta del campo (filtro de placa de /computadoras-usadas-uruguay,
  // 18/12/2026). La altura fija pasa a ser un mínimo.
  it('un chip que parte dentro de un autocompletar tiene lugar', () => {
    expect(readFileSync(resolve(APP, 'assets/css/legacy-vuetify.css'), 'utf8')).toMatch(
      /:where\(\.v-autocomplete--chips, \.v-combobox--chips\)\s+:where\(\.v-autocomplete__selection, \.v-combobox__selection\) \{\s*height: auto;\s*min-height: 1\.5rem;/
    )
  })

  it('la auditoría en el navegador mide la misma regla', () => {
    expect(readFileSync(resolve(APP, 'scripts/chip-clip-audit.mjs'), 'utf8')).toMatch(RULE)
  })

  it('la auditoría está a mano como script del paquete', () => {
    const pkg = JSON.parse(readFileSync(resolve(APP, 'package.json'), 'utf8'))
    expect(pkg.scripts['audit:chips']).toBe('node scripts/chip-clip-audit.mjs')
  })
})
