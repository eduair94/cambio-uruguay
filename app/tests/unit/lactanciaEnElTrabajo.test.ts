import { describe, expect, it } from 'vitest'
import { lactanciaEnElTrabajoGuide as guide } from '../../utils/guideLactanciaEnElTrabajo'
import { guides } from '../../utils/guides'
import {
  CASOS_LACTANCIA,
  LACTANCIA_SOURCES,
  LACTANCIA_VERIFIED_AT,
  PAUSA_MINUTOS,
  SALA_DESDE_EMPLEADOS,
  SALA_DESDE_MUJERES,
} from '../../utils/lactanciaEnElTrabajo'

describe('lactancia en el trabajo', () => {
  it('las fuentes son las normas en IMPO y las fichas del MTSS y la ONSC', () => {
    expect(LACTANCIA_VERIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    for (const s of LACTANCIA_SOURCES)
      expect(s.url).toMatch(/^https:\/\/www\.(impo\.com\.uy|gub\.uy)\//)
  })

  it('la guía está en el catálogo y publica las pausas y los umbrales de la sala', () => {
    expect(guides.some(g => g.slug === guide.slug)).toBe(true)
    expect(guide.description).toContain(`${PAUSA_MINUTOS} minutos`)
    expect(guide.description).toContain(`${SALA_DESDE_MUJERES} mujeres o ${SALA_DESDE_EMPLEADOS}`)
    expect(guide.sections[0]?.table?.rows).toHaveLength(CASOS_LACTANCIA.length)
  })
})
