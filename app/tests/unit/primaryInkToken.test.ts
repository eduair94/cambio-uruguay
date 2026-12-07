import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/**
 * Las letras azules se pintan con `var(--cu-primary-ink)`, nunca con `rgb(var(--v-theme-primary))`.
 *
 * El token crudo de Vuetify es para rellenos, bordes y anillos de foco (DESIGN.md, «The Link Token
 * Rule»). Como TEXTO midió 3,76:1 sobre el navy del tema oscuro (axe, 30/11/2026), y había 231
 * reglas que lo usaban así en 128 archivos. `--cu-primary-ink` (assets/css/critical.css) es el
 * mismo azul mezclado hacia la tinta de cada tema: se declara en el elemento del tema, así que un
 * bloque claro dentro de una página oscura toma la proporción de su propio tema.
 */
const RAW_TEXT = /(?:^|[;{\s])color:\s*rgb\(var\(--v-theme-primary\)\)/g

function styleOf(source: string, file: string): string {
  if (file.endsWith('.css')) return source
  return [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n')
}

describe('el azul como texto pasa por --cu-primary-ink', () => {
  it('critical.css declara el token en cada tema', () => {
    const css = readFileSync(resolve(appRoot, 'assets/css/critical.css'), 'utf8')
    expect(css).toMatch(
      /:root,\s*\.v-theme--dark,\s*\.v-theme--light\s*\{\s*--cu-primary-ink:\s*color-mix\(/
    )
    expect(css).toMatch(/\.text-primary\s*\{\s*color:\s*var\(--cu-primary-ink\);/)
  })

  it('ninguna regla pinta texto con el primary crudo', async () => {
    const files = await glob('{components,pages,layouts,assets}/**/*.{vue,css}', {
      cwd: appRoot,
      absolute: true,
      ignore: ['**/node_modules/**'],
    })
    const offenders: string[] = []
    for (const file of files) {
      const css = styleOf(readFileSync(file, 'utf8'), file).replace(/\/\*[\s\S]*?\*\//g, '')
      const hits = css.match(RAW_TEXT)
      if (hits) offenders.push(`${relative(appRoot, file).replace(/\\/g, '/')} (${hits.length})`)
    }
    expect(offenders).toEqual([])
  })

  it('el detector ve el texto y deja pasar bordes, fondos y el token', () => {
    expect('.a { color: rgb(var(--v-theme-primary)); }'.match(RAW_TEXT)).toHaveLength(1)
    expect('.a { border-color: rgb(var(--v-theme-primary)); }'.match(RAW_TEXT)).toBeNull()
    expect('.a { background-color: rgb(var(--v-theme-primary)); }'.match(RAW_TEXT)).toBeNull()
    expect('.a { color: var(--cu-primary-ink); }'.match(RAW_TEXT)).toBeNull()
  })
})
