import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// The home is one column with one H2 size (DESIGN.md, "The Home Is One Column Rule"). Measured in
// production on 2026-12-22: H2 at 18, 24, 28, 32, 34 and 35 px (34 px on a phone, over the H1's 32)
// and content starting at x = 214, 268, 442 and 500 on a 1920 px screen. Each section had written
// its own head and its own column; these keep both in one place.

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const read = (path: string) => readFileSync(resolve(appRoot, path), 'utf8')
const template = (source: string) =>
  source.slice(0, source.indexOf('<script')).replace(/<!--[\s\S]*?-->/g, '')

const home = read('pages/index.vue')
const SECTIONS = [
  'pages/index.vue',
  'components/AIInsights.vue',
  'components/DonationCard.vue',
  'components/EcosystemStrip.vue',
  'components/Faq/FaqBlock.vue',
  'components/HomeCreatorMention.vue',
  'components/HomeSectionHeading.vue',
  'components/OwnSitePromo.vue',
  'components/SavingsHighlight.vue',
  'components/TrustpilotReviews.vue',
  'components/WhereToChange.vue',
]

describe('home sections', () => {
  it.each(SECTIONS)('%s writes its H2 with a title of the site', path => {
    const titles = [...template(read(path)).matchAll(/<h2\b[^>]*>/g)].map(m => m[0])
    const own = titles.filter(tag => !/\bcu-(?:section|block)-title\b/.test(tag))
    expect(own).toEqual([])
  })

  it.each(SECTIONS)('%s does not shrink to a centred column of its own', path => {
    const narrow = [...template(read(path)).matchAll(/<v-?col\b[^>]*>/gi)]
      .map(m => m[0])
      .filter(tag => /\blg="(?:8|9)"/.test(tag) && /\bmd="10"/.test(tag))
    expect(narrow).toEqual([])
  })

  it('caps every section and slot at the column the rest of the site uses', () => {
    const layoutCap = /\.layout-tail \{[^}]*max-width: (\d+px)/.exec(read('layouts/default.vue'))
    expect(layoutCap).not.toBeNull()
    expect(home).toMatch(
      new RegExp(
        String.raw`\.home-container > section > :deep\(\.v-container\),\s*\.home-container > \.home-slot \{\s*max-width: ${layoutCap![1]};`
      )
    )
  })
})
