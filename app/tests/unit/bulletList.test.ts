import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * A bulleted list of text is <BulletList> (2026-12-26). Until that day each page wrote its own
 * indent, gap and line height: ~50 class names for the same list, and the ones stored as data
 * (guides, notes) had no air between lines on a phone. DESIGN.md, «Bulleted lists».
 */
const APP = join(__dirname, '..', '..')
const read = (path: string) => readFileSync(join(APP, path), 'utf8')

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return vueFiles(full)
    return entry.name.endsWith('.vue') ? [full] : []
  })
}

describe('BulletList', () => {
  it('is a real <ul> on VSheet, without the tab stop VList adds', () => {
    const source = read('components/BulletList.vue').replace(/<!--[\s\S]*?-->/g, '')
    expect(source).toMatch(/<VSheet tag="ul"[^>]*class="cu-bullets"/)
    expect(source).not.toMatch(/<VList\b/)
  })

  it('draws the lists stored as data', () => {
    expect(read('components/ContentBlock.vue')).toMatch(
      /<BulletList v-else-if="block\.type === 'list'" :items="block\.items"/
    )
  })

  it('no page indents a <ul> by hand', () => {
    const byHand = ['components', 'pages', 'layouts']
      .flatMap(dir => vueFiles(join(APP, dir)))
      .filter(file =>
        /<ul\b[^>]*class="[^"]*(?<![\w-])p[ls]-[1-9]/.test(readFileSync(file, 'utf8'))
      )
      .map(file => relative(APP, file).replace(/\\/g, '/'))
    expect(byHand).toEqual([])
  })
})
