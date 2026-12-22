// The browser's stylesheet decides no spacing on this site (assets/css/reset.css).
//
// Until 2026-12 Vuetify 4 left the browser's `margin-block: 1em` on every <p>, heading and list,
// and the site patched one position at a time: the first child of a box, the sibling of a card
// loader, display paragraphs, a chip over its heading. Each patch moved the same bug to the next
// position (a title 16px under its icon, an `h3.mb-1` whose 4px lost to the paragraph's 16, a
// chip 48px above its h1). The fix is a reset in Vuetify's lowest layer: modern-normalize plus
// our own base, where a text block leaves room below itself and never above.
//
// What this test pins down, because each one breaks silently:
// - the reset is in `vuetify-core` (lower than components, utilities and unlayered page CSS), so
//   any `mt-*`, `mb-*` or page rule still wins;
// - every rule scores zero (`:where()`), so inside the layer nothing outranks Vuetify's own base;
// - no text block gets a top margin by default, except right after a framed block (a table, a
//   card, an alert), which is not text and leaves nothing below itself;
// - it loads right after Vuetify, which declares the layer order.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const APP = join(__dirname, '..', '..')
const CSS = readFileSync(join(APP, 'assets', 'css', 'reset.css'), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  ''
)

function rules(css: string): Array<{ selector: string; body: string }> {
  const inner = css.slice(css.indexOf('{') + 1, css.lastIndexOf('}'))
  return [...inner.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({
    selector: m[1].trim(),
    body: m[2].trim(),
  }))
}

/** The one rule that spaces from above: `<framed block> + <text>`. */
const afterFrame = (list: ReturnType<typeof rules>) =>
  list.find(r => /^:where\([^)]*\.v-table\b[^)]*\)\s*\+\s*:where\([^)]*\)$/.test(r.selector))

describe('CSS reset', () => {
  it('loads modern-normalize into the lowest Vuetify layer', () => {
    expect(CSS).toMatch(
      /@import ['"]modern-normalize\/modern-normalize\.css['"] layer\(vuetify-core\.reset\);/
    )
    const pkg = JSON.parse(readFileSync(join(APP, 'package.json'), 'utf8'))
    expect(pkg.dependencies['modern-normalize']).toBeTruthy()
  })

  it('keeps the base in vuetify-core.base, at zero specificity', () => {
    expect(CSS).toMatch(/@layer vuetify-core\.base \{/)
    const list = rules(CSS.slice(CSS.indexOf('@layer vuetify-core.base')))
    expect(list.length).toBeGreaterThanOrEqual(4)
    for (const { selector } of list) expect(selector, selector).toMatch(/^:where\(/)
    expect(CSS).not.toMatch(/!important/)
  })

  it('zeroes every text block and never gives one a top margin', () => {
    const list = rules(CSS.slice(CSS.indexOf('@layer vuetify-core.base')))
    const zero = list.find(r => /margin:\s*0/.test(r.body))
    expect(zero, 'the rule that zeroes text margins').toBeTruthy()
    for (const tag of [
      'p',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'ul',
      'ol',
      'dl',
      'dd',
      'blockquote',
      'figure',
      'pre',
    ])
      expect(zero!.selector, `<${tag}> keeps a browser margin`).toMatch(new RegExp(`\\b${tag}\\b`))
    for (const { selector, body } of list.filter(r => r.selector !== afterFrame(list)?.selector))
      expect(body, `${selector} pushes from above`).not.toMatch(
        /margin-(?:top|block-start)|margin-block:/
      )
  })

  it('leaves room below text and headings, and none after the last child', () => {
    const list = rules(CSS.slice(CSS.indexOf('@layer vuetify-core.base')))
    const body = (sel: RegExp) => list.find(r => sel.test(r.selector))?.body ?? ''
    expect(body(/^:where\(p, ul/)).toMatch(/margin-block-end:\s*1em/)
    expect(body(/^:where\(h1, h2, h3, h4, h5, h6\)$/)).toMatch(/margin-block-end:\s*0\.5em/)
    const last = list.findIndex(r => r.selector.includes(':last-child'))
    expect(list[last].selector, 'the last text of a VCard').toContain('.v-card__underlay')
    expect(list[last].body).toMatch(/margin-block-end:\s*0/)
    // Same layer: the last-child rule must follow every other rule that sets the bottom margin.
    expect(list.findLastIndex(r => /margin(?:-block-end)?:/.test(r.body))).toBe(last)
  })

  // Owner, 2026-12-22: the sentence under a table of the solar calculator sat 2px from its border.
  it('leaves 1rem between a framed block and the text after it', () => {
    const rule = afterFrame(rules(CSS.slice(CSS.indexOf('@layer vuetify-core.base'))))
    expect(rule, 'the rule for text after a framed block').toBeTruthy()
    expect(rule!.body).toMatch(/^margin-block-start:\s*1rem;?$/)
    const [frames, texts] = rule!.selector.split('+')
    for (const frame of [
      '.v-table',
      '.cu-data-tools',
      '.v-card',
      '.v-alert',
      '.v-expansion-panels',
      '.v-row',
    ])
      expect(frames, frame).toContain(frame)
    for (const tag of ['h2', 'h3', 'p', 'ul', 'ol', 'dl'])
      expect(texts, `<${tag}> can touch the frame above it`).toMatch(new RegExp(`\\b${tag}\\b`))
  })

  it('is loaded right after Vuetify, which declares the layer order', () => {
    const config = readFileSync(join(APP, 'nuxt.config.ts'), 'utf8')
    const vuetify = config.indexOf("'~/assets/variables.scss'")
    const reset = config.indexOf("'~/assets/css/reset.css'")
    const tokens = config.indexOf("'~/assets/css/tokens.css'")
    expect(vuetify).toBeGreaterThan(-1)
    expect(reset).toBeGreaterThan(vuetify)
    expect(tokens).toBeGreaterThan(reset)
  })

  it('Vuetify still declares vuetify-core as its lowest layer', () => {
    const main = readFileSync(
      join(APP, 'node_modules', 'vuetify', 'lib', 'styles', 'main.css'),
      'utf8'
    )
    const core = main.indexOf('@layer vuetify-core')
    expect(core, 'Vuetify no longer declares @layer vuetify-core').toBeGreaterThanOrEqual(0)
    expect(main.indexOf('@layer vuetify-components')).toBeGreaterThan(core)
    expect(main.indexOf('@layer vuetify-utilities')).toBeGreaterThan(core)
  })
})
