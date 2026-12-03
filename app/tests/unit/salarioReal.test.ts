import { describe, expect, it } from 'vitest'
import { SALARIO_REAL_FALLBACK as S } from '../../server/utils/salarioRealFallback'
import {
  buildSalarioRealFaq,
  lastMonths,
  monthlyPattern,
  pct,
  periodLabel,
  periodShort,
  sectorLine,
  verdict,
} from '../../utils/salarioReal'

describe('salario real: textos', () => {
  it('formatea meses y porcentajes como en Uruguay', () => {
    expect(periodLabel('2026-09')).toBe('setiembre de 2026')
    expect(periodShort('2026-01')).toBe('ene. 2026')
    expect(periodLabel('basura')).toBe('')
    expect(pct(1.25)).toBe('1,25 %')
    expect(pct(-0.43, true)).toBe('−0,43 %')
    expect(pct(6.16, true)).toBe('+6,16 %')
    expect(pct(null)).toBe('—')
  })

  it('el veredicto dice sí o no según el interanual, con las tres cifras que cierran', () => {
    const up = verdict({
      ...S,
      latest: '2026-09',
      general: { index: 146.81, yoy: 1.25 },
      nominalYoy: 6.16,
      impliedInflation: 4.85,
    })
    expect(up).toBe(
      'Sí: en los doce meses a setiembre de 2026, los sueldos subieron 6,16 % y los precios 4,85 %, así que el salario real creció 1,25 %.'
    )
    const down = verdict({
      ...S,
      general: { index: 140, yoy: -1.5 },
      nominalYoy: 3,
      impliedInflation: 4.57,
    })
    expect(down.startsWith('No:')).toBe(true)
    expect(down).toContain('cayó 1,5 %')
    expect(verdict({ ...S, general: { index: 140, yoy: null } })).toBe('')
  })

  it('el sector dice subió o bajó con el valor absoluto', () => {
    expect(
      sectorLine({ ...S, privado: { index: 1, yoy: 1.56 }, publico: { index: 1, yoy: -0.2 } })
    ).toBe(
      'En términos reales, el salario privado subió 1,56 % y el público bajó 0,2 % en el mismo año.'
    )
  })

  it('la tabla va del mes más nuevo al más viejo', () => {
    const rows = lastMonths(S, 3)
    expect(rows).toHaveLength(3)
    expect(rows[0]!.periodo).toBe(S.latest)
    expect(rows[0]!.periodo > rows[2]!.periodo).toBe(true)
  })

  it('el escalón de enero y julio sale de la serie, no de una afirmación', () => {
    const p = monthlyPattern(S)
    expect(p.get(1)!).toBeGreaterThan(1)
    expect(p.get(7)!).toBeGreaterThan(0)
    expect(p.get(9)!).toBeLessThan(0)
  })

  it('las preguntas frecuentes no tienen respuestas vacías ni cifras sin formato', () => {
    const faq = buildSalarioRealFaq(S)
    expect(faq.length).toBeGreaterThanOrEqual(6)
    for (const f of faq) {
      expect(f.answer.length).toBeGreaterThan(40)
      expect(f.answer).not.toMatch(/\d\.\d/) // sin punto decimal: en Uruguay va coma
      expect(f.answer).not.toContain('NaN')
    }
  })
})
