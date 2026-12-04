import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from '@vue/compiler-sfc'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/**
 * UN LISTADO SIN RESULTADOS ES `components/EmptyResults.vue` (2026-12-03).
 *
 * Hasta ese día cada directorio escribía su frase suelta («No hay avisos con esos filtros. Probá
 * ampliar…») debajo de un «0 avisos», como texto plano o como un `VAlert` informativo, y para
 * hacer lo que la frase pedía había que subir a los chips. El dueño la encontró fea. `EmptyResults`
 * lleva un grabado del sitio, un título y los botones para salir: «Sacar "Desde 2010"» por cada
 * filtro puesto, con cuántos avisos vuelven (`useRelaxCounts`), y «Limpiar filtros».
 *
 * Este test frena la frase suelta que vuelva: un nodo de texto que abre con «No hay / No
 * encontramos / Ningún / Ninguna» y dice que no coincidió con un filtro, una búsqueda o unos
 * términos. Lo que NO cuenta: el texto adentro de `<EmptyResults>` (es su explicación).
 */
const LOOSE_EMPTY =
  /^(?:no hay|no encontramos|ningún|ninguna)\b[^.]{0,120}?(?:\bcon es[ao]s? (?:filtros?|términos|búsqueda)|\bcoincide)/i

/**
 * Archivos donde la frase vive DENTRO de otra pieza (una celda de tabla, la tarjeta de una lista)
 * y un bloque con grabado no entra. Sólo puede achicarse.
 */
const ALLOW: Record<string, string> = {
  'components/bankos/BrandDiscountTable.vue': 'el #no-data de una tabla de Vuetify',
  'components/ine/CoverageTable.vue': 'fila vacía de una tabla',
  'pages/descuentos-con-tarjeta-uruguay/index.vue': 'dentro de la tarjeta de la lista lateral',
  'pages/precio/[slug].vue': 'fila vacía de la tabla de locales',
  'pages/precios-de-supermercado-uruguay.vue': 'nota bajo la tabla, con su enlace «Ver todos»',
  'pages/tiendas-online-uruguay/index.vue': 'nota bajo la tabla de tiendas',
}

type Node = {
  type: number
  tag?: string
  content?: string
  loc?: { start: { line: number } }
  children?: Node[]
  branches?: Node[]
}

/** Las frases de «sin resultados» sueltas de una plantilla, como `línea texto`. */
function looseEmptyMessages(source: string): string[] {
  if (!/no hay|no encontramos|ningun|ningún|ninguna/i.test(source)) return []
  const ast = parse(source).descriptor.template?.ast as Node | undefined
  const found: string[] = []
  const visit = (node: Node) => {
    if (node.type === 1 && (node.tag === 'EmptyResults' || node.tag === 'empty-results')) return
    if (node.type === 2 && typeof node.content === 'string') {
      const text = node.content.replace(/\s+/g, ' ').trim()
      if (text && LOOSE_EMPTY.test(text)) found.push(`${node.loc?.start.line} ${text}`)
    }
    for (const child of node.children ?? []) visit(child)
    for (const branch of node.branches ?? []) visit(branch)
  }
  if (ast) visit(ast)
  return found
}

const files = (await glob('{pages,components,layouts}/**/*.vue', { cwd: appRoot, absolute: true }))
  .map(file => ({ file, rel: relative(appRoot, file).replaceAll('\\', '/') }))
  .filter(({ rel }) => rel !== 'components/EmptyResults.vue')

describe('an empty listing is EmptyResults, never a loose sentence', () => {
  const tpl = (body: string) => `<template><div>${body}</div></template>`

  it('recognizes the hand-written empty states', () => {
    expect(
      looseEmptyMessages(tpl('<p>No hay avisos con esos filtros. Probá ampliar el año.</p>'))
    ).toHaveLength(1)
    expect(
      looseEmptyMessages(tpl('<VAlert>Ningún programa coincide con el filtro.</VAlert>'))
    ).toHaveLength(1)
    expect(
      looseEmptyMessages(tpl('<p>No encontramos una respuesta con esos términos.</p>'))
    ).toHaveLength(1)
  })

  it('accepts EmptyResults and sentences that are not an empty listing', () => {
    expect(
      looseEmptyMessages(
        tpl('<EmptyResults title="Ningún aviso">No hay avisos con esos filtros.</EmptyResults>')
      )
    ).toEqual([])
    expect(
      looseEmptyMessages(tpl('<p>No hay un precio nacional porque no hay un carné.</p>'))
    ).toEqual([])
    expect(looseEmptyMessages(tpl('<p>Ninguna norma las obliga a cerrar en feriado.</p>'))).toEqual(
      []
    )
  })

  it('finds files to check', () => {
    expect(files.length).toBeGreaterThan(300)
  })

  it('no template writes an empty listing as a loose sentence', () => {
    const offenders = files.flatMap(({ file, rel }) =>
      looseEmptyMessages(readFileSync(file, 'utf8')).map(hit => `${rel}:${hit}`)
    )
    expect(offenders.filter(hit => !(hit.split(':')[0]! in ALLOW))).toEqual([])
  })

  it('the allowlist only names files that still need it', () => {
    const stale = Object.keys(ALLOW).filter(
      rel => !looseEmptyMessages(readFileSync(resolve(appRoot, rel), 'utf8')).length
    )
    expect(stale).toEqual([])
  })
})
