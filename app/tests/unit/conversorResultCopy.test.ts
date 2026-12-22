// /herramientas/conversor-unidad-indexada (18/12/2026): en Clarity la gente toca la cifra del
// resultado y la selecciona para llevársela (12-15: culrml/keqt5a toca «UYU ▫,▫▫»,
// 18in88g/1dobuut la selecciona). El resultado tiene su botón «Copiar», que copia el número sin
// símbolo y lo cuenta en GA4 como `result_copy`.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { formatNumber } from '~/utils/format'

const APP = join(__dirname, '..', '..')
const page = readFileSync(join(APP, 'pages/herramientas/conversor-unidad-indexada.vue'), 'utf8')

describe('conversor de UI: copiar el resultado', () => {
  const box = page.indexOf('data-testid="ui-result"')
  const copy = page.indexOf('data-testid="ui-result-copy"')
  const uiValue = page.indexOf('label="Valor de la UI (BCU)"')

  it('el botón «Copiar» está dentro de la caja del resultado', () => {
    expect(box).toBeGreaterThan(-1)
    expect(copy).toBeGreaterThan(box)
    expect(copy).toBeLessThan(uiValue)
    expect(page.slice(copy, page.indexOf('</VBtn>', copy))).toMatch(/@click="copyResult"/)
  })

  it('copia el número sin «$» ni «UI», con la coma decimal uruguaya', () => {
    expect(page).toMatch(/const resultText = computed\(\(\) => formatNumber\(result\.value, 2\)\)/)
    expect(page).toMatch(/navigator\.clipboard\.writeText\(resultText\.value\)/)
    expect(formatNumber(6737.6, 2)).toMatch(/^6\.737,60$/)
  })

  it('cuenta la copia en GA4 sólo si salió bien', () => {
    const fn = page.slice(page.indexOf('async function copyResult'))
    const write = fn.indexOf('writeText')
    const tracked = fn.indexOf("track('result_copy'")
    expect(tracked).toBeGreaterThan(write)
    expect(fn.slice(write, tracked)).toMatch(/catch \{[\s\S]*return/)
  })
})

describe('los campos de los conversores', () => {
  it('el de monedas lee «1.500,50» como mil quinientos con cincuenta', () => {
    const currencies = readFileSync(
      join(APP, 'pages/herramientas/conversor-de-monedas.vue'),
      'utf8'
    )
    expect(currencies).toMatch(/<DecimalField\s+v-model="amount"\s+thousands/)
    expect(currencies).not.toContain('type="number"')
  })

  it('admiten la coma: «1,5» no puede quedar en 15 ni «10.000,50» en 10', () => {
    expect(page).toMatch(/<DecimalField\s+v-model="amount"\s+thousands/)
    expect(page).toMatch(/<DecimalField\s+v-model="uiValue"/)
    expect(page).not.toContain('type="number"')
  })
})
