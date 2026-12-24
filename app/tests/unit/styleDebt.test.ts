import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { glob } from 'glob'
import postcss, { type Rule } from 'postcss'
import { compileStyle, parse } from 'vue/compiler-sfc'
import { describe, expect, it } from 'vitest'
import { STYLE_DEBT } from './styleDebt.baseline'

// Ratchet for docs/app/ESTILOS.md: copies of a primitive or of Vuetify's `d-sr-only`, and
// light-theme mirror rules for colours that have a token, file by file. The baseline has to
// match EXACTLY: a new copy turns CI red, and so does a migration that forgets to lower its
// entry (that keeps the number honest). To migrate a file: use the primitive, delete the
// copy, then `UPDATE_STYLE_DEBT=1 npx vitest run tests/unit/styleDebt.test.ts` rewrites
// styleDebt.baseline.ts; review that its diff only goes DOWN before committing.

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

type Kind = keyof typeof DETECTORS

const norm = (value: string) => value.replace(/\s+/g, ' ').trim()

function declsOf(rule: Rule): Map<string, string> {
  const map = new Map<string, string>()
  for (const node of rule.nodes) if (node.type === 'decl') map.set(node.prop, norm(node.value))
  return map
}

const isLight = (rule: Rule) => rule.selector.includes('.v-theme--light')

const DETECTORS = {
  /** Own `.sr-only` / `.x-sr-only`: Vuetify ships `d-sr-only`. */
  ownSrOnly: (rule: Rule, d: Map<string, string>) =>
    (/(?:^|[\s.-])sr-only\b/.test(rule.selector) && d.has('clip')) ||
    (d.has('clip') && d.get('width') === '1px' && d.get('height') === '1px'),
  /** The quiet panel written out instead of `.cu-panel`. */
  copiedPanel: (_rule: Rule, d: Map<string, string>) =>
    d.get('background') === 'rgba(255, 255, 255, 0.03)' &&
    d.get('border-radius') === '12px' &&
    (d.has('border') || d.has('border-color')),
  /** Its light-theme mirror: `--cu-panel-fill` already changes with the theme. */
  mirrorPanel: (rule: Rule, d: Map<string, string>) =>
    isLight(rule) && d.get('background') === 'rgba(0, 0, 0, 0.02)',
  /** The blue box written out instead of `.cu-callout`. */
  copiedCallout: (_rule: Rule, d: Map<string, string>) =>
    d.get('background') === 'rgba(33, 150, 243, 0.1)' && d.has('border'),
  /** The lead paragraph written out instead of `.cu-lead`. */
  copiedLead: (_rule: Rule, d: Map<string, string>) =>
    d.get('font-size') === '1.075rem' &&
    d.get('line-height') === '1.65' &&
    d.get('max-width') === '72ch',
  /** The softened ink mirrored by hand instead of `.cu-ink-soft`. */
  mirrorInkSoft: (rule: Rule, d: Map<string, string>) =>
    isLight(rule) && d.get('color') === 'rgba(0, 0, 0, 0.76)',
  /** The kicker written out instead of `.cu-eyebrow`. */
  copiedEyebrow: (_rule: Rule, d: Map<string, string>) =>
    d.get('color') === 'var(--cu-primary-ink)' &&
    d.get('font-weight') === '800' &&
    d.get('letter-spacing') === '0.08em' &&
    d.get('text-transform') === 'uppercase',
  /** Something parked off the page with a physical side instead of `.cu-honeypot`: in a
   *  right-to-left page that side scrolls, and a phone showed the page blank (2026-12-24). */
  copiedHoneypot: (_rule: Rule, d: Map<string, string>) =>
    ['left', 'right'].some(side => /^-\d{4,}px$/.test(d.get(side) ?? '')),
  /** A light rule that puts the neutral line back over the page's own accent: the accent never
   *  showed in light (≈20 guides until 2026-12-05). The accent colour already reads in both. */
  lightHidesAccent: (rule: Rule, d: Map<string, string>) =>
    isLight(rule) && d.size === 1 && d.get('border-color') === 'var(--cu-panel-stroke)',
  /** The quiet panel written with on-surface instead of `.cu-panel`. */
  copiedPanelOnSurface: (_rule: Rule, d: Map<string, string>) =>
    d.get('background') === 'rgba(var(--v-theme-on-surface), 0.03)' &&
    d.get('border-radius') === '12px' &&
    /rgba\(var\(--v-theme-on-surface\), 0\.08\)/.test(d.get('border') ?? ''),
  /** The «Fuentes» list written out instead of `.cu-list.cu-sources`. */
  copiedSources: (_rule: Rule, d: Map<string, string>) =>
    d.get('font-size') === '0.9rem' && d.get('line-height') === '1.8',
  /** The stacked sources written out instead of `.cu-sources-stack`. */
  copiedSourcesStack: (_rule: Rule, d: Map<string, string>) =>
    d.get('flex-direction') === 'column' &&
    d.get('gap') === '6px' &&
    d.get('font-size') === '0.85rem' &&
    d.get('list-style') === 'none',
  /** The table figure written out instead of `.cu-num`. */
  copiedNum: (_rule: Rule, d: Map<string, string>) =>
    d.get('font-variant-numeric') === 'tabular-nums' &&
    d.get('text-align') === 'right' &&
    d.get('white-space') === 'nowrap',
  /** The formula term written out instead of `.cu-term`. */
  copiedTerm: (_rule: Rule, d: Map<string, string>) =>
    d.get('background') === 'rgba(var(--v-theme-on-surface), 0.06)' &&
    d.get('border-radius') === '8px' &&
    d.get('padding') === '4px 10px',
  /** The stretched link written out instead of `.cu-stretched-link` (exactly its three lines). */
  copiedStretched: (_rule: Rule, d: Map<string, string>) =>
    d.size === 3 &&
    d.get('content') === "''" &&
    d.get('inset') === '0' &&
    d.get('position') === 'absolute',
  /** Quiet links written out instead of `.cu-links`. */
  copiedLinks: (_rule: Rule, d: Map<string, string>) =>
    d.get('color') === 'rgb(var(--v-theme-link))' &&
    d.get('font-weight') === '600' &&
    d.get('text-decoration') === 'none',
  /** The layout list written out instead of `.cu-list-reset`. */
  copiedListReset: (_rule: Rule, d: Map<string, string>) =>
    d.get('list-style') === 'none' && d.get('margin') === '0' && d.get('padding') === '0',
  /** The hairline surface card written out instead of `.cu-surface`. */
  copiedSurface: (_rule: Rule, d: Map<string, string>) =>
    d.get('background') === 'rgba(var(--v-theme-surface), 1)' &&
    d.get('border-radius') === '12px' &&
    d.get('border') === '1px solid rgba(var(--v-border-color), 0.14)',
  /** The cover picture written out instead of `.cu-cover`. */
  copiedCover: (_rule: Rule, d: Map<string, string>) =>
    d.get('display') === 'block' &&
    d.get('object-fit') === 'cover' &&
    d.get('width') === '100%' &&
    d.get('height') === '100%',
  // A size alone is not a copy, nor is a headline figure (tabular) at a title's step. That a title
  // carries its class is what `typeScale.test.ts` checks, in every file.
  /** The editorial H1 written out instead of `.cu-page-title`. */
  copiedPageTitle: (_rule: Rule, d: Map<string, string>) =>
    d.get('font-size') === 'var(--cu-font-page)' &&
    d.get('font-weight') === '800' &&
    d.get('line-height') === '1.1' &&
    d.get('font-variant-numeric') !== 'tabular-nums',
  /** The editorial H2 written out instead of `.cu-section-title`. */
  copiedSectionTitle: (_rule: Rule, d: Map<string, string>) =>
    d.get('font-size') === 'var(--cu-font-section)' &&
    d.get('font-weight') === '700' &&
    d.get('line-height') === '1.2' &&
    d.get('font-variant-numeric') !== 'tabular-nums',
} as const

