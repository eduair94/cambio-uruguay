import { describe, expect, it } from 'vitest'
import { SALARIO_REAL_FALLBACK as S } from '../../server/utils/salarioRealFallback'
import {
  buildSalarioRealFaq,
  isSalarioRealSnapshot,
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
    expect(pct(1.25)).toBe('1,25\u00A0%')
    expect(pct(-0.43, true)).toBe('−0,43\u00A0%')
    expect(pct(6.16, true)).toBe('+6,16\u00A0%')
    expect(pct(null)).toBe('—')
  })

  it('el titular y el FAQ usan las cifras oficiales del mismo período', () => {
    const up = verdict(S)
    expect(up).toBe(
      'Sí: en los doce meses a octubre de 2026, los sueldos subieron 5,94\u00A0% y los precios 4,87\u00A0%, así que el salario real creció 1,02\u00A0%.'
    )
    expect(buildSalarioRealFaq(S).find(f => f.id === 'salario-real-ultimo-anio')?.answer).toBe(up)
    expect(S.sources.some(source => source.url.includes('IPC%20gral'))).toBe(true)
  })

  it('no acepta la foto anterior que tenía inflación implícita', () => {
    const { ipcYoy: _ipcYoy, ...previousSnapshot } = S
    expect(isSalarioRealSnapshot(S)).toBe(true)
    expect(isSalarioRealSnapshot({ ...previousSnapshot, ipcYoy: null, nominalYoy: 6.12 })).toBe(
      false
    )
  })

  it('el veredicto dice no si cae el salario real', () => {
    const down = verdict({
      ...S,
      general: { index: 140, yoy: -1.5 },
      nominalYoy: 3,
      ipcYoy: 4.57,
    })
    expect(down.startsWith('No:')).toBe(true)
    expect(down).toContain('cayó 1,5\u00A0%')
    expect(verdict({ ...S, general: { index: 140, yoy: null } })).toBe('')
  })

  it('el sector dice subió o bajó con el valor absoluto', () => {
    expect(
      sectorLine({ ...S, privado: { index: 1, yoy: 1.56 }, publico: { index: 1, yoy: -0.2 } })
    ).toBe(
      'En términos reales, el salario privado subió 1,56\u00A0% y el público bajó 0,2\u00A0% en el mismo año.'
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
