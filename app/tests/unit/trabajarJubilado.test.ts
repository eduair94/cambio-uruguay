import { describe, expect, it } from 'vitest'
import { trabajarJubiladoGuide as guide } from '../../utils/guideTrabajarJubilado'
import { guides } from '../../utils/guides'
import {
  CASOS,
  MESES_PARA_VOLVER_A_LA_MISMA_EMPRESA,
  TRABAJAR_JUBILADO_SOURCES,
  TRABAJAR_JUBILADO_VERIFIED_AT,
} from '../../utils/trabajarJubilado'

describe('trabajar estando jubilado', () => {
  it('cada caso apunta a su ficha del BPS y las fuentes son oficiales', () => {
    expect(TRABAJAR_JUBILADO_VERIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    for (const c of CASOS) expect(c.url).toMatch(/^https:\/\/www\.bps\.gub\.uy\//)
    for (const s of TRABAJAR_JUBILADO_SOURCES)
      expect(s.url).toMatch(/^https:\/\/www\.(bps\.gub\.uy|impo\.com\.uy)\//)
  })

  it('la guía está en el catálogo y publica el plazo para volver a la misma empresa', () => {
    expect(guides.some(g => g.slug === guide.slug)).toBe(true)
    expect(guide.description).toContain(`${MESES_PARA_VOLVER_A_LA_MISMA_EMPRESA} meses`)
    expect(guide.sections[0]?.table?.rows).toHaveLength(CASOS.length)
  })
})
