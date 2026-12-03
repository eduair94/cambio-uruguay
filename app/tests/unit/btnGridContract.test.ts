import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * `cu-btn-grid` (assets/css/legacy-vuetify.css, 4b) ES el aspecto del grupo de opciones de un
 * formulario. Una página que además escribe `divided`, `variant` o un `flex-wrap` vuelve a pelear
 * con la tira de alto fijo de Vuetify, que es como se aplastaron las opciones a 19 px (2026-12-03).
 */
const APP = join(__dirname, '..', '..')

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return vueFiles(full)
    return entry.name.endsWith('.vue') ? [full] : []
  })
}

const toggles = ['components', 'pages'].flatMap(dir =>
  vueFiles(join(APP, dir)).flatMap(file =>
    Array.from(readFileSync(file, 'utf8').matchAll(/<VBtnToggle\b[^>]*>/g), ([tag]) => ({
      file: relative(APP, file).replace(/\\/g, '/'),
      tag,
    }))
  )
)

describe('botones de opciones', () => {
  it('los encuentra', () => {
    expect(toggles.filter(({ tag }) => tag.includes('cu-btn-grid')).length).toBeGreaterThan(20)
  })

  it('cu-btn-grid no lleva divided, elevated, flex-wrap ni w-100', () => {
    const bad = toggles
      .filter(({ tag }) => tag.includes('cu-btn-grid'))
      .filter(({ tag }) => /\bdivided\b|variant="elevated"|flex-wrap|\bw-100\b/.test(tag))
    expect(bad).toEqual([])
  })

  it('ningún grupo se hace envolver con una utilidad: la tira ya envuelve sola', () => {
    expect(toggles.filter(({ tag }) => /flex-wrap/.test(tag))).toEqual([])
  })
})
