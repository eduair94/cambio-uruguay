// En un chip, botón, ícono o alerta de Vuetify 4, `color` pinta el TEXTO salvo con `variant="flat"`
// o `"elevated"`. Los dos contadores de /sucursales llevaban `color="rgba(255,255,255,0.2)"` pensado
// como fondo: el texto salía al 20 % de blanco sobre violeta, ilegible (2026-12-21). El
// `text-color="white"` que debía salvarlo es de Vuetify 2 y no hace nada desde la 3.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

const APP = resolve(__dirname, '../..')
const CONTROL = /<(?:VChip|v-chip|VBtn|v-btn|VIcon|v-icon|VAlert|v-alert)\b((?:"[^"]*"|[^>"])*)>/g
const TRANSLUCENT = /\scolor="(?:rgba|hsla)\([^"]*,\s*0?\.\d+\s*\)"/
const FILLED = /\svariant="(?:flat|elevated)"/

export function badControls(source: string): string[] {
  const html = source.replace(/<!--[\s\S]*?-->/g, '')
  return [...html.matchAll(CONTROL)]
    .map(m => m[1] as string)
    .filter(
      attrs => /\stext-color=/.test(attrs) || (TRANSLUCENT.test(attrs) && !FILLED.test(attrs))
    )
}

describe('ningún control con texto translúcido', () => {
  it('reconoce el caso', () => {
    expect(badControls('<v-chip color="rgba(255,255,255,0.2)">x</v-chip>')).toHaveLength(1)
    expect(badControls('<VBtn text-color="white">x</VBtn>')).toHaveLength(1)
    expect(badControls('<VChip variant="flat" color="rgba(255,255,255,0.16)">x</VChip>')).toEqual(
      []
    )
    expect(badControls('<VChip color="white" variant="outlined">x</VChip>')).toEqual([])
  })

  it('en páginas, componentes y layouts', async () => {
    const files = await glob('{pages,components,layouts}/**/*.vue', { cwd: APP, posix: true })
    const bad = files.flatMap(f =>
      badControls(readFileSync(join(APP, f), 'utf8')).map(a => `${f}:${a.replace(/\s+/g, ' ')}`)
    )
    expect(bad).toEqual([])
  })
})
