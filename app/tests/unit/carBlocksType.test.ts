import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

/**
 * Los bloques de la vista rápida y de la ficha de un auto (`cars/FigureBlock.vue`) se leen como una
 * sola pieza: mismo tamaño para lo mismo.
 *
 * `typeScale.test.ts` mira los tamaños ESCRITOS. «Repuestos en venta» no escribía ninguno, heredaba
 * los 16 px de la página y se leía más grande que su propio título (23/12/2026). Por eso el marco
 * pone el tamaño, y cada bloque sólo puede apartarse a estos.
 */
const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const read = (file: string) => readFileSync(resolve(appRoot, file), 'utf8')

const STEPS: Record<string, string> = {
  '0.75rem': 'rótulo',
  'var(--cu-font-label)': 'rótulo',
  '0.8rem': 'nota',
  'var(--cu-font-meta)': 'nota',
  '0.875rem': 'texto, título del bloque',
  'var(--cu-font-list)': 'texto, título del bloque',
  inherit: 'el del marco',
  '1rem': 'dato destacado',
  'var(--cu-font-body)': 'dato destacado',
  '1.25rem': 'la cifra del bloque',
  'var(--cu-font-title)': 'la cifra del bloque',
}
const sizes = (source: string) =>
  Array.from(source.matchAll(/(?<![\w-])font-size:([^;]+);/g), ([, value]) => value!.trim())

const blocks = (await glob('components/cars/*.vue', { cwd: appRoot, absolute: true }))
  .map(file => relative(appRoot, file).replace(/\\/g, '/'))
  .filter(file => read(file).includes('<CarsFigureBlock'))

describe('los bloques de un auto comparten sus tamaños de texto', () => {
  it('el marco pone el tamaño de lo que un bloque no declara', () => {
    const frame = /\.car-figure \{([^}]*)\}/.exec(read('components/cars/FigureBlock.vue'))![1]!
    expect(sizes(frame)).toEqual(['var(--cu-font-list)'])
  })

  it('el cuerpo de la vista rápida también: un aviso suelto no hereda los 16 px de la página', () => {
    const body = /\.quick-view__body \{([^}]*)\}/.exec(
      read('components/directory/QuickView.vue')
    )![1]!
    expect(sizes(body)).toEqual(['var(--cu-font-list)'])
  })

  it('encuentra los bloques', () => {
    expect(blocks).toContain('components/cars/PartsForSale.vue')
    expect(blocks.length).toBeGreaterThan(6)
  })

  it.each(blocks)('%s no inventa un tamaño', file => {
    expect(sizes(read(file)).filter(size => !(size in STEPS))).toEqual([])
  })
})
