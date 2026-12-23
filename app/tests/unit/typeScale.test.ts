import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

// One type scale for the whole site (DESIGN.md, "The One Scale Rule"). Measured on 2026-12-22: 180
// different `font-size` values in pages and components, and titles of the same rank at four sizes,
// because every page picked its own. The 1,992 titles and 867 sizes that were off the scale were
// brought to it that same day, so there is no list of exceptions. In every page and component:
//   - its <h1> is `<PageHead>` or carries `cu-page-title` (`cu-section-title` on a listing sheet, a
//     dense tool or a "not found" state; `cu-content-title` when the text is a product's name);
//   - each <h2> carries `cu-section-title` or `cu-block-title` (`cu-eyebrow` when it is a label, like a
//     column of the footer; or it is `d-sr-only`);
//   - each `font-size` is a `--cu-font-*` token or one of their values. A page's own variable is not
//     a token, and `pt` belongs to paper (`@media print`).

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const read = (path: string) => readFileSync(resolve(appRoot, path), 'utf8')

interface Debt {
  h1?: number
  h2?: number
  size?: number
}
const KINDS = ['h1', 'h2', 'size'] as const

// The steps of tokens.css, the fluid ones of the titles included (a headline figure may use them).
const tokens = new Set(
  [...read('assets/css/tokens.css').matchAll(/--cu-font-[\w-]+:([^;]+);/g)].map(m => m[1]!.trim())
)

const TITLE = {
  h1: /\b(?:cu-page-title|cu-section-title|cu-content-title|d-sr-only)\b/,
  h2: /\b(?:cu-eyebrow|cu-section-title|cu-block-title|cu-page-title|cu-content-title|d-sr-only)\b/,
}

/** A glyph read as a picture (an emoji, a medal) is sized like an icon: `/* glyph *\/` says so. */
const isGlyph = (declaration: string) => /\/\*[^*]*\bglyph\b/.test(declaration)
const onScale = (declared: string) => {
  const value = declared.replace(/\s*!important$/, '')
  return tokens.has(value) || /^(?:var\(--cu-font-|inherit$|0$|[\d.]+pt$)/.test(value)
}

export function measure(source: string): Debt {
  const debt: Debt = {}
  const add = (kind: keyof Debt) => {
    debt[kind] = (debt[kind] ?? 0) + 1
  }
  const scriptAt = source.search(/<script\b/)
  const template = (scriptAt > source.indexOf('<template') ? source.slice(0, scriptAt) : source)
    .replace(/<style\b[\s\S]*$/, '')
    .replace(/<!--[\s\S]*?-->/g, '')
  for (const [, tag, attrs] of template.matchAll(/<(h[12])\b([^>]*)>/g)) {
    const kind = tag as 'h1' | 'h2'
    if (!TITLE[kind].test(attrs!)) add(kind)
  }
  const styles = [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]!)
  const inline = [...template.matchAll(/\sstyle="([^"]*)"/g)].map(m => m[1]!)
  for (const css of [...styles, ...inline]) {
    for (const found of css.matchAll(/(?<![\w-])font-size:([^;}\n]+)/g)) {
      const restOfLine = css.slice(found.index).split('\n', 1)[0]!
      if (!isGlyph(restOfLine) && !onScale(found[1]!.trim())) add('size')
    }
  }
  return debt
}

const files = (
  await glob('{pages,components,layouts}/**/*.{vue,css}', { cwd: appRoot, absolute: true })
)
  .map(file => relative(appRoot, file).replace(/\\/g, '/'))
  .sort()

describe('type scale (DESIGN.md, "The One Scale Rule")', () => {
  it('reads the scale from tokens.css', () => {
    expect([...tokens]).toEqual(expect.arrayContaining(['0.75rem', '0.875rem', '1rem', '1.25rem']))
  })

  it('tells a title and a size of the site from an invented one', () => {
    const page = (html: string, css = '') =>
      `<template>${html}</template><script setup>const a = '<h1>'</script><style scoped>${css}</style>`
    expect(measure(page('<h1 class="cu-page-title mb-2">A</h1><PageHead title="B" />'))).toEqual({})
    expect(measure(page('<h1 class="text-h4 text-md-h3">A</h1>'))).toEqual({ h1: 1 })
    expect(
      measure(page('<h2\n  id="x"\n  class="text-h5">A</h2><h2 class="cu-block-title">B</h2>'))
    ).toEqual({ h2: 1 })
    expect(
      measure(page('<p />', '.a { font-size: 0.86rem; }\n.b { font-size: 0.875rem }'))
    ).toEqual({ size: 1 })
    expect(measure(page('<p />', '.a{font-size:13px}.b{font-size:15px}'))).toEqual({ size: 2 })
    expect(measure(page('<p />', '.a { font-size: var(--cu-font-list); }'))).toEqual({})
    expect(measure(page('<p />', '.a { font-size: var(--my-size); }'))).toEqual({ size: 1 })
    expect(measure(page('<p />', '.a { font-size: 0.8rem !important; }'))).toEqual({})
    expect(measure(page('<p />', '.a { font-size: 8.5pt !important; }'))).toEqual({})
    expect(measure(page('<p />', '.a { font-size: 2rem; /* glyph */ }'))).toEqual({})
    expect(measure(page('<p style="font-size: 13px">A</p>'))).toEqual({ size: 1 })
  })

  it('every page, component and layout is on the scale', () => {
    const off = files.flatMap(file => {
      const debt = measure(file.endsWith('.css') ? `<style>${read(file)}</style>` : read(file))
      return KINDS.flatMap(kind => (debt[kind] ? [`${file} ${kind}: ${debt[kind]}`] : []))
    })
    expect(off).toEqual([])
  })
})
