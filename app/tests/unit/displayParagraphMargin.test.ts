import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Un `<p class="text-h4">` heredaba el margen del navegador (1em = 34 px) y dejaba un hueco sobre
// el precio de la ficha de un auto en el celular (2026-12-02). La regla vive en el CSS global para
// arreglar las ~26 cifras que usan el mismo patrón, DENTRO de la capa de resets: sin capa le
// ganaría a cualquier `mt-*` de Vuetify (tests/unit/resetsInLayer.test.ts).
const CSS = readFileSync(join(__dirname, '..', '..', 'assets', 'css', 'critical.css'), 'utf8')

describe('párrafo con tipografía de título', () => {
  it('lleva el margen de un párrafo, no 1em de su propia letra, y en la capa de resets', () => {
    const rule =
      /:where\(p\.text-h1, p\.text-h2, p\.text-h3, p\.text-h4, p\.text-h5\)\s*\{\s*margin-block-start:\s*1rem;\s*\}/
    expect(CSS).toMatch(rule)
    const at = CSS.search(rule)
    const layer = CSS.lastIndexOf('@layer vuetify-overrides.cu-reset', at)
    expect(layer, 'dentro de la capa de resets').toBeGreaterThan(-1)
    // Ninguna llave que cierre la capa entre su apertura y la regla: la regla está adentro.
    expect(CSS.slice(layer, at).match(/^\}/m)).toBeNull()
  })
})
