import { describe, expect, it } from 'vitest'
import { viviendasJubiladosBpsGuide as guide } from '../../utils/guideViviendasJubiladosBps'
import { guides } from '../../utils/guides'
import {
  MODALIDADES,
  TOPE_INGRESOS_UR,
  VIVIENDAS_JUBILADOS_SOURCES,
  VIVIENDAS_JUBILADOS_VERIFIED_AT,
} from '../../utils/viviendasJubiladosBps'

describe('viviendas del BPS para jubilados', () => {
  it('cada modalidad apunta a su ficha del BPS y las fuentes son oficiales', () => {
    expect(VIVIENDAS_JUBILADOS_VERIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    for (const m of MODALIDADES) expect(m.url).toMatch(/^https:\/\/www\.bps\.gub\.uy\//)
    for (const s of VIVIENDAS_JUBILADOS_SOURCES)
      expect(s.url).toMatch(/^https:\/\/www\.bps\.gub\.uy\//)
  })

  it('la guía está en el catálogo y publica el tope de ingresos', () => {
    expect(guides.some(g => g.slug === guide.slug)).toBe(true)
    expect(guide.description).toContain(`${TOPE_INGRESOS_UR} UR`)
    expect(guide.sections[0]?.table?.rows).toHaveLength(MODALIDADES.length)
  })
})
