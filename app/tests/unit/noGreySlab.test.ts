import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/**
 * Una tarjeta `tonal` SIN color no es un panel suave: Vuetify la tiñe con el 12 % de la tinta del
 * texto y en el tema claro queda una losa gris oscura. En el barrido visual del 22/12/2026 había 43,
 * en 24 archivos. El recuadro tranquilo del sitio es `variant="flat"` con `cu-panel`; el tonal queda para
 * cuando el color dice algo (`color="success"`).
 */
describe('ninguna tarjeta tonal sin color', () => {
  it('usa cu-panel', async () => {
    const files = await glob('{pages,components,layouts}/**/*.vue', {
      cwd: appRoot,
      absolute: true,
    })
    expect(files.length).toBeGreaterThan(300)
    const found: string[] = []
    for (const file of files) {
      const source = readFileSync(file, 'utf8')
      for (const tag of source.matchAll(/<(?:VCard|v-card)\b((?:"[^"]*"|[^>"])*)>/g)) {
        const attributes = tag[1]!
        if (!/\svariant="tonal"/.test(attributes) || /\s:?color=/.test(attributes)) continue
        const line = source.slice(0, tag.index).split('\n').length
        found.push(`${relative(appRoot, file).replaceAll('\\', '/')}:${line}`)
      }
    }
    expect(found).toEqual([])
  })
})
