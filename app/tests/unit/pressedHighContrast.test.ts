import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * En alto contraste (forced colors) el relleno de un chip o botón prendido desaparece y queda igual
 * que uno apagado: «Hoy (lunes)» de /descuentos-con-tarjeta-uruguay no decía si estaba prendido
 * (21/12/2026). La regla vive en `assets/css/legacy-vuetify.css` y se apoya en el estado que el
 * control ya anuncia (`aria-pressed`, el chip seleccionado de Vuetify).
 */
const css = readFileSync(resolve(__dirname, '../../assets/css/legacy-vuetify.css'), 'utf8')

describe('un control prendido se ve prendido en alto contraste', () => {
  const block = css.slice(css.indexOf('@media (forced-colors: active)'))

  it('la regla existe y toma el par de resaltado del sistema', () => {
    expect(block).toMatch(
      /:where\(\[aria-pressed='true'\], \.v-chip--selected\) \{\s*forced-color-adjust: none;\s*background-color: Highlight;\s*color: HighlightText;/
    )
  })

  // Sin `forced-color-adjust: none` Chrome pinta su placa de texto detrás de cada hijo y el rótulo
  // quedaba en bloques blancos sobre el resaltado.
  it('los hijos heredan el color del resaltado', () => {
    expect(block).toMatch(
      /:where\(\[aria-pressed='true'\], \.v-chip--selected\) :where\(\*\) \{\s*color: inherit;/
    )
  })
})
