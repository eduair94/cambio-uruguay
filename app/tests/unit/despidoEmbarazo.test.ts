import { describe, expect, it } from 'vitest'
import { despidoEmbarazoGuide as guide } from '../../utils/guideDespidoEmbarazo'
import { guides } from '../../utils/guides'
import {
  CASOS,
  DESPIDO_EMBARAZO_SOURCES,
  DESPIDO_EMBARAZO_VERIFIED_AT,
  MESES_ESPECIAL_MADRE,
  MESES_ESPECIAL_PADRE,
} from '../../utils/despidoEmbarazo'

describe('despido por embarazo', () => {
  it('las fuentes son las leyes en IMPO y la ficha del MTSS', () => {
    expect(DESPIDO_EMBARAZO_VERIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    for (const s of DESPIDO_EMBARAZO_SOURCES)
      expect(s.url).toMatch(/^https:\/\/www\.(impo\.com\.uy|gub\.uy)\//)
  })

  it('la guía está en el catálogo y publica las dos indemnizaciones especiales', () => {
    expect(guides.some(g => g.slug === guide.slug)).toBe(true)
    expect(guide.description).toContain(`${MESES_ESPECIAL_MADRE} meses de sueldo`)
    expect(guide.description).toContain(`${MESES_ESPECIAL_PADRE} meses`)
    expect(guide.sections[0]?.table?.rows).toHaveLength(CASOS.length)
  })
})
