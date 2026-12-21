// El selector Mapa/Lista del teléfono en /descuentos-con-tarjeta-uruguay. Con letra grande (150 %)
// en 320 px «Lista (1.221)» se cortaba y el ícono le pisaba la L (21/12/2026): el grupo tiene que
// optar por `cu-btn-wrap` (assets/css/legacy-vuetify.css), que deja pasar la etiqueta a dos líneas.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const page = readFileSync(
  fileURLToPath(new URL('../../pages/descuentos-con-tarjeta-uruguay/index.vue', import.meta.url)),
  'utf8'
)

describe('selector Mapa/Lista con letra grande', () => {
  it('deja que la etiqueta pase a dos líneas', () => {
    const toggle = page.match(/<v-btn-toggle[^>]*v-model="mobileView"[^>]*>/)?.[0] ?? ''
    expect(toggle).toContain('view-toggle')
    expect(toggle).toMatch(/class="[^"]*\bcu-btn-wrap\b/)
  })
})
