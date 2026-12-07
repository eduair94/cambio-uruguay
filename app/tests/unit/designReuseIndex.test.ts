import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// DESIGN.md, «Find it before you write it»: the table that says which shared piece a recurring
// element uses. An index that names a component nobody can find sends the next page back to writing
// its own copy, so every name in it has to exist: the component, the primitive, the composable and
// the test that keeps it.

const appRoot = resolve(__dirname, '../..')
const design = readFileSync(resolve(appRoot, '../DESIGN.md'), 'utf8')
const start = design.indexOf('### Find it before you write it')
const table = design.slice(start, design.indexOf('\n### ', start + 10))
const cells = table
  .split('\n')
  .filter(line => line.startsWith('| ') && !line.startsWith('| The page'))

const globalCss = [
  'primitives.css',
  'listing-cards.css',
  'tabs.css',
  'records.css',
  'tokens.css',
  'critical.css',
]
  .map(f => readFileSync(resolve(appRoot, 'assets/css', f), 'utf8'))
  .join('\n')
const legacy = readFileSync(resolve(appRoot, 'assets/css/legacy-vuetify.css'), 'utf8')

describe('the reuse index in DESIGN.md', () => {
  it('has rows', () => {
    expect(start).toBeGreaterThan(0)
    expect(cells.length).toBeGreaterThan(20)
  })

  it('names components that exist', () => {
    const missing: string[] = []
    for (const line of cells) {
      for (const m of line.matchAll(/<([A-Z][A-Za-z]+)>/g)) {
        const name = m[1]!
        if (!existsSync(resolve(appRoot, 'components', `${name}.vue`))) missing.push(name)
      }
      for (const m of line.matchAll(/`(directory|property|equipar)\/([A-Za-z]+)`/g)) {
        if (!existsSync(resolve(appRoot, 'components', m[1]!, `${m[2]}.vue`))) missing.push(m[0])
      }
      for (const m of line.matchAll(/`(use[A-Z][A-Za-z]+)(?:\(.*?\))?`/g)) {
        if (!existsSync(resolve(appRoot, 'composables', `${m[1]}.ts`))) missing.push(m[1]!)
      }
    }
    expect(missing).toEqual([])
  })

  it('names classes and tokens a global stylesheet defines', () => {
    const missing: string[] = []
    for (const line of cells) {
      for (const m of line.matchAll(/`\.?(cu-[a-z-]+)`/g)) {
        const name = m[1]!
        if (!new RegExp(`\\.${name}\\b`).test(globalCss + legacy)) missing.push(name)
      }
      for (const m of line.matchAll(/`(--cu-[a-z-]+)`/g)) {
        if (!new RegExp(`${m[1]}\\s*:`).test(globalCss)) missing.push(m[1]!)
      }
    }
    expect(missing).toEqual([])
  })

  it('names tests that exist', () => {
    const missing = cells
      .flatMap(line => [...line.matchAll(/`([A-Za-z]+\.test\.ts)`/g)].map(m => m[1]!))
      .filter(name => !existsSync(resolve(appRoot, 'tests/unit', name)))
    expect(missing).toEqual([])
  })
})