/** Kinds measured over the whole block rather than one rule at a time. */
type BlockKind = 'darkOnlySurface'

// White at some alpha is a dark-theme value: on the light page it is white on white.
const WHITE_ALPHA = /rgba\(\s*255\s*,\s*255\s*,\s*255\s*,/
const SURFACE_PROP =
  /^(?:background(?:-color|-image)?|border(?:-(?:top|right|bottom|left|block|inline))?(?:-color)?|outline(?:-color)?|box-shadow)$/
const family = (prop: string) =>
  prop.startsWith('border') || prop.startsWith('outline')
    ? 'stroke'
    : prop.startsWith('background')
      ? 'fill'
      : prop
const themed = (selector: string) => /\.v-theme--(?:light|dark)|--(?:light|dark)\b/.test(selector)
const lastClasses = (rule: Rule) =>
  rule.selectors.flatMap(sel =>
    (sel.replace(/:not\([^)]*\)/g, '').match(/\.[\w-]+/g) ?? [])
      .filter(c => !c.startsWith('.v-theme'))
      .slice(-1)
  )

/**
 * darkOnlySurface: a white-alpha fill or stroke with no light rule for that class and property.
 * Right on a block that is dark in both themes (a hero, the footer, a photo): that rule says so
 * with an `on-dark` comment. Anywhere else it vanishes in light: use a token
 * (`--cu-panel-fill`, `--cu-panel-stroke`) or `rgba(var(--v-border-color), a)`.
 */
