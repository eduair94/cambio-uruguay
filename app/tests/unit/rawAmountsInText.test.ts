// Lo que se escribe en un campo no se imprime crudo: con «-5000» el sueldo ofrecido salía «− $ 5.000»
// al lado de una cuenta que ya lo había tomado como 0, y el auto con deuda sumaba un precio negativo
// que el total no contaba (revisión del 30/12/2026).
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = join(__dirname, '..', '..')
const pages = readdirSync(join(root, 'pages'), { recursive: true, encoding: 'utf8' })
  .filter(name => name.endsWith('.vue'))
  .map(name => join(root, 'pages', name))

const FORMATTER = String.raw`\b(?:money|uyu|usd|pesos|plata|fmt\w*|format\w*)`

/** El modelo de un campo numérico: `v-model.number`, o el de un `DecimalField`. */
const NUMERIC_MODEL = /(?:v-model\.number|<DecimalField\s+v-model)="([\w.]+)"/g

/** Llamadas a un formateador de montos con el modelo de un campo numérico tal cual. */
function rawAmounts(source: string): string[] {
  const models = [...source.matchAll(NUMERIC_MODEL)].map(match => match[1]!)
  return [...new Set(models)].flatMap(model => {
    const name = model.replaceAll('.', String.raw`\.`)
    const call = new RegExp(
      String.raw`${FORMATTER}\(\s*${name}(?:\.value)?(?:\s*\|\|\s*0)?\s*[,)]`,
      'g'
    )
    // `{{ peso || 0 }}` y `{{ Math.floor(prendas || 0) }}`: con un negativo, `|| 0` no hace nada.
    const bare = new RegExp(String.raw`\{\{\s*(?:Math\.\w+\()?${name}\s*\|\|\s*0\)?\s*\}\}`, 'g')
    return [...source.matchAll(call), ...source.matchAll(bare)].map(match => match[0])
  })
}

describe('los montos que se imprimen salen de la cuenta, no del campo', () => {
  it('reconoce el modelo crudo y acepta el saneado', () => {
    const field = '<VTextField v-model.number="form.askingPrice" />'
    expect(rawAmounts(`${field}{{ money(form.askingPrice) }}`)).toHaveLength(1)
    expect(rawAmounts(`${field}{{ money(form.askingPrice || 0) }}`)).toHaveLength(1)
    expect(rawAmounts(`${field}{{ form.askingPrice || 0 }}`)).toHaveLength(1)
    expect(rawAmounts(`${field}{{ Math.floor(form.askingPrice || 0) }}`)).toHaveLength(1)
    expect(rawAmounts(`${field}{{ money(nonNegative(form.askingPrice)) }}`)).toHaveLength(0)
    expect(rawAmounts('<DecimalField\n  v-model="saldo"\n/>{{ fmtPesos(saldo) }}')).toHaveLength(1)
  })

  it('ninguna página imprime un campo numérico sin sanear', () => {
    expect(pages.length).toBeGreaterThan(200)
    const found = pages.flatMap(file =>
      rawAmounts(readFileSync(file, 'utf8')).map(call => `${relative(root, file)}: ${call}`)
    )
    expect(found).toEqual([])
  })
})
