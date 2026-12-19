import { describe, expect, it } from 'vitest'
import { cajaProfesionalesGuide as guide } from '../../utils/guideCajaProfesionales'
import { guides } from '../../utils/guides'
import {
  CAJA_PROF_ESCALA_2026,
  CAJA_PROF_ESCALA15_PRIMERA_CUOTA,
  CAJA_PROF_SOURCES,
  CAJA_PROF_TASAS,
  CAJA_PROF_VERIFIED_AT,
  pct,
  pesosCaja,
  subaPorPuntos,
} from '../../utils/cajaProfesionales'

// formatUYU separa con espacio duro.
const norm = (s: string) => s.replace(/\u00A0/g, ' ')

describe('Caja de Profesionales: aportes 2026–2028', () => {
  it('las tasas del Decreto 244/025', () => {
    expect(CAJA_PROF_TASAS.map(t => [t.desde, t.pct])).toEqual([
      ['2026-01-01', 20.5],
      ['2027-01-01', 21.5],
      ['2028-01-01', 22.5],
    ])
    expect(pct(21.5)).toBe('21,5 %')
  })

  it('la escala 2026 de 10 categorías, como la publica la Caja', () => {
    expect(CAJA_PROF_ESCALA_2026).toHaveLength(11)
    const cuarta = CAJA_PROF_ESCALA_2026.find(r => r.categoria === '4ª')!
    expect(cuarta).toEqual({ categoria: '4ª', ficto: 123_510, cuota: 25_444 })
    // Los fictos crecen con la categoría (la 1ª especial comparte el de la 1ª).
    const fictos = CAJA_PROF_ESCALA_2026.slice(1).map(r => r.ficto)
    expect([...fictos].sort((a, b) => a - b)).toEqual(fictos)
    expect(CAJA_PROF_ESCALA15_PRIMERA_CUOTA).toBe(7_566)
    expect(norm(pesosCaja(subaPorPuntos(cuarta.ficto, 1)))).toBe('$ 1.235')
  })

  it('la guía está en el catálogo, cita fuentes oficiales y publica las cifras', () => {
    expect(guides.some(g => g.slug === guide.slug)).toBe(true)
    expect(CAJA_PROF_VERIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    for (const s of CAJA_PROF_SOURCES)
      expect(s.url).toMatch(/^https:\/\/www\.(impo\.com\.uy|cjppu\.org\.uy)\//)
    const text = norm(JSON.stringify(guide))
    expect(text).toContain('21,5 %')
    expect(text).toContain('$ 25.444')
    expect(text).toContain('$ 3.802')
    expect(guide.description.length).toBeLessThanOrEqual(160)
  })
})
