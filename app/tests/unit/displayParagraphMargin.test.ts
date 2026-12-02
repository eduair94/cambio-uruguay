import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Un `<p class="text-h4">` heredaba el margen del navegador (1em = 34 px) y dejaba un hueco sobre
// el precio de la ficha de un auto en el celular (2026-12-02). La regla vive en el CSS global para
// arreglar las ~26 cifras que usan el mismo patrón; ver assets/css/legacy-vuetify.css, bloque 6.
const CSS = readFileSync(join(__dirname, '..', '..', 'assets', 'css', 'legacy-vuetify.css'), 'utf8')

describe('párrafo con tipografía de título', () => {
  it('lleva el margen de un párrafo, no 1em de su propia letra', () => {
    const rule =
      /:where\(p\.text-h1, p\.text-h2, p\.text-h3, p\.text-h4, p\.text-h5\)\s*\{\s*margin-top:\s*1rem;\s*\}/
    expect(CSS).toMatch(rule)
  })
})
