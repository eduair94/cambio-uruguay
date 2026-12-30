// Un campo vacío no es un cero: borrar el monto mostraba «Te cuesta $ 0» y «la ruta cripto sale $ 0
// más barata» en el adelanto, y «$ 0» en la de inflación (revisión del 25/12/2026).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const page = (name: string) => readFileSync(join(__dirname, '..', '..', 'pages', name), 'utf8')

describe('las calculadoras piden el dato que falta', () => {
  it('el adelanto no muestra costo ni veredicto sin monto y plazo', () => {
    const source = page('adelanto-de-efectivo-tarjeta-de-credito.vue')
    const falta = source.indexOf('v-if="!completo"')
    const faltaCripto = source.indexOf('v-if="!cryptoCompleto"')
    expect(falta).toBeGreaterThan(-1)
    expect(source.indexOf('advance.costoTotal')).toBeGreaterThan(falta)
    expect(faltaCripto).toBeGreaterThan(falta)
    expect(source.indexOf('crypto.costoTotal')).toBeGreaterThan(faltaCripto)
    expect(source.indexOf('verdict.text')).toBeGreaterThan(faltaCripto)
    // Con 100 % de spread la deuda daba $ 0 y la ruta cripto «$ 21.208 más barata».
    expect(source).toContain('porcentaje.value >= 0 && porcentaje.value < 100')
    // Con 999.999.999.999 días el interés compuesto daba «$ Infinity» en toda la tabla.
    expect(source).toContain('Number(dias.value) <= DIAS_MAX')
  })

  it('la de inflación no calcula con un campo vacío ni con −100 % o menos', () => {
    const source = page('herramientas/calculadora-inflacion.vue')
    expect(source.indexOf('formatUYU(r.nominal)')).toBeGreaterThan(source.indexOf('v-if="!r"'))
    expect(source).toContain('inflationPct.value === null || inflationPct.value <= -100')
    expect(source).not.toContain('inflationPct.value || 0')
  })

  it('la de aguinaldo no muestra un sueldo del mes negativo', () => {
    const source = page('herramientas/calculadora-aguinaldo.vue')
    expect(source).toMatch(/const sueldoMensual = computed\(\(\) =>\s+nonNegative\(/)
  })
})
