import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// DESIGN.md, «Tabs»: on a phone a tab bar wraps into rows instead of scrolling behind arrows
// (owner, 2026-12-06: the five stages of /alquilar-en-uruguay showed one tab at a time).

const appRoot = resolve(__dirname, '../..')
const sheet = readFileSync(resolve(appRoot, 'assets/css/tabs.css'), 'utf8')
const nuxtConfig = readFileSync(resolve(appRoot, 'nuxt.config.ts'), 'utf8')
const rules = sheet.replace(/\/\*[\s\S]*?\*\//g, '')

describe('tabs on a phone', () => {
  it('is a global sheet', () => {
    expect(nuxtConfig).toContain("'~/assets/css/tabs.css'")
  })

  it('only acts below 600px', () => {
    const body = rules.trim()
    expect(body.startsWith('@media (max-width: 599.98px) {')).toBe(true)
    expect(body.match(/@media/g)).toHaveLength(1)
  })

  it('wraps horizontal tab bars and single-line chip groups, and hides their arrows', () => {
    expect(rules).toMatch(/\.v-tabs--horizontal:not\(\.cu-tabs-scroll\)/)
    expect(rules).toMatch(/\.v-chip-group:not\(\.v-chip-group--column, \.cu-tabs-scroll\)/)
    expect(rules).toMatch(/flex-wrap:\s*wrap/)
    expect(rules).toMatch(/\.v-slide-group__prev, \.v-slide-group__next\)\s*\{\s*display:\s*none/)
  })

  it('never outranks a page rule', () => {
    const selectors = [...rules.matchAll(/([^{}]+)\{[^{}]*\}/g)]
      .map(m => m[1]!.trim())
      .filter(s => !s.startsWith('@'))
    expect(selectors.length).toBeGreaterThan(3)
    for (const s of selectors) expect(s.startsWith(':where(')).toBe(true)
  })
})
