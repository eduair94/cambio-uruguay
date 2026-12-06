import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// DESIGN.md, «Find it before you write it»: the price-catalog pages share one shell
// (`components/equipar/catalogPage.css`, plus `components/movilidad/hubPage.css` for the two
// vehicle hubs), loaded as `<style scoped src>` so it stays scoped exactly like the page's own
// style. Until 6/12/2026 the same rules were written three times. This keeps them in one place:
// every catalog page loads the shell, and none declares one of its properties again (adding
// another property to a shell selector, like bicis' `scroll-margin-top`, is fine).

const appRoot = resolve(__dirname, '../..')
const read = (path: string) => readFileSync(resolve(appRoot, path), 'utf8')

const SHELL = 'components/equipar/catalogPage.css'
const HUB = 'components/movilidad/hubPage.css'
const PAGES: Record<string, string[]> = {
  'pages/equipar-casa-uruguay/[categoria].vue': [SHELL],
  'pages/monopatines-electricos-uruguay/index.vue': [SHELL, HUB],
  'pages/bicicletas-electricas-uruguay/index.vue': [SHELL, HUB],
}

/** `selector → property` pairs of a stylesheet (inside @media too), comments dropped. */
function declarations(css: string): string[] {
  return [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}@]+)\{([^{}]*)\}/g)].flatMap(m => {
    const props = m[2]!
      .split(';')
      .map(d => d.split(':')[0]!.trim())
      .filter(Boolean)
    return m[1]!
      .split(',')
      .map(s => s.trim().replace(/\s+/g, ' '))
      .flatMap(sel => props.map(prop => `${sel} → ${prop}`))
  })
}

describe('price-catalog page shell', () => {
  for (const [page, sheets] of Object.entries(PAGES)) {
    const sfc = read(page)
    const own = [...sfc.matchAll(/<style scoped>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n')

    it(`${page} loads the shared shell as scoped styles, before its own`, () => {
      const srcs = [...sfc.matchAll(/<style scoped src="([^"]+)"><\/style>/g)].map(m =>
        resolve(appRoot, page, '..', m[1]!)
      )
      expect(srcs).toEqual(sheets.map(s => resolve(appRoot, s)))
      const lastSrc = sfc.lastIndexOf('<style scoped src=')
      const ownStart = sfc.indexOf('<style scoped>')
      if (ownStart !== -1) expect(ownStart).toBeGreaterThan(lastSrc)
    })

    it(`${page} uses the shell's root classes`, () => {
      for (const cls of ['catalog-page', 'catalog-header', 'catalog-section']) {
        expect(sfc).toMatch(new RegExp(`class="[^"]*\\b${cls}\\b`))
      }
    })

    it(`${page} does not declare a shell property again`, () => {
      const shared = new Set(sheets.flatMap(s => declarations(read(s))))
      const repeated = declarations(own).filter(d => shared.has(d))
      expect(repeated).toEqual([])
    })
  }
})
