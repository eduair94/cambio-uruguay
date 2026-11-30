import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * `cu-stack-md` repite, entre 600 y 959,98 px, las reglas con que `cu-mobile-cards` apila una tabla
 * en el teléfono. Son dos copias en la misma hoja (CSS a secas no tiene con qué compartirlas): si
 * alguien arregla el modo de tarjetas del teléfono y no el del apaisado, una tabla se ve distinta
 * según cómo se sostenga el aparato. Este test compara las dos.
 */
const CSS = readFileSync(join(__dirname, '..', '..', 'assets/css/responsive-tables.css'), 'utf8')

// La regla al principio de un renglón: el comentario de la hoja también nombra los dos cortes.
function block(start: string): string {
  const from = CSS.indexOf('\n' + start) + 1
  expect(from, start).toBeGreaterThan(0)
  let depth = 0
  for (let i = CSS.indexOf('{', from); i < CSS.length; i++) {
    if (CSS[i] === '{') depth++
    if (CSS[i] === '}' && --depth === 0) return CSS.slice(CSS.indexOf('{', from) + 1, i)
  }
  throw new Error('bloque sin cerrar: ' + start)
}

const normalize = (css: string) =>
  css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .trim()

describe('cu-stack-md', () => {
  const phone = normalize(block('@media (max-width: 599.98px)'))
  const landscape = normalize(block('@media (min-width: 600px) and (max-width: 959.98px)'))

  it('son las mismas reglas del teléfono, con el selector calificado', () => {
    expect(landscape.replaceAll('.cu-mobile-cards.cu-stack-md', '.cu-mobile-cards')).toBe(phone)
  })

  it('ninguna regla del apaisado alcanza a una tabla que no lo pidió', () => {
    const selectors = landscape
      .split('}')
      .map(rule => rule.split('{')[0]!.trim())
      .filter(Boolean)
      .flatMap(list => list.split(','))
    expect(selectors.length).toBeGreaterThan(10)
    for (const selector of selectors) expect(selector, selector).toContain('.cu-stack-md')
  })

  it('corta donde el VDataTable deja de apilarse (960 px)', () => {
    expect(CSS).toMatch(/@media \(min-width: 600px\) and \(max-width: 959\.98px\)/)
  })
})
