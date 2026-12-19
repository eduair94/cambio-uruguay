import { describe, expect, it } from 'vitest'
import { fertilidadFnrGuide as guide } from '../../utils/guideFertilidadFnr'
import { guides } from '../../utils/guides'
import {
  FERTILIDAD_SOURCES,
  FERTILIDAD_VERIFIED_AT,
  PRECIO_CICLO_UYU,
  TRAMOS_COPAGO,
} from '../../utils/fertilidadFnr'

const BPC_2026 = 6864

describe('fertilización in vitro con el FNR', () => {
  it('las fuentes son IMPO, el FNR y el MSP', () => {
    expect(FERTILIDAD_VERIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    for (const s of FERTILIDAD_SOURCES)
      expect(s.url).toMatch(/^https:\/\/www\.(impo\.com\.uy|gub\.uy|fnr\.gub\.uy)\//)
  })

  it('los topes en pesos son los BPC por persona del Decreto 84/015 para dos personas', () => {
    for (const t of TRAMOS_COPAGO) {
      if (t.hastaUyu === null) continue
      expect(t.hastaUyu).toBe(t.hastaBpcPorPersona! * BPC_2026 * 2)
    }
  })

  it('el copago de cada tramo es su porcentaje del precio base, como lo redondea el FNR', () => {
    for (const t of TRAMOS_COPAGO)
      expect(Math.abs(t.copagoCicloUyu - (PRECIO_CICLO_UYU * t.copagoPct) / 100)).toBeLessThan(1)
  })

  it('la guía está en el catálogo con una fila por tramo', () => {
    expect(guides.some(g => g.slug === guide.slug)).toBe(true)
    expect(guide.sections[0]?.table?.rows).toHaveLength(TRAMOS_COPAGO.length)
    expect(guide.description.length).toBeLessThanOrEqual(155)
  })
})
