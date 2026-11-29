import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AI_TOOLSETS } from '../../utils/aiSearch'
import {
  INE_ALTERNATIVES,
  INE_ALTERNATIVE_TYPES,
  INE_CATALOG_TOTALS,
  INE_COVERAGE,
  INE_THEMES,
  INE_CONNECTORS,
  INE_EXAMPLES,
  INE_MCP_ENDPOINT,
  INE_STEPS,
  formatValue,
  periodLabel,
  pickByWords,
  unitOf,
  windowUntil,
} from '../../utils/ineMcp'
import { NAV_SECTIONS } from '../../utils/siteNav'

const registerFile = resolve(__dirname, '../../../mcp/src/register/ine.ts')
const registered = [
  .../export const INE_TOOLS = \[([^\]]+)\]/
    .exec(readFileSync(registerFile, 'utf8'))![1]!
    .matchAll(/"([a-z_]+)"/g),
].map(m => m[1])

describe('/mcp-ine-uruguay', () => {
  it('walks the five tools the MCP registers, in order', () => {
    expect(INE_STEPS.map(s => s.tool)).toEqual(registered)
    expect(AI_TOOLSETS.find(s => s.id === 'ine')!.tools.map(t => t.name)).toEqual(registered)
  })

  it('points every connector at the hosted INE endpoint or the repo', () => {
    for (const c of INE_CONNECTORS)
      expect(
        c.snippet.includes(INE_MCP_ENDPOINT) || c.snippet.includes('eduair94/ine-uruguay-mcp')
      ).toBe(true)
    expect(INE_MCP_ENDPOINT).toBe(`${AI_TOOLSETS.find(s => s.id === 'ine')!.url}`)
  })

  it('admits where every alternative is better', () => {
    for (const alt of INE_ALTERNATIVES) {
      expect(alt.url).toMatch(/^https:\/\//)
      expect(alt.strength.length, alt.name).toBeGreaterThan(20)
      expect(alt.limit.length, alt.name).toBeGreaterThan(10)
    }
  })

  it('lists every readable operation: the tables add up to the catalogue total', () => {
    expect(INE_COVERAGE.reduce((n, op) => n + op.tables, 0)).toBe(INE_CATALOG_TOTALS.readable)
    expect(new Set(INE_COVERAGE.map(op => op.code)).size).toBe(INE_COVERAGE.length)
    for (const op of INE_COVERAGE) expect(INE_THEMES).toContain(op.theme)
  })

  it('files every alternative under a filterable type', () => {
    for (const alt of INE_ALTERNATIVES) expect(INE_ALTERNATIVE_TYPES).toContain(alt.type)
    for (const t of INE_ALTERNATIVE_TYPES)
      expect(
        INE_ALTERNATIVES.some(a => a.type === t),
        t
      ).toBe(true)
  })

  it('is reachable from the site navigation', () => {
    const routes = NAV_SECTIONS.flatMap(section => section.entries.map(entry => entry.to))
    expect(routes).toContain('/mcp-ine-uruguay')
  })

  it('has examples with a question and a period', () => {
    for (const ex of INE_EXAMPLES) {
      expect(ex.question.endsWith('?')).toBe(true)
      expect(ex.nult).toBeGreaterThan(0)
    }
  })
})

describe('demo helpers', () => {
  it('picks by the first word that matches, accent-insensitive, else the first item', () => {
    const items = [
      { n: 'Total Pais · Mensual' },
      { n: 'Montevideo · Mensual' },
      { n: 'Interior · Trimestre móvil' },
    ]
    expect(pickByWords(items, ['interior'], i => i.n)!.n).toBe('Interior · Trimestre móvil')
    expect(pickByWords(items, ['movil'], i => i.n)!.n).toBe('Interior · Trimestre móvil')
    expect(pickByWords(items, ['nada', 'montevideo'], i => i.n)!.n).toBe('Montevideo · Mensual')
    expect(pickByWords(items, ['nada'], i => i.n)!.n).toBe('Total Pais · Mensual')
  })

  it('labels periods the way people read them', () => {
    expect(periodLabel('2026-10')).toBe('oct. 2026')
    expect(periodLabel('2026-03T')).toBe('ene.–mar. 2026')
    expect(periodLabel('2026-01T')).toBe('nov.–ene. 2026')
    expect(periodLabel('2026-11-27')).toBe('27/11/2026')
    expect(periodLabel('2026')).toBe('2026')
  })

  it('formats figures in Uruguayan notation', () => {
    expect(formatValue(6.51339584, '%')).toBe('6,51 %')
    expect(formatValue(25383, '$')).toBe('$ 25.383')
    expect(formatValue(1.82054, '')).toBe('1,82')
    expect(formatValue(0.12345, '')).toBe('0,1235')
  })

  it('takes the unit from the series name, else the fallback', () => {
    expect(unitOf('Variaciones - Acum.12 meses')).toBe('%')
    expect(unitOf('Montevideo - CBT - inquilinos')).toBe('$')
    expect(unitOf('Número - Índice', '%')).toBe('')
    expect(unitOf('Total Pais · Mensual', '%')).toBe('%')
  })

  it('shows the digits an example asks for', () => {
    expect(formatValue(6.7291, '$', 4)).toBe('$ 6,7291')
  })

  it('builds a date window that ends today', () => {
    expect(windowUntil(new Date(2026, 10, 29), 60)).toBe('20260930:20261129')
  })
})
