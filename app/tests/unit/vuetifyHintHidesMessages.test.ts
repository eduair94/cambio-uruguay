import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// Vuetify's VInput shows `hint` instead of `messages` whenever the hint is persistent (or the field
// has focus): `errorMessages` > `hint` > `messages`. A field with `persistent-hint` and a
// `:messages` therefore never shows the message. That hid «Contanos un poco más: al menos 3
// letras.» in the report box of /descuentos-con-tarjeta-uruguay (2026-12-20): «Enviar» stayed grey
// with no reason given. Put the conditional text in the hint instead.

const ROOT = resolve(__dirname, '../..')
const DIRS = ['pages', 'components', 'layouts']

function vueFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return vueFiles(path)
    return path.endsWith('.vue') ? [path] : []
  })
}

/** Opening tags that carry both `persistent-hint` and a `messages` prop. */
function offenders(source: string): string[] {
  const found: string[] = []
  for (const match of source.matchAll(/<([a-z][\w-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi)) {
    const attrs = match[2]!
    if (/(?:^|\s)persistent-hint\b/.test(attrs) && /(?:^|\s)(?::|v-bind:)?messages=/.test(attrs))
      found.push(match[1]!)
  }
  return found
}

describe('Vuetify hint vs messages', () => {
  it('finds the pattern it guards against', () => {
    expect(
      offenders(
        `<VTextarea hint="Ejemplo" persistent-hint :messages="short ? 'Más' : undefined" />`
      )
    ).toEqual(['VTextarea'])
    expect(offenders(`<VTextarea :hint="short ? 'Más' : 'Ejemplo'" persistent-hint />`)).toEqual([])
    expect(offenders(`<VTextField :error-messages="err" persistent-hint hint="x" />`)).toEqual([])
  })

  it('no field hides its messages behind a persistent hint', () => {
    const bad = DIRS.flatMap(dir => vueFiles(join(ROOT, dir))).flatMap(file =>
      offenders(readFileSync(file, 'utf8')).map(tag => `${relative(ROOT, file)} <${tag}>`)
    )
    expect(bad).toEqual([])
  })
})
