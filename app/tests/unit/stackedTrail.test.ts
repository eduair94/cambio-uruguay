import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from '@vue/compiler-sfc'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/**
 * Lo que queda debajo de un título arranca a la izquierda (DESIGN.md, "The Stack Reads From The
 * Left Rule"). En una fila que envuelve (`flex-wrap`), un `ml-auto` en el último elemento lo empuja
 * a la derecha también cuando bajó solo al renglón siguiente: en el teléfono la fecha de una
 * tarjeta quedaba contra el borde derecho, un renglón debajo de un título que arranca a la
 * izquierda (/acerca, /estafas-uruguay, /dolar-hoy, medido el 30/11/2026). Ese último elemento
 * lleva `cu-trail`, que sólo empuja mientras comparte el renglón (`assets/css/critical.css`).
 *
 * Esto lee la fuente; `npm run audit:stacked` mide la página dibujada, que es donde el defecto
 * existe: un `margin-left: auto` escrito en un `<style>` no pasa por acá.
 */
const AUTO_START = /(?:^|\s)m[ls]-auto(?:\s|$)/
const WRAPS = /(?:^|\s)flex-wrap(?:\s|$)/

type Node = {
  type: number
  tag?: string
  loc?: { start: { line: number } }
  props?: Array<{ type: number; name: string; value?: { content: string } }>
  children?: Node[]
}

const staticClass = (node: Node): string =>
  node.props?.find(prop => prop.type === 6 && prop.name === 'class')?.value?.content ?? ''

/** Los `ml-auto` / `ms-auto` cuyo padre es una fila que envuelve, como `línea <tag>`. */
function autoMarginInWrappingRow(source: string): string[] {
  // Parsing 900 templates takes seconds; ten of them mention an auto margin at all.
  if (!/\bm[ls]-auto\b/.test(source)) return []
  const ast = parse(source).descriptor.template?.ast as Node | undefined
  const found: string[] = []
  const visit = (node: Node, parent?: Node) => {
    if (node.type === 1 && parent && AUTO_START.test(staticClass(node))) {
      if (WRAPS.test(staticClass(parent))) found.push(`${node.loc?.start.line} <${node.tag}>`)
    }
    for (const child of node.children ?? []) visit(child, node.type === 1 ? node : parent)
  }
  if (ast) visit(ast)
  return found
}

const files = await glob('{pages,components,layouts}/**/*.vue', { cwd: appRoot, absolute: true })

describe('a wrapping row closes with cu-trail, not with an auto margin', () => {
  it('recognizes the auto margin inside a wrapping row', () => {
    const bad = `<template><div class="d-flex flex-wrap ga-2"><b>Título</b><span class="text-caption ml-auto">fecha</span></div></template>`
    expect(autoMarginInWrappingRow(bad)).toEqual(['1 <span>'])
    expect(autoMarginInWrappingRow(bad.replace('ml-auto', 'ms-auto'))).toHaveLength(1)
  })

  it('accepts cu-trail, a row that does not wrap and a responsive margin', () => {
    const row = (parent: string, child: string) =>
      `<template><div class="${parent}"><b>Título</b><span class="${child}">fecha</span></div></template>`
    expect(autoMarginInWrappingRow(row('d-flex flex-wrap', 'cu-trail'))).toEqual([])
    expect(autoMarginInWrappingRow(row('d-flex align-center', 'ml-auto'))).toEqual([])
    expect(autoMarginInWrappingRow(row('d-flex flex-wrap', 'ms-sm-auto'))).toEqual([])
  })

  it('finds files to check', () => {
    expect(files.length).toBeGreaterThan(300)
  })

  it('no template pushes the last piece of a wrapping row with an auto margin', () => {
    const offenders = files.flatMap(file =>
      autoMarginInWrappingRow(readFileSync(file, 'utf8')).map(
        hit => `${relative(appRoot, file).replaceAll('\\', '/')}:${hit}`
      )
    )
    expect(offenders).toEqual([])
  })

  it('cu-trail is defined with its spacer', () => {
    const critical = readFileSync(resolve(appRoot, 'assets/css/critical.css'), 'utf8')
    expect(critical).toMatch(/\.cu-trail\s*\{\s*order:\s*2;/)
    expect(critical).toMatch(/:has\(> \.cu-trail\)::after\s*\{[^}]*flex:\s*1 1 0;[^}]*order:\s*1;/)
  })
})
