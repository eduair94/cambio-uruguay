import { describe, expect, it } from 'vitest'
import { invertirEnUteGuide as guide } from '../../utils/guideInvertirEnUte'
import { guides } from '../../utils/guides'
import {
  RECOMPRA_TOPES,
  UTE_ON,
  UTE_ON_SOURCES,
  UTE_ON_VERIFIED_AT,
  interesSemestral,
  interesSemestralNeto,
  usd,
} from '../../utils/uteObligaciones'

describe('obligaciones negociables de UTE (Fray Bentos)', () => {
  it('las condiciones del prospecto del BCU', () => {
    expect(UTE_ON.tasaAnualPct).toBe(5.25)
    expect(UTE_ON.minimoUsd).toBe(500)
    expect(UTE_ON.incrementoUsd).toBe(100)
    expect(UTE_ON.montoMaximoUsd).toBe(30_000_000)
    expect([UTE_ON.solicitudesHasta, UTE_ON.emision, UTE_ON.vencimiento]).toEqual([
      '2026-12-21',
      '2027-01-04',
      '2032-01-04',
    ])
    expect(RECOMPRA_TOPES).toHaveLength(3)
  })

  it('el ejemplo de US$ 1.000: 26,25 por semestre, 24,41 después del 7 % de IRPF', () => {
    expect(interesSemestral(1000)).toBeCloseTo(26.25, 10)
    expect(interesSemestralNeto(1000)).toBeCloseTo(24.4125, 10)
    expect(usd(interesSemestral(1000))).toBe('US$ 26,25')
    expect(usd(interesSemestralNeto(1000))).toBe('US$ 24,41')
  })

  it('la guía está en el catálogo, cita fuentes oficiales y publica el ejemplo', () => {
    expect(guides.some(g => g.slug === guide.slug)).toBe(true)
    expect(UTE_ON_VERIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    for (const s of UTE_ON_SOURCES)
      expect(s.url).toMatch(/^https:\/\/www\.(bcu\.gub\.uy|ute\.com\.uy|gub\.uy)\//)
    const text = JSON.stringify(guide)
    expect(text).toContain('5,25 %')
    expect(text).toContain('US$ 24,41')
    expect(text).toContain('4/1/2032')
    expect(guide.description.length).toBeLessThanOrEqual(160)
  })
})
