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

  // Apilada, la tabla esconde su encabezado, que es por donde se ordena. TableTools muestra su
  // menú «Ordenar» mientras la tabla está en tarjetas: con `cu-stack-md` eso es hasta 960 px, no
  // hasta 600. Sin esto, entre 600 y 960 px una tabla apilada dentro de TableTools no se podía
  // ordenar de ninguna forma.
  it('TableTools conserva el menú de orden mientras la tabla sigue apilada', () => {
    const tools = readFileSync(join(__dirname, '..', '..', 'components/TableTools.vue'), 'utf8')
    expect(tools).toMatch(/stackMd\.value = !!table\.closest\('\.cu-stack-md'\)/)
    expect(tools).toMatch(/'cu-table-tools--stack-md': stackMd/)
    expect(tools).toMatch(
      /@media \(min-width: 600px\) \{\s*\.cu-table-tools--cards:not\(\.cu-table-tools--stack-md\) \.cu-table-tools__sort \{\s*display: none;/
    )
    expect(tools).toMatch(
      /@media \(min-width: 960px\) \{\s*\.cu-table-tools--stack-md \.cu-table-tools__sort \{\s*display: none;/
    )
  })
})

/**
 * La fila apilada de un `VDataTable` reparte cada celda en dos mitades. La columna del nombre
 * (`cu-cell-title`) y una de prosa (`cu-cell-prose`) piden otra cosa desde sus `headers`, con
 * `cellProps`. Las reglas viven una vez en la hoja compartida y sólo pueden actuar en la fila
 * apilada: una clase que también cambiara la celda de la tabla de escritorio rompería el orden y
 * la alineación de las columnas en la pantalla ancha.
 */
describe('la fila apilada de un VDataTable', () => {
  const bare = CSS.replace(/\/\*[\s\S]*?\*\//g, '')
  const selectors = [...bare.matchAll(/([^{}]+)\{[^{}]*\}/g)]
    .flatMap(match => match[1]!.split(','))
    .map(selector => selector.trim())

  it('cu-cell-title sólo existe dentro de la fila apilada', () => {
    const title = selectors.filter(selector => selector.includes('cu-cell-title'))
    expect(title.length).toBeGreaterThanOrEqual(4)
    for (const selector of title)
      expect(selector, selector).toMatch(/^\.v-data-table__tr--mobile > td\.cu-cell-title/)
  })

  it('la prosa de una fila apilada se lee desde la izquierda', () => {
    expect(bare).toMatch(
      /\.v-data-table__tr--mobile > td\.cu-cell-prose > \.v-data-table__td-value \{\s*text-align: start;/
    )
  })

  // Sin la clase en los headers la regla no hace nada: estas son las tablas de registros cuyo
  // nombre se partía en renglones debajo de un rótulo que no informa.
  it.each([
    'pages/monopatines-electricos-uruguay/index.vue',
    'pages/bicicletas-electricas-uruguay/index.vue',
    'pages/que-empresa-abrir-uruguay.vue',
    'pages/cotizaciones-de-la-region.vue',
    'pages/comparativa-tasadores-de-autos-uruguay.vue',
  ])('%s declara la columna del nombre', page => {
    const source = readFileSync(join(__dirname, '..', '..', page), 'utf8')
    expect(source).toMatch(/cellProps: \{ class: 'cu-cell-title' \}/)
  })
})
