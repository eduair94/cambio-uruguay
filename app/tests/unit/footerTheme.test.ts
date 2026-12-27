import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import postcss from 'postcss'
import { compileStyle, parse } from 'vue/compiler-sfc'
import { describe, expect, it } from 'vitest'

// The footer was painted navy by hand in both themes, so a reader on the light theme got a white
// page with a black foot and read it as a page that had half loaded (the owner, 2026-12-27).
const source = readFileSync(resolve(__dirname, '../../components/Footer.vue'), 'utf8')
const { descriptor } = parse(source, { filename: 'Footer.vue' })
const { code } = compileStyle({
  source: descriptor.styles[0]!.content,
  filename: 'Footer.vue',
  id: 'data-v-footer',
  scoped: true,
  preprocessLang: 'scss',
})

describe('the footer follows the theme', () => {
  it('writes a fixed colour only in the rule of one theme', () => {
    const fixed: string[] = []
    postcss.parse(code).walkDecls(decl => {
      const selector = (decl.parent as postcss.Rule).selector ?? ''
      if (/\.v-theme--dark/.test(selector)) return
      if (/#[\da-f]{3,8}\b|\brgba?\(\s*\d/i.test(decl.value))
        fixed.push(`${selector} { ${decl.prop}: ${decl.value} }`)
    })
    expect(fixed).toEqual([])
  })

  it('takes its ground and its ink from the theme', () => {
    const root = postcss.parse(code)
    const values: Record<string, string> = {}
    root.walkRules(/^\.cu-footer\.v-footer(?:\[[^\]]+\])?$/, rule => {
      rule.walkDecls(decl => {
        values[decl.prop] = decl.value
      })
    })
    expect(values['background-color']).toContain('var(--v-theme-surface)')
    expect(values.color).toContain('var(--v-theme-on-surface)')
  })

  it('pins none of its parts to the dark theme', () => {
    const template = descriptor.template!.content
    expect(template).not.toContain('theme="dark"')
    expect(template).not.toContain('color="white"')
  })
})
