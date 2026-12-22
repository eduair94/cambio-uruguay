import { describe, expect, it } from 'vitest'
import {
  DRUNK_DRIVING_FAQS,
  DRUNK_DRIVING_FINE_UR,
  DRUNK_DRIVING_LIMIT_GL,
  DRUNK_DRIVING_RULES,
  DRUNK_DRIVING_SOURCES,
  DRUNK_DRIVING_VERIFIED_AT,
  REFUSAL_BAND,
  SUSPENSION_BANDS,
  finePesos,
  suspensionBandFor,
} from '../../utils/drunkDriving'

// El catálogo de /multa-por-alcohol-al-volante-uruguay: la tabla del art. 4 del Decreto 303/023
// copiada tal cual, y ninguna cifra en pesos que no salga de la UR del día.
describe('el catálogo de la multa por alcohol al volante', () => {
  it('fija el límite en cero y la multa del código 4.2.1 en 15 UR', () => {
    expect(DRUNK_DRIVING_LIMIT_GL).toBe(0)
    expect(DRUNK_DRIVING_FINE_UR).toBe(15)
  })

  it('copia la tabla de suspensión del Decreto 303/023', () => {
    expect(SUSPENSION_BANDS.map(b => [b.firstMonths, b.repeatMonths])).toEqual([
      [6, 18],
      [8, 20],
      [10, 22],
      [12, 24],
    ])
  })

  it('los tramos son contiguos y negarse cae en el más alto', () => {
    for (let i = 1; i < SUSPENSION_BANDS.length; i++) {
      expect(SUSPENSION_BANDS[i]!.aboveGl).toBe(SUSPENSION_BANDS[i - 1]!.upToGl)
    }
    expect(REFUSAL_BAND.firstMonths).toBe(12)
    expect(REFUSAL_BAND.label).toMatch(/negarse/)
  })

  it('ubica cada resultado en su tramo, bordes incluidos', () => {
    expect(suspensionBandFor(0)).toBeNull()
    expect(suspensionBandFor(Number.NaN)).toBeNull()
    expect(suspensionBandFor(0.01)?.firstMonths).toBe(6)
    expect(suspensionBandFor(0.6)?.firstMonths).toBe(6)
    expect(suspensionBandFor(0.61)?.firstMonths).toBe(8)
    expect(suspensionBandFor(1)?.firstMonths).toBe(8)
    expect(suspensionBandFor(1.9)?.firstMonths).toBe(10)
    expect(suspensionBandFor(2.5)?.firstMonths).toBe(12)
  })

  it('no inventa pesos sin una UR válida', () => {
    expect(finePesos(15, null)).toBeNull()
    expect(finePesos(15, 0)).toBeNull()
    expect(finePesos(15, 2000)).toBe(30000)
  })

  it('cada regla cita una fuente que existe, con su frase textual', () => {
    for (const rule of DRUNK_DRIVING_RULES) {
      expect(DRUNK_DRIVING_SOURCES[rule.sourceIndex], rule.id).toBeDefined()
      expect(rule.quote.length, rule.id).toBeGreaterThan(10)
    }
    expect(new Set(DRUNK_DRIVING_RULES.map(r => r.id)).size).toBe(DRUNK_DRIVING_RULES.length)
  })

  it('las fuentes son oficiales y la fecha de lectura es válida', () => {
    for (const s of DRUNK_DRIVING_SOURCES) expect(s.url).toMatch(/^https:\/\/(www\.)?(impo|gub)\./)
    expect(Number.isNaN(Date.parse(DRUNK_DRIVING_VERIFIED_AT))).toBe(false)
  })

  it('la rebaja de las demás multas es la del Decreto 295/026, no la de 30 % en 30 días', () => {
    const rule = DRUNK_DRIVING_RULES.find(r => r.id === 'sin-descuento')!
    expect(DRUNK_DRIVING_SOURCES[rule.sourceIndex]!.url).toMatch(/decretos\/295-2026$/)
    for (const text of [rule.detail, DRUNK_DRIVING_FAQS[0]!.answer]) {
      expect(text).toMatch(/50\u00A0%/)
      expect(text).not.toMatch(/30 días/)
    }
  })

  it('la primera pregunta da la multa en UR', () => {
    expect(DRUNK_DRIVING_FAQS[0]!.answer).toMatch(/^15 UR/)
  })
})
