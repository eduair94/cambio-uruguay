/**
 * Un campo numérico sin `step` es de enteros (así lo define HTML, y así lo trata
 * `app/plugins/whole-number-thousands.client.ts`: «0.125» no entra y «1.250» se lee como mil
 * doscientos cincuenta). Un porcentaje o una tasa sin `step` perdía sus decimales en silencio, así
 * que todo campo que los admite tiene que declararlo. Medido el 21/12/2026: 194 campos sin
 * `step`, de los que una veintena eran tasas, porcentajes o precios en dólares con centavos.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const APP = resolve(__dirname, '../..')

function vueFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return vueFiles(path)
    return path.endsWith('.vue') ? [path] : []
  })
}

/** Lo que delata un campo decimal: un sufijo o un rótulo de porcentaje, una tasa, un precio por kg. */
const DECIMAL_HINT = /suffix="%"|label="[^"]*(?:\(%\)|\btasa\b|US\$\/kg)[^"]*"/i

describe('number fields that take decimals declare a step', () => {
  it('every percentage or rate field has one', () => {
    const missing: string[] = []
    for (const file of [...vueFiles(join(APP, 'pages')), ...vueFiles(join(APP, 'components'))]) {
      const src = readFileSync(file, 'utf8')
      for (const match of src.matchAll(/<(?:VTextField|v-text-field)\b[^>]*>/g)) {
        const tag = match[0]
        if (!tag.includes('type="number"') || !DECIMAL_HINT.test(tag) || /\bstep=/.test(tag))
          continue
        const line = src.slice(0, match.index).split('\n').length
        missing.push(`${relative(APP, file).replace(/\\/g, '/')}:${line}`)
      }
    }
    expect(missing).toEqual([])
  })
})
