import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CI_ESCALA_2026, contribucionBase } from '../../utils/propertyTax'
import {
  CI_DEPT_VERIFIED_AT,
  CI_HUB_PATH,
  ciDepartamentoPath,
  ciDepartamentoSlugs,
  ciDeptSource,
  getCiDepartamento,
  isCiDepartamentoSlug,
  listCiDepartamentos,
  stackedDiscount,
} from '../../utils/propertyTaxDepartments'

// Las fichas de /contribucion-inmobiliaria-uruguay/<departamento>. Lo que se vigila es lo que
// rompe la promesa de la página: un dato sin fuente, una fuente que no se declaró, un título que el
// buscador corta, un slug que el sitemap publica y la ruta contesta con 404.

const appRoot = resolve(__dirname, '../..')

describe('the department catalogue', () => {
  it('covers Montevideo and Canelones, and nothing it could not verify', () => {
    expect(ciDepartamentoSlugs()).toEqual(['montevideo', 'canelones'])
  })

  it('answers 404 for an unknown department', () => {
    expect(isCiDepartamentoSlug('montevideo')).toBe(true)
    expect(isCiDepartamentoSlug('maldonado')).toBe(false)
    expect(isCiDepartamentoSlug('')).toBe(false)
    expect(getCiDepartamento('colonia')).toBeUndefined()
  })

  it('hangs every page under the national one', () => {
    expect(ciDepartamentoPath('canelones')).toBe(`${CI_HUB_PATH}/canelones`)
  })

  it.each(listCiDepartamentos().map(d => [d.slug, d] as const))(
    '%s: every fact names a source it declares',
    (_slug, dept) => {
      const ids = [
        ...dept.calculation.facts.map(f => f.source),
        ...(dept.calculation.scaleSource ? [dept.calculation.scaleSource] : []),
        ...dept.calendars.flatMap(c => [...c.rows, ...c.notes].map(r => r.source)),
        ...dept.bonuses.map(b => b.source),
        ...dept.bonusNotes.map(n => n.source),
        ...dept.payment.map(p => p.source),
        ...dept.links.map(l => l.source),
        ...(dept.late ?? []).map(f => f.source),
        ...dept.extras.map(f => f.source),
      ]
      for (const id of ids) expect(() => ciDeptSource(dept, id)).not.toThrow()
      // Y ninguna fuente declarada queda sin usar: sería una cita que no respalda nada.
      for (const s of dept.sources) expect(ids).toContain(s.id)
    }
  )

  it.each(listCiDepartamentos().map(d => [d.slug, d] as const))(
    '%s: sources are official pages read on the verification day',
    (_slug, dept) => {
      for (const s of dept.sources) {
        expect(new URL(s.url).hostname).toMatch(/(^|\.)(montevideo|imcanelones)\.gub\.uy$/)
        expect(s.verifiedAt).toBe(CI_DEPT_VERIFIED_AT)
      }
      for (const l of dept.links) expect(l.url).toMatch(/^https:\/\//)
    }
  )

  it.each(listCiDepartamentos().map(d => [d.slug, d] as const))(
    '%s: title fits the results page, names the department and only a year it has a calendar for',
    (_slug, dept) => {
      expect(dept.title.length).toBeLessThanOrEqual(60)
      expect(dept.title).toContain(dept.name)
      // Un año en el título promete el calendario de ese año: sin calendario publicado, el título
      // va sin año (Canelones, 20/12/2026: sólo está el de 2026 y faltan once días para 2027).
      const year = dept.title.match(/20\d\d/)?.[0]
      if (year) expect(dept.calendars.some(c => c.title.includes(year))).toBe(true)
      expect(dept.description.length).toBeLessThanOrEqual(160)
      expect(dept.description).toMatch(/\d/)
      expect(dept.summary).toHaveLength(4)
      expect(dept.notPublished.length).toBeGreaterThan(0)
      expect(new Set(dept.faq.map(f => f.id)).size).toBe(dept.faq.length)
    }
  )
})

describe('the numbers each page prints', () => {
  it('stacks Canelones discounts one over the other: 15 % then 10 % is 23,5 %', () => {
    expect(stackedDiscount([0.15, 0.1])).toBe(0.235)
    expect(stackedDiscount([])).toBe(0)
    const canelones = getCiDepartamento('canelones')!
    expect(canelones.bonuses.map(b => b.rate)).toEqual([0.15, 0.1])
    expect(canelones.description).toContain('23,5 %')
  })

  it('reuses the national Montevideo scale and its worked example', () => {
    const mvd = getCiDepartamento('montevideo')!
    expect(mvd.calculation.scale).toBe(CI_ESCALA_2026)
    const ejemplo = contribucionBase(mvd.calculation.workedExample!)!
    expect(ejemplo.tramos).toHaveLength(3)
    expect(ejemplo.impuesto).toBeGreaterThan(0)
    // Canelones no publica su tabla: la ficha no imprime una liquidación inventada.
    expect(getCiDepartamento('canelones')!.calculation.workedExample).toBeNull()
  })
})

describe('the wiring', () => {
  it('the sitemap publishes every department from the same catalogue', () => {
    const sitemap = readFileSync(resolve(appRoot, 'server/api/__sitemap__/urls.get.ts'), 'utf8')
    expect(sitemap).toContain('ciDepartamentoSlugs().forEach')
    expect(sitemap).toContain('`/contribucion-inmobiliaria-uruguay/${slug}`')
  })

  it('the national page links to every department near the top', () => {
    const hub = readFileSync(
      resolve(appRoot, 'pages/contribucion-inmobiliaria-uruguay/index.vue'),
      'utf8'
    )
    const block = hub.indexOf('id="por-departamento"')
    expect(block).toBeGreaterThan(0)
    expect(block).toBeLessThan(hub.indexOf('<!-- Quiénes -->'))
    expect(hub).toContain('ciDepartamentoPath(d.slug)')
  })
})
