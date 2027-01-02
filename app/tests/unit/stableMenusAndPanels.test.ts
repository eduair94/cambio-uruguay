import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import postcss from 'postcss'
import { describe, expect, it } from 'vitest'

// Two things that changed width under the reader's pointer (2026-12-20, /autos-usados-uruguay).
//
// 1. A select's menu took the width of the longest option RENDERED at that moment. VSelect,
//    VAutocomplete and VCombobox draw their options through VVirtualScroll, which mounts a few and
//    swaps them while the list settles and scrolls: measured frame by frame, the «Ordenar» menu
//    opened at 252 px, jumped to 402 px 430 ms later (and Vuetify then shifted it left when it no
//    longer fit). The menu is now the width of its field, with a floor, and a long option wraps.
// 2. A directory's filter column scrolls on its own; when a group opened and the column overflowed,
//    a 15 px classic scrollbar appeared and every field narrowed (226 → 211 px). The gutter is
//    reserved (`.cu-scroll-stable`), so opening a group moves nothing sideways.

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const read = (path: string) => readFileSync(resolve(appRoot, path), 'utf8')

function declarations(css: string, selectorPart: string): Record<string, string> {
  const out: Record<string, string> = {}
  postcss.parse(css).walkRules(rule => {
    if (!rule.selector.includes(selectorPart)) return
    rule.walkDecls(decl => {
      out[decl.prop] = decl.value
    })
  })
  return out
}

describe('select menus keep one width', () => {
  const css = read('assets/css/menus.css')

  it('is a global sheet', () => {
    expect(read('nuxt.config.ts')).toContain("'~/assets/css/menus.css'")
  })

  it('covers the three virtualised menus', () => {
    for (const menu of ['v-select__content', 'v-autocomplete__content', 'v-combobox__content'])
      expect(css).toContain(menu)
  })

  it('takes its width from the field, not from the options mounted at the moment', () => {
    // The child of the overlay content (the sheet that holds the list) contributes a fixed
    // floor to the menu's shrink-to-fit width and stretches to the field's width (Vuetify's inline
    // min-width) when the field is wider.
    const box = declarations(css, '__content) > *')
    expect(box.width).toMatch(/rem$/)
    expect(box['min-width']).toBe('100%')
  })

  it('lets a long option wrap instead of widening the menu or hiding its end', () => {
    const title = declarations(css, '.v-list-item-title')
    expect(title['white-space']).toBe('normal')
    expect(title['overflow-wrap']).toBe('break-word')
    // Vuetify hyphenates titles: «pa-garía» in a two-line option reads as a typo.
    expect(title.hyphens).toBe('manual')
  })
})

describe('filter columns keep their width when a group opens', () => {
  it('reserves the scrollbar gutter in the primitive', () => {
    const rule = declarations(read('assets/css/primitives.css'), '.cu-scroll-stable')
    expect(rule['scrollbar-gutter']).toBe('stable')
    expect(rule['scrollbar-width']).toBe('thin')
  })

  it.each([
    ['components/directory/FilterPanel.vue', 'car-panel__scroll'],
    ['components/rentals/SearchFilters.vue', 'rental-search__scroll'],
    ['components/chairs/ChairMarketDirectory.vue', 'facet-rail__inner'],
  ])('%s scrolls with a stable gutter', (file, scroller) => {
    const template = read(file).replace(/<style[\s\S]*?<\/style>/g, '')
    const tag = template.match(new RegExp(`class="[^"]*\\b${scroller}\\b[^"]*"`))
    expect(tag?.[0]).toContain('cu-scroll-stable')
  })
})
