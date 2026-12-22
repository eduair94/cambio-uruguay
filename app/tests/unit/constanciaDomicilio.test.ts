import { describe, expect, it } from 'vitest'
import {
  CONSTANCIA_DIGITAL_DIAS,
  CONSTANCIA_SOURCES,
  CONSTANCIA_VERIFIED_AT,
  VIAS_CONSTANCIA,
} from '../../utils/constanciaDomicilio'
import { constanciaDomicilioGuide as guide } from '../../utils/guideConstanciaDomicilio'
import { getGuide } from '../../utils/guides'

describe('constancia de domicilio', () => {
  it('todas las fuentes son normas en IMPO o fichas de gub.uy', () => {
    expect(CONSTANCIA_VERIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    for (const s of CONSTANCIA_SOURCES)
      expect(s.url).toMatch(/^https:\/\/www\.(impo\.com\.uy|gub\.uy)\//)
  })

  it('está en el catálogo, con una fila por vía y la vigencia del decreto', () => {
    expect(getGuide(guide.slug)).toBe(guide)
    expect(guide.sections[0]?.table?.rows).toHaveLength(VIAS_CONSTANCIA.length)
    expect(guide.description).toContain(`${CONSTANCIA_DIGITAL_DIAS} días`)
  })

  it('no le inventa una vigencia a la constancia policial', () => {
    expect(VIAS_CONSTANCIA.find(v => v.id === 'policial')?.vigencia).toContain('no publica')
  })

  it('recibe un enlace desde la guía de abrir una cuenta', () => {
    const links = getGuide('abrir-una-cuenta-bancaria-uruguay')!.sections.flatMap(
      s => s.links ?? []
    )
    expect(links.some(l => l.to === `/guias/${guide.slug}`)).toBe(true)
  })
})
