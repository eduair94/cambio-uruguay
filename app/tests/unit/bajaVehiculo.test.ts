import { describe, expect, it } from 'vitest'
import {
  BAJA_INTENDENCIAS,
  BAJA_VEHICULO_SOURCES,
  BAJA_VEHICULO_VERIFIED_AT,
  CHAPAS_2026,
  bajaPesos,
} from '../../utils/bajaVehiculo'
import { bajaVehiculoGuide as guide } from '../../utils/guideBajaVehiculo'
import { guides } from '../../utils/guides'

describe('guía de baja de un vehículo', () => {
  it('todas las fuentes son oficiales', () => {
    expect(BAJA_VEHICULO_VERIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    for (const source of BAJA_VEHICULO_SOURCES)
      expect(new URL(source.url).hostname).toMatch(/(^|\.)(gub\.uy|impo\.com\.uy)$/)
  })

  it('está en el catálogo, con una fila por intendencia enlazada a su ficha', () => {
    expect(guides.some(item => item.slug === guide.slug)).toBe(true)
    const table = guide.sections[0]!.table!
    expect(table.rows).toHaveLength(BAJA_INTENDENCIAS.length)
    for (const item of BAJA_INTENDENCIAS) expect(table.links?.[item.tramite]).toBe(item.url)
  })

  it('no inventa un plazo ni generaliza a los departamentos que no leímos', () => {
    const text = JSON.stringify(guide)
    expect(text).toContain('No encontramos un plazo publicado')
    expect(guide.sections[0]!.body).toContain('en las demás hay que consultar')
    expect(bajaPesos(CHAPAS_2026)).toBe('$ 3.304,83')
  })
})
