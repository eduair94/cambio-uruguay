import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import postcss from 'postcss'
import { describe, expect, it } from 'vitest'

// The app bar is fixed: an in-page anchor without a scroll-margin-top lands under it
// ("Ver el recorrido completo" in /alquilar-en-uruguay, 2026-12-06). critical.css gives every
// id inside the page a default offset at zero specificity, so component rules still win.

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const read = (path: string) => readFileSync(resolve(appRoot, path), 'utf8')

const declarations = (file: string, selector: string) => {
  const found: Record<string, string> = {}
  postcss.parse(read(file)).walkRules(rule => {
    if (rule.parent?.type !== 'root' || !rule.selectors.includes(selector)) return
    rule.walkDecls(decl => {
      found[decl.prop] = decl.value
    })
  })
  return found
}

describe('in-page anchor offset', () => {
  it('declares the token in tokens.css, taller than the 64 px app bar', () => {
    const value = declarations('assets/css/tokens.css', ':root')['--cu-anchor-offset']
    expect(value).toMatch(/^\d+px$/)
    expect(Number.parseInt(value!, 10)).toBeGreaterThan(64)
  })

  it('applies it to every id in the page at zero specificity, outside any layer', () => {
    expect(declarations('assets/css/critical.css', ':where(.v-main [id])')).toEqual({
      'scroll-margin-top': 'var(--cu-anchor-offset)',
    })
  })
})
