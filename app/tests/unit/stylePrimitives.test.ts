import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import postcss from 'postcss'
import { describe, expect, it } from 'vitest'

// The primitives sheet (docs/app/ESTILOS.md) only works if it stays flat: outside any
// @layer (so it behaves like the scoped page rules it replaced) and one class per selector
// (so a page's own scoped rule, 0,2,0, still wins when the page sets itself apart). The one
// descendant form is `.cu-links a` (0,1,1): the container carries it so v-html links get it.

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const read = (path: string) => readFileSync(resolve(appRoot, path), 'utf8')

const CATALOG = [
  'cu-panel',
  'cu-gap-above',
  'cu-gap-below',
  'cu-listing-title',
  'cu-listing-price',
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
  'cu-formula',
  'cu-formula-op',
  'cu-term-law',
  'cu-term-result',
  'cu-note',
  'cu-honeypot',
  'cu-stretched-link',
  'cu-link',
  'cu-links',
  'cu-icon-link',
  'cu-target',
  'cu-list-reset',
  'cu-surface',
  'cu-cover',
  'cu-compare-keys',
  'cu-edge-fade',
  'cu-scroll-stable',
  'cu-page-title',
  'cu-section-title',
  'cu-content-title',
  'cu-band',
  'cu-block-title',
  'cu-tail-block',
  'cu-tail-lead',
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
        expect(selector).toMatch(/^\.cu-[a-z-]+(?:::after| a)?(?::hover)?$/)
      }
    })
  })

  it('defines exactly the catalog in docs/app/ESTILOS.md', () => {
    const defined = new Set<string>()
    root.walkRules(rule => {
      for (const selector of rule.selectors)
        defined.add(selector.replace(/^\.|::after$|:hover$/g, '').replace(/ a$/, ''))
    })
    expect([...defined].sort()).toEqual([...CATALOG].sort())
  })

  // In a right-to-left page the scrollable side is the left one: a field parked at `left: -9999px`
  // made phones lay the page out 1,560 px wide and show it blank in ar, fa, ur and he.
  it('hides the bot trap on the start side, where neither direction scrolls', () => {
    const trap = new Map<string, string>()
    root.walkRules('.cu-honeypot', rule =>
      rule.walkDecls(decl => {
        trap.set(decl.prop, decl.value)
      })
    )
    expect(trap.get('inset-inline-start')).toBe('-9999px')
    expect(trap.has('left')).toBe(false)
    expect(trap.get('overflow')).toBe('hidden')
  })

  it('documents every primitive in the style guide', () => {
    const guide = readFileSync(resolve(appRoot, '../docs/app/ESTILOS.md'), 'utf8')
    for (const name of CATALOG) expect(guide).toContain(`\`.${name}\``)
  })
})

describe('tokens.css', () => {
  // A token is unlayered and declared on every theme element, so a page or a global sheet that
  // reuses its NAME for a local custom property loses silently: `--cu-panel-line` of
  // collapsibles.css took the panel token's colour on every accordion of the site (2026-12-05).
  it('owns its names: no other stylesheet declares a token', async () => {
    const tokens = new Set<string>()
    postcss.parse(read('assets/css/tokens.css')).walkDecls(decl => {
      if (decl.prop.startsWith('--')) tokens.add(decl.prop)
    })
    expect(tokens.size).toBeGreaterThan(10)

    const { glob } = await import('glob')
    const files = await glob('{assets,components,pages,layouts}/**/*.{css,scss,vue}', {
      cwd: appRoot,
      ignore: ['assets/css/tokens.css'],
    })
    const clashes: string[] = []
    for (const file of files) {
      const source = read(file)
      for (const token of tokens) {
        if (new RegExp(`${token}\\s*:`).test(source)) clashes.push(`${file}: ${token}`)
      }
    }
    expect(clashes).toEqual([])
  })
})

describe('the cu- prefix', () => {
  // A class with the prefix is a promise that a global sheet styles it. Sixteen pages wrote
  // `class="cu-link"` with no rule anywhere (default links), and the day `.cu-link` became a
  // primitive it restyled all of them; two pages kept a local `.cu-section-title` that the
  // primitive of that name then grew (2026-12-05). An unstyled `cu-*` class is a primitive in
  // waiting, and a local rule with a primitive's name is a collision.
  it('names only classes a stylesheet defines, and no component reuses a primitive name', async () => {
    const { glob } = await import('glob')
    const sheets = await glob('assets/**/*.{css,scss}', { cwd: appRoot })
    const sfcs = await glob('{components,pages,layouts}/**/*.vue', { cwd: appRoot })
    const blocks = (source: string) => source.match(/<style[^>]*>[\s\S]*?<\/style>/g) ?? []
    const scoped = (block: string) => /^<style\s[^>]*\bscoped\b/.test(block)
    const classesIn = (css: string) => [...css.matchAll(/\.(cu-[a-z0-9-]+)/g)].map(m => m[1])

    // Global: the sheets under assets/ and any SFC `<style>` without `scoped` (layouts/default).
    const defined = new Set<string>()
    for (const file of sheets) classesIn(read(file)).forEach(c => defined.add(c))
    const local = new Map<string, string[]>()
    for (const file of sfcs) {
      const all = blocks(read(file))
      all.filter(b => !scoped(b)).forEach(b => classesIn(b).forEach(c => defined.add(c)))
      local.set(file, classesIn(all.filter(scoped).join('\n')))
    }

    const undefinedUses: string[] = []
    const collisions: string[] = []
    for (const file of sfcs) {
      const own = new Set(local.get(file))
      const template = read(file).replace(/<style[\s\S]*?<\/style>/g, '')
      for (const m of template.matchAll(/\sclass="([^"]*)"/g)) {
        for (const c of m[1].split(/\s+/)) {
          if (/^cu-[a-z0-9-]+$/.test(c) && !defined.has(c) && !own.has(c))
            undefinedUses.push(`${file}: ${c}`)
        }
      }
      for (const c of own) if (CATALOG.includes(c)) collisions.push(`${file}: .${c}`)
    }
    expect([...new Set(undefinedUses)]).toEqual([])
    expect([...new Set(collisions)]).toEqual([])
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
