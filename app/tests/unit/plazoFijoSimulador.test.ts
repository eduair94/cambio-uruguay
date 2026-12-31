import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { compileScript, parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import * as vue from 'vue'
import { describe, expect, it } from 'vitest'
import * as calculators from '../../utils/calculators'
import * as format from '../../utils/format'
import * as investments from '../../utils/investments'
import * as banks from '../../utils/plazoFijoBancos'

// Ejecutamos el setup de la página para cambiar los mismos campos que usa el formulario.
const filename = resolve(__dirname, '../../pages/herramientas/calculadora-plazo-fijo.vue')
const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename })
const { content } = compileScript(descriptor, { id: 'plazo-fijo' })
const { outputText } = ts.transpileModule(content, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
})

function simulator() {
  const modules: Record<string, unknown> = {
    vue,
    '~/utils/calculators': calculators,
    '~/utils/format': format,
    '~/utils/investments': investments,
    '~/utils/plazoFijoBancos': banks,
  }
  const context = {
    exports: {} as any,
    require: (id: string) => modules[id],
    useLocalePath: () => (path: string) => path,
  }
  runInNewContext(outputText, context)
  return context.exports.default.setup({}, { expose: () => undefined })
}

describe('tasa del simulador de plazo fijo', () => {
  it('al pasar de pesos a dólares y a un mes calcula con la referencia del nuevo tramo', () => {
    const s = simulator()
    s.currency.value = 'USD'
    const usd = investments.brouTrancheFor('USD', 12)!.online
    expect(s.ratePct.value).toBe(usd)
    expect(s.r.value.interest).toBe(Math.round(100_000 * usd) / 100)
    s.months.value = 1
    expect(s.ratePct.value).toBe(investments.brouTrancheFor('USD', 1)!.online)
  })

  it('no arrastra una oferta elegida con Usar a otra moneda', () => {
    const s = simulator()
    s.applyRate(3.75)
    expect(s.ratePct.value).toBe(3.75)
    s.currency.value = 'UI'
    expect(s.ratePct.value).toBe(investments.brouTrancheFor('UI', 12)!.online)
  })

  it('conserva una tasa escrita, incluso si coincide con la referencia anterior', () => {
    const s = simulator()
    const manual = s.ratePct.value
    s.ratePct.value = manual
    s.currency.value = 'USD'
    s.months.value = 3
    expect(s.ratePct.value).toBe(manual)
  })

  it('sin referencia espera una tasa en vez de simular con la de otro plazo', () => {
    const s = simulator()
    s.currency.value = 'UI'
    s.months.value = 1
    expect(s.ratePct.value).toBeNull()
    expect(s.r.value).toBeNull()
    s.ratePct.value = 0
    expect(s.r.value.interest).toBe(0)
  })

  it('no muestra una ganancia de cero si falta un dato o es negativo', () => {
    const s = simulator()
    s.ratePct.value = null
    expect(s.r.value).toBeNull()
    s.ratePct.value = -2
    expect(s.r.value).toBeNull()
    s.ratePct.value = 4
    s.principal.value = null
    expect(s.r.value).toBeNull()
    s.principal.value = 100_000
    s.months.value = 0
    expect(s.r.value).toBeNull()
    s.months.value = 12
    expect(s.r.value.interest).toBe(4000)
  })
})

it('no imprime infinito si el plazo desborda el cálculo', () => {
  const s = simulator()
  s.ratePct.value = 5
  s.months.value = 999999999999
  expect(s.r.value).toBeNull()
})
