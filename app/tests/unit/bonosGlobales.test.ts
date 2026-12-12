import { describe, expect, it } from 'vitest'
import { bonosGlobalesGuide as guide } from '../../utils/guideBonosGlobales'
import { guides } from '../../utils/guides'
import {
  BONOS_GLOBALES,
  BONOS_GLOBALES_AS_OF,
  BONOS_GLOBALES_SOURCES,
  BONOS_GLOBALES_VERIFIED_AT,
  bonos2031,
} from '../../utils/bonosGlobales'

describe('bonos globales de Uruguay', () => {
  it('la tabla del MEF: 21 bonos en USD, UYU y UI, nombres únicos y fechas ISO', () => {
    expect(BONOS_GLOBALES).toHaveLength(21)
    expect(new Set(BONOS_GLOBALES.map(b => b.name)).size).toBe(BONOS_GLOBALES.length)
    for (const b of BONOS_GLOBALES) {
      expect(b.maturity).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(b.coupon).toBeGreaterThan(0)
      expect(b.coupon).toBeLessThan(15)
      expect(b.outstandingUsdM).toBeGreaterThan(0)
    }
    expect(BONOS_GLOBALES_AS_OF).toBe('2026-08-07')
    expect(BONOS_GLOBALES_VERIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('los dos de 2031: dólares al 4,375 % y pesos al 8,25 %', () => {
    expect(bonos2031().map(b => [b.currency, b.coupon, b.maturity])).toEqual([
      ['USD', 4.375, '2031-01-23'],
      ['UYU', 8.25, '2031-05-21'],
    ])
  })

  it('la guía está en el catálogo, cita al MEF y no publica un precio', () => {
    expect(guides.some(g => g.slug === guide.slug)).toBe(true)
    expect(BONOS_GLOBALES_SOURCES[0].url).toMatch(/^https:\/\/deuda\.mef\.gub\.uy\//)
    const text = JSON.stringify(guide)
    for (const b of BONOS_GLOBALES) expect(text).toContain(b.name)
    expect(text).toContain('4,375 %')
    expect(text).toContain('8,25 %')
    expect(text).not.toMatch(/cotiza a|precio de hoy es/i)
  })
})
