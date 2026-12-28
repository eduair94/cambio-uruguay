import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import postcss from 'postcss'
import { compileStyle, parse } from 'vue/compiler-sfc'
import { describe, expect, it } from 'vitest'

// «¿Algo para mejorar?» used to be three bare rows stuck to their question: nothing said they could
// be pressed (the owner, 2026-12-27). They are outlined buttons, and still links.
const source = readFileSync(resolve(__dirname, '../../components/Footer.vue'), 'utf8')
const { descriptor } = parse(source, { filename: 'Footer.vue' })
const template = descriptor.template!.content
const block = template.slice(
  template.indexOf('class="cu-footer__feedback"'),
  template.indexOf('class="cu-footer__social"')
)
const { code } = compileStyle({
  source: descriptor.styles[0]!.content,
  filename: 'Footer.vue',
  id: 'data-v-footer',
  scoped: true,
  preprocessLang: 'scss',
})
const px = (selector: string, prop: string) => {
  let value = Number.NaN
  postcss.parse(code).each(node => {
    if (node.type !== 'rule' || !node.selector.startsWith(`${selector}[`)) return
    node.walkDecls(prop, decl => {
      value = Number.parseFloat(decl.value)
    })
  })
  return value
}

describe('the suggestion box of the footer', () => {
  it('draws its three actions as outlined Vuetify buttons that are real links', () => {
    expect(block).toMatch(/<VBtn\s[^>]*v-for="action in feedbackActions"/)
    expect(block).toMatch(/<VBtn\s[^>]*:href="localePath\(action\.path\) \+ action\.suffix"/)
    expect(block).toMatch(/<VBtn\s[^>]*variant="outlined"/)
    for (const cta of ['footer_suggest', 'footer_bug', 'footer_changelog'])
      expect(source).toContain(`cta: '${cta}'`)
  })

  it('keeps them tall enough for a finger and apart from the question and each other', () => {
    expect(px('.cu-footer__feedback-btn', 'min-height')).toBeGreaterThanOrEqual(44)
    expect(px('.cu-footer__feedback', 'gap')).toBeGreaterThanOrEqual(12)
    expect(px('.cu-footer__feedback-links', 'gap')).toBeGreaterThanOrEqual(8)
  })
})
