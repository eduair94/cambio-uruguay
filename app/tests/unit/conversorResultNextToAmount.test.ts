// /herramientas/conversor-unidad-indexada (12/12/2026): en el teléfono el resultado quedaba debajo del
// segundo campo y de un separador, o sea detrás del teclado abierto. Las grabaciones de Clarity
// (9-12/12) muestran a la gente escribir el monto y tocar la página vacía para cerrar el teclado, y
// la mitad de las visitas uruguayas que entraban por ahí se iban sin ver otra página.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const APP = join(__dirname, '..', '..')
const read = (path: string): string => readFileSync(join(APP, path), 'utf8')

describe('conversor de UI: el resultado sigue al monto', () => {
  const page = read('pages/herramientas/conversor-unidad-indexada.vue')
  const amount = page.indexOf("'Cantidad de UI'")
  const result = page.indexOf('data-testid="ui-result"')
  const uiValue = page.indexOf('label="Valor de la UI (BCU)"')

  it('en el HTML el resultado va entre el monto y el valor de la UI', () => {
    expect(amount).toBeGreaterThan(-1)
    expect(result).toBeGreaterThan(amount)
    expect(uiValue).toBeGreaterThan(result)
  })

  it('en escritorio el orden visual no cambia: los dos campos arriba, el resultado abajo', () => {
    const resultCol = page.slice(page.lastIndexOf('<VCol', result), result)
    expect(resultCol).toMatch(/order="2" order-sm="3"/)
    const uiCol = page.slice(page.lastIndexOf('<VCol', uiValue), uiValue)
    expect(uiCol).toMatch(/order="3" order-sm="2"/)
  })

  it('el resultado se anuncia al cambiar', () => {
    expect(page).toMatch(/class="result-box cu-keep-together" aria-live="polite"/)
  })
})