function darkOnlySurfaces(root: postcss.Root): number {
  const lightCover = new Map<string, Set<string>>()
  root.walkRules(rule => {
    if (!/\.v-theme--light|--light\b/.test(rule.selector)) return
    for (const cls of lastClasses(rule)) {
      const set = lightCover.get(cls) ?? new Set<string>()
      rule.walkDecls(decl => {
        set.add(family(decl.prop))
      })
      lightCover.set(cls, set)
    }
  })
  let count = 0
  root.walkRules(rule => {
    if (themed(rule.selector)) return
    if (rule.parent?.type === 'atrule' && /keyframes/.test((rule.parent as postcss.AtRule).name))
      return
    if (rule.nodes.some(node => node.type === 'comment' && /\bon-dark\b/.test(node.text))) return
    for (const node of rule.nodes) {
      if (node.type !== 'decl' || !SURFACE_PROP.test(node.prop) || !WHITE_ALPHA.test(node.value))
        continue
      const fam = family(node.prop)
      if (!lastClasses(rule).some(cls => lightCover.get(cls)?.has(fam))) count++
    }
  })
  return count
}

export function measure(source: string): Partial<Record<Kind | BlockKind, number>> {
  const counts: Partial<Record<Kind | BlockKind, number>> = {}
  const { descriptor } = parse(source, { filename: 'measure.vue' })
  for (const block of descriptor.styles) {
    // Compiled like the build does (SCSS included), so nested rules count too.
    const { code } = compileStyle({
      source: block.content,
      filename: 'measure.vue',
      id: 'data-v-debt',
      scoped: Boolean(block.scoped),
      preprocessLang: block.lang as 'scss' | undefined,
    })
    const root = postcss.parse(code)
    root.walkRules(rule => {
      const d = declsOf(rule)
      for (const kind of Object.keys(DETECTORS) as Kind[]) {
        if (DETECTORS[kind](rule, d)) counts[kind] = (counts[kind] ?? 0) + 1
      }
    })
    const surfaces = darkOnlySurfaces(root)
    if (surfaces) counts.darkOnlySurface = (counts.darkOnlySurface ?? 0) + surfaces
  }
  return counts
}

function writeBaseline(actual: Record<string, Partial<Record<Kind | BlockKind, number>>>): void {
  const lines = Object.keys(actual)
    .sort()
    .map(file => {
      const counts = Object.entries(actual[file]!)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([kind, n]) => `${kind}: ${n}`)
        .join(', ')
      return `  '${file}': { ${counts} },`
    })
  writeFileSync(
    resolve(appRoot, 'tests/unit/styleDebt.baseline.ts'),
    [
      '// Generated by `UPDATE_STYLE_DEBT=1 npx vitest run tests/unit/styleDebt.test.ts`.',
      '// Style debt still to migrate, per file (docs/app/ESTILOS.md). It only goes down.',
      'export const STYLE_DEBT: Record<string, Record<string, number>> = {',
      ...lines,
      '}',
      '',
    ].join('\n')
  )
}

const files = await glob('{pages,components,layouts}/**/*.vue', { cwd: appRoot, absolute: true })

describe('style debt (docs/app/ESTILOS.md)', () => {
  it('recognizes each kind of debt', () => {
    const sfc = (css: string) => `<template><p /></template><style scoped>${css}</style>`
    expect(measure(sfc('.sr-only{position:absolute;clip:rect(0 0 0 0)}'))).toEqual({ ownSrOnly: 1 })
    expect(
      measure(
        sfc(
          '.a{background:rgba(255, 255, 255, 0.03);border:1px solid red;border-radius:12px}.v-theme--light .a{background:rgba(0, 0, 0, 0.02)}'
        )
      )
    ).toEqual({ copiedPanel: 1, mirrorPanel: 1 })
    expect(measure(sfc('.cu-panel{border-color:red}'))).toEqual({})
    expect(
      measure(sfc('.a{border-color:red}.v-theme--light .a{border-color:var(--cu-panel-stroke)}'))
    ).toEqual({ lightHidesAccent: 1 })
    expect(measure(sfc('.a{background:rgba(255, 255, 255, 0.04)}'))).toEqual({ darkOnlySurface: 1 })
    expect(
      measure(sfc('.a{background:rgba(255, 255, 255, 0.04)}.v-theme--light .a{background:#eee}'))
    ).toEqual({})
    expect(
      measure(sfc('.a{background:rgba(255, 255, 255, 0.04)}.v-theme--light .a{color:#000}'))
    ).toEqual({ darkOnlySurface: 1 })
    expect(measure(sfc('.a{/* on-dark */background:rgba(255, 255, 255, 0.04)}'))).toEqual({})
  })

  it('matches the baseline exactly, file by file', () => {
    const actual: Record<string, Partial<Record<Kind | BlockKind, number>>> = {}
    for (const file of files) {
      const counts = measure(readFileSync(file, 'utf8'))
      if (Object.keys(counts).length) actual[relative(appRoot, file).replace(/\\/g, '/')] = counts
    }
    if (process.env.UPDATE_STYLE_DEBT === '1') writeBaseline(actual)
    else expect(actual).toEqual(STYLE_DEBT)
  }, 120_000)
})
