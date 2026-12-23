import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

// The air between the blocks of a page is two values, `--cu-section-gap` and `--cu-block-gap`
// (tokens.css; DESIGN.md, "The One Gap Rule"), and one element sets each of them. Measured in
// production on 2026-12-22 over 46 pages at 390 px: 136 blank bands of 48 px or more, 8,700 px of
// nothing. Almost all of it was two or three owners adding up: the page's bottom padding
// (16 to 104), its last block's margin and the tail's own 40; or the share row's padding, its
// margin and the ad's. The rest was `mb-10`/`mb-12` on ~700 sections, a desktop gap on a phone.

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const read = (path: string) => readFileSync(resolve(appRoot, path), 'utf8')
const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')
const template = (source: string) =>
  source
    .slice(source.indexOf('<template'), source.lastIndexOf('</template>'))
    .replace(/<!--[\s\S]*?-->/g, '')

/** Body of the first rule whose whole selector is `selector`, comments removed. */
function rule(source: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const css = withoutComments(source)
  return css.match(new RegExp(`(?:^|[};>])\\s*${escaped}\\s*\\{([^}]*)\\}`))?.[1] ?? ''
}

describe('vertical rhythm', () => {
  it('no template spaces a block with more than 32 px of margin on a phone', () => {
    const files = glob.sync('{pages,components,layouts}/**/*.vue', { cwd: appRoot, absolute: true })
    const offenders = files.flatMap(file => {
      const markup = template(readFileSync(file, 'utf8'))
      // `mt-9`…`mt-16` with no breakpoint: 36 to 64 px at every width. `mb-md-10` is fine.
      return [...markup.matchAll(/(?<![\w-])m[tby]-(?:9|1[0-6])(?![\w-])/g)].map(
        match => `${relative(appRoot, file).replaceAll('\\', '/')}: ${match[0]}`
      )
    })
    expect(offenders, 'use cu-gap-above / cu-gap-below (assets/css/primitives.css)').toEqual([])
  })

  // `mb-1` and `mb-2` are the gap between a title and its subtitle. In front of a frame they leave the
  // title sitting on a border: 16 sections measured at 6 or 7 px in production (2026-12-23).
  it('no section title sits on the border of the frame below it', () => {
    const component =
      'VCard|VTable|VAlert|VRow|VExpansionPanels|VDataTable|DataTableTools|StepList|FaqPanels|RowList|Cars\\w+Table'
    const wrapper = 'div class="(?:table-wrap|table-scroll|d-flex flex-wrap)'
    const glued = new RegExp(
      `<h2 [^>]*\\bmb-[12][ "][^>]*>[^<]*</h2>\\s*<(?:${component}|${wrapper})\\b`,
      'g'
    )
    const files = glob.sync('{pages,components,layouts}/**/*.vue', { cwd: appRoot, absolute: true })
    const offenders = files.flatMap(file =>
      [...template(readFileSync(file, 'utf8')).matchAll(glued)].map(
        match =>
          `${relative(appRoot, file).replaceAll('\\', '/')}: ${match[0].replace(/\s+/g, ' ')}`
      )
    )
    expect(offenders, 'use mb-4, or no class at all').toEqual([])
  })

  it('grows both gaps on a desktop and never past the largest spacing step', () => {
    const tokens = withoutComments(read('assets/css/tokens.css'))
    const values = (name: string) =>
      [...tokens.matchAll(new RegExp(`${name}: (\\d+)px`, 'g'))].map(m => Number(m[1]))
    expect(values('--cu-section-gap')).toEqual([32, 40])
    expect(values('--cu-block-gap')).toEqual([24, 32])
  })

  // Vuetify 4 gives a `<VRow>` 24 px of gutter at every width: 89 rows of cards in 110 pages stood on a
  // phone as far apart as two blocks of the page, over the 16 px a card has inside (2026-12-23).
  it('stacks the cards of a row closer than the blocks of the page', () => {
    const tokens = withoutComments(read('assets/css/tokens.css'))
    const cardGap = [...tokens.matchAll(/--cu-card-gap: (\d+)px/g)].map(m => Number(m[1]))
    expect(cardGap).toEqual([12, 16, 24])

    const sheet = withoutComments(read('assets/css/legacy-vuetify.css'))
    const body = sheet.match(
      /:where\(\s*\.v-row--density-default:has\(> \.v-col > \.v-card, > \.v-col > a > \.v-card\)[^{]*\{([^}]*)\}/
    )?.[1]
    expect(body).toContain('--v-col-gap-x: var(--cu-card-gap);')
    expect(body).toContain('--v-col-gap-y: var(--cu-card-gap);')
  })

  it('lets the layout own the bottom of the page', () => {
    const layout = withoutComments(read('layouts/default.vue'))
    expect(layout).toMatch(
      /\.v-application \.container_custom > \.v-container,[^{]*\{\s*padding-bottom: 0;\s*\}/
    )
    expect(layout).toMatch(
      /\.v-application \.container_custom > \.v-container > :last-child,[^{]*\{\s*margin-bottom: 0;\s*\}/
    )
    expect(layout).toMatch(/\.layout-tail \{[^}]*\bgap: var\(--cu-block-gap\);/)
  })

  // The column of the page's foot is a grid with one gap, so a block with a margin of its own adds up.
  it.each([
    ['assets/css/primitives.css', '.cu-tail-block'],
    ['components/feedback/PageHelpful.vue', '.page-helpful'],
    ['components/ReaderFollowUp.vue', '.reader-followup'],
    ['components/ReaderFollowUp.vue', '.reader-followup-share'],
    ['components/NewsletterCapture.vue', '.nl-capture'],
    ['components/TopicFollowUp.vue', '.topic-followup'],
  ])('%s: %s has no vertical margin of its own', (path, selector) => {
    const body = rule(read(path), selector)
    expect(body).not.toBe('')
    expect(body).not.toMatch(/margin(?:-top|-bottom|-block[\w-]*)?\s*:/)
  })
})
