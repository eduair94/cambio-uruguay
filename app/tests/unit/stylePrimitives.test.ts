import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import postcss from 'postcss'
import { describe, expect, it } from 'vitest'

// The primitives sheet (docs/app/ESTILOS.md) only works if it stays flat: outside any
// @layer (so it behaves like the scoped page rules it replaced) and one class per selector
// (so a page's own scoped rule, 0,2,0, still wins when the page sets itself apart).

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const read = (path: string) => readFileSync(resolve(appRoot, path), 'utf8')

const CATALOG = [
  'cu-panel',
  'cu-callout',
  'cu-lead',
  'cu-ink-soft',
  'cu-measure',
  'cu-eyebrow',
  'cu-list',
  'cu-sources',
  'cu-sources-stack',
  'cu-num',
  'cu-term',
  'cu-honeypot',
  'cu-stretched-link',
]

describe('primitives.css', () => {
  const root = postcss.parse(read('assets/css/primitives.css'))

  it('has no @layer and no other at-rule', () => {
    const atRules: string[] = []
    root.walkAtRules(rule => {
      atRules.push(rule.name)
    })
    expect(atRules).toEqual([])
  })

  it('writes one class per selector', () => {
    root.walkRules(rule => {
      for (const selector of rule.selectors) {
        expect(selector).toMatch(/^\.cu-[a-z-]+(?:::after)?$/)
      }
    })
  })

  it('defines exactly the catalog in docs/app/ESTILOS.md', () => {
    const defined = new Set<string>()
    root.walkRules(rule => {
      for (const selector of rule.selectors) defined.add(selector.replace(/^\.|::after$/g, ''))
    })
    expect([...defined].sort()).toEqual([...CATALOG].sort())
  })

  it('documents every primitive in the style guide', () => {
    const guide = readFileSync(resolve(appRoot, '../docs/app/ESTILOS.md'), 'utf8')
    for (const name of CATALOG) expect(guide).toContain(`\`.${name}\``)
  })
})

describe('global stylesheet order', () => {
  const config = read('nuxt.config.ts')
  const at = (path: string) => config.indexOf(`'~/assets/${path}'`)

  it('loads tokens, then primitives, before every other global sheet', () => {
    expect(at('css/tokens.css')).toBeGreaterThan(at('variables.scss'))
    expect(at('css/primitives.css')).toBeGreaterThan(at('css/tokens.css'))
    expect(at('css/critical.css')).toBeGreaterThan(at('css/primitives.css'))
  })
})
