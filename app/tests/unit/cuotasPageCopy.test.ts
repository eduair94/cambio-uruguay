// Lo que dice el resultado de /conviene-comprar-en-cuotas sale de lo que se calculó.
//
// Con 24 cuotas de $ 100 y un contado de $ 51.250 la página decía «Sin recargo … el mismo precio
// contado», y con 0 cuotas, «0 cuotas × $ 2.389 = $ 2.389» (prueba en producción, 25/12/2026).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DEFAULTS, compare } from '../../utils/cuotasVsContado'

const page = readFileSync(
  join(__dirname, '..', '..', 'pages', 'conviene-comprar-en-cuotas.vue'),
  'utf8'
)
const template = page.slice(0, page.indexOf('<script setup'))
const summary = template.slice(
  template.indexOf('v-if="cuotasPorDebajo"'),
  template.indexOf('Recargo: {{ money(result.recargoNominal) }}')
)

describe('el resumen de la tasa', () => {
  it('cuotas que suman menos que el contado dan recargo negativo y tasa cero', () => {
    const result = compare({ ...DEFAULTS, precioContado: 51250, cuota: 100, cuotas: 24 })
    expect(result.tasaImplicitaTEA).toBe(0)
    expect(result.recargoNominal).toBeLessThan(-0.01 * 51250)
  })

  it('ese caso se mira antes que «el mismo precio contado»', () => {
    expect(summary).toContain('menos que el precio contado')
    expect(summary.indexOf('menos que el precio contado')).toBeLessThan(
      summary.indexOf('el mismo precio contado')
    )
  })

  it('cita los números del cálculo, no los tecleados', () => {
    expect(summary).toContain('calc.cuotas')
    expect(summary).not.toContain('form.')
  })
})
