import { describe, expect, it } from 'vitest'
import { periodoDePruebaGuide as guide } from '../../utils/guidePeriodoDePrueba'
import { guides } from '../../utils/guides'
import {
  CASOS_PRUEBA,
  DIAS_DOMESTICO,
  PERIODO_DE_PRUEBA_SOURCES,
  PERIODO_DE_PRUEBA_VERIFIED_AT,
  PRUEBA_PROMOCION_12_MESES,
  PRUEBA_PROMOCION_HASTA_9_MESES,
} from '../../utils/periodoDePrueba'

describe('período de prueba', () => {
  it('las fuentes son las leyes en IMPO y la ficha del MTSS', () => {
    expect(PERIODO_DE_PRUEBA_VERIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    for (const s of PERIODO_DE_PRUEBA_SOURCES)
      expect(s.url).toMatch(/^https:\/\/www\.(impo\.com\.uy|gub\.uy)\//)
  })

  it('la guía está en el catálogo y publica los plazos vigentes, no el derogado', () => {
    expect(guides.some(g => g.slug === guide.slug)).toBe(true)
    expect(guide.description).toContain(`${DIAS_DOMESTICO} días`)
    expect(guide.description).toContain(
      `${PRUEBA_PROMOCION_HASTA_9_MESES} o ${PRUEBA_PROMOCION_12_MESES}`
    )
    expect(guide.sections[0]?.table?.rows).toHaveLength(CASOS_PRUEBA.length)
  })
})
