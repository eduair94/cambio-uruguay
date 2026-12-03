import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// The home on a phone, measured 2026-11-28 at 412 px: the two "mejores lugares" rankings were a
// 2×2 of 133 px cards inside a card inside the converter card, 40 px apart (Vuetify 4's 24 px row
// gap plus the Vuetify 3 gutter the columns still carried as `pa-2 pa-sm-3`), 730 px for four
// casas; and every section stood 112 px from the next. These pin the fixes.

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const home = readFileSync(resolve(appRoot, 'pages/index.vue'), 'utf8')
const ranking = readFileSync(resolve(appRoot, 'components/home/RateRanking.vue'), 'utf8')

describe('home spacing on a phone', () => {
  // 2026-12-03: the rankings are lists on every screen (components/home/RateRanking.vue). The four
  // casas had been a 2×2 of cards on a desktop and rows of 100+ px on a phone.
  it('each ranking is a list of rows with a hairline, never a grid of cards', () => {
    expect(ranking).toMatch(/<ol class="rate-ranking__list">/)
    expect(ranking).not.toMatch(/<V(Card|Row|Col)\b/)
    expect(ranking).toMatch(/\.rate-ranking__row \{\s*border-top: 1px solid/)
    expect(ranking).toMatch(/\.rate-item \{[^}]*grid-template-columns: 24px minmax\(0, 1fr\) auto/)
    const height = Number(/\.rate-item \{[^}]*min-height: (\d+)px/.exec(ranking)![1])
    expect(height).toBeGreaterThanOrEqual(44)
    expect(height).toBeLessThanOrEqual(64)
  })

  it('the provenance line and the subtitle are painted after the ranking on a phone', () => {
    expect(home).toMatch(
      /@media \(max-width: 599\.98px\) \{\s*\.hero-subtitle,\s*\.hero-more \{\s*order: 1;/
    )
    // The HTML keeps the subtitle right after the H1.
    expect(home).toMatch(/<\/h1>\s*(?:<!--[\s\S]*?-->\s*)?<p class="hero-subtitle/)
  })

  // 2026-11-30: one rhythm for every top-level block. 32 px a side with an 8vw ramp to 104 put
  // 208 px between two bands on a desktop, and the sections that brought Vuetify's own `py-*` or
  // sat in a `py-4` slot measured 46–112 px apart on a phone and 55–196 px on a desktop.
  it('keeps one section rhythm: 48 px between sections on a phone, 80 on a desktop', () => {
    expect(home).toMatch(/--section-pad: clamp\(24px, 3\.5vw, 40px\)/)
    expect(home).toMatch(
      /\.home-container > section:not\(\.hero-section\) \{\s*padding-block: var\(--section-pad\) !important;/
    )
    expect(home).toMatch(
      /\.home-container > \.home-slot \{\s*padding-block: var\(--section-pad\) !important;/
    )
    // The container inside a section adds no vertical padding of its own.
    expect(home).toMatch(
      /\.home-container > section:not\(\.hero-section\) > :deep\(\.v-container[:)]/
    )
    expect(home).toMatch(/\.home-container > \.home-slot:empty \{\s*display: none;/)
    expect(home).not.toMatch(/class="section-head mb-8"/)
    // No section of the page sets its own vertical padding: the rule above is the only one.
    const own = [...home.matchAll(/<section[^>]*>/g)].filter(m =>
      /\bpy-(?:sm-|md-)?\d+\b/.test(m[0])
    )
    expect(own.map(m => m[0])).toEqual([])
    // The slots between sections pad like a section, not with a container utility.
    expect(home).not.toMatch(/<VContainer class="py-[04]">/)
  })
})
