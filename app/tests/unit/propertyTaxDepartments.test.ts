import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CI_ESCALA_2026, contribucionBase } from '../../utils/propertyTax'
import {
  CI_HUB_PATH,
  ciDepartamentoPath,
  ciDepartamentoSlugs,
  ciDeptSource,
  getCiDepartamento,
  isCiDepartamentoSlug,
  listCiDepartamentos,
  minimumYearlyBill,
  stackedDiscount,
} from '../../utils/propertyTaxDepartments'
import { CI_DEPT_INDEX } from '../../utils/propertyTaxIndex'
import { discrepancyProblems } from '../../utils/sourceDiscrepancy'

// Las fichas de /contribucion-inmobiliaria-uruguay/<departamento>. Lo que se vigila es lo que
// rompe la promesa de la página: un dato sin fuente, una fuente que no se declaró, un título que el
// buscador corta, un slug que el sitemap publica y la ruta contesta con 404.

const appRoot = resolve(__dirname, '../..')

describe('the department catalogue', () => {
  it('covers Montevideo, Canelones, Maldonado and Colonia, and nothing it could not verify', () => {
    expect(ciDepartamentoSlugs()).toEqual(['montevideo', 'canelones', 'maldonado', 'colonia'])
  })

  it('answers 404 for an unknown department', () => {
    expect(isCiDepartamentoSlug('montevideo')).toBe(true)
    expect(isCiDepartamentoSlug('salto')).toBe(false)
    expect(isCiDepartamentoSlug('')).toBe(false)
    expect(getCiDepartamento('rocha')).toBeUndefined()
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
        ...(dept.calculation.zones ? [dept.calculation.zones.source] : []),
        ...(dept.calculation.minimums ? [dept.calculation.minimums.source] : []),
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
        expect(new URL(s.url).hostname).toMatch(
          /(^|\.)((montevideo|imcanelones|colonia|maldonado)\.gub|impo\.com)\.uy$/
        )
        expect(s.verifiedAt).toBe(dept.verifiedAt)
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

describe('Colonia', () => {
  const colonia = getCiDepartamento('colonia')!

  it('prints the five 2026 due dates and never promises a 2027 calendar', () => {
    const urban = colonia.calendars.find(c => c.title.includes('Urbana'))!
    expect(urban.rows.map(r => r.when)).toEqual([
      '8 de mayo de 2026',
      '26 de junio de 2026',
      '21 de agosto de 2026',
      '23 de octubre de 2026',
      '23 de diciembre de 2026',
    ])
    expect(colonia.notPublished.join(' ')).toContain('2027')
  })

  it('asks for the good-payer condition the decree adds to the cash discount', () => {
    const cash = colonia.bonuses.find(b => b.name === 'Pago contado')!
    expect(cash.rate).toBe(0.1)
    expect(cash.source).toBe('totic')
    expect(cash.condition).toContain('buen pagador')
  })

  it('shows both official deadlines for the exemption, next to the benefit', () => {
    const notice = colonia.bonusDiscrepancy!
    expect(discrepancyProblems(notice)).toEqual([])
    expect(notice.checkedOn).toBe(colonia.verifiedAt)
    expect(notice.versions.map(v => v.url)).toEqual(
      ['exoneracion', 'jubilados'].map(id => ciDeptSource(colonia, id).url)
    )
  })
})

describe('Maldonado', () => {
  const maldonado = getCiDepartamento('maldonado')!

  it('prints the 2027 dates of Resolución 12486/2026, none of the expired 2026 ones', () => {
    const [whole, instalments] = maldonado.calendars
    expect(whole!.rows.map(r => r.when)).toEqual([
      'Del 1.º de enero al 1.º de febrero de 2027',
      'Del 2 de febrero al 1.º de marzo de 2027',
    ])
    expect(instalments!.rows.map(r => r.when)).toEqual([
      '1.º de marzo de 2027',
      '30 de abril de 2027',
      '30 de junio de 2027',
      '31 de agosto de 2027',
      '1.º de noviembre de 2027',
    ])
    // El tope de 2026 sigue en el portal de la intendencia: no puede colarse.
    expect(JSON.stringify(maldonado)).not.toContain('29.219')
  })

  it('moves both deadlines because their last day is a Sunday', () => {
    expect(new Date('2027-01-31T12:00:00Z').getUTCDay()).toBe(0)
    expect(new Date('2027-02-28T12:00:00Z').getUTCDay()).toBe(0)
  })

  it('adds up only the taxes every property pays', () => {
    const { rows } = maldonado.calculation.minimums!
    expect(rows.map(r => r.amount)).toEqual([4849, 4849, 2149, 2149])
    expect(minimumYearlyBill(rows)).toBe(11_847)
  })
})

describe('the wiring', () => {
  it('the search index lists the same departments as the catalogue', () => {
    expect(CI_DEPT_INDEX.map(d => [d.slug, d.name])).toEqual(
      listCiDepartamentos().map(d => [d.slug, d.name])
    )
  })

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
