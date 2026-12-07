import { describe, expect, it } from 'vitest'
import { serviciosEnLineaDgiGuide as guide } from '../../utils/guideServiciosEnLineaDgi'
import { guides } from '../../utils/guides'
import {
  DGI_KEY,
  DGI_ONLINE_IDENTITIES,
  DGI_ONLINE_SOURCES,
  DGI_ONLINE_VERIFIED_AT,
} from '../../utils/serviciosEnLineaDgi'

describe('servicios en línea de la DGI', () => {
  it('las cuatro identidades de la DGI, y sólo la cédula electrónica sin verificación presencial', () => {
    expect(DGI_ONLINE_IDENTITIES).toHaveLength(4)
    expect(DGI_ONLINE_IDENTITIES.filter(i => !i.presential).map(i => i.name)).toEqual([
      'Cédula de identidad electrónica',
    ])
  })

  it('cada fuente es de la DGI en gub.uy y la fecha es ISO', () => {
    expect(DGI_ONLINE_VERIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    for (const s of DGI_ONLINE_SOURCES)
      expect(s.url).toMatch(/^https:\/\/www\.gub\.uy\/direccion-general-impositiva\//)
  })

  it('la guía está en el catálogo y publica los datos del catálogo', () => {
    expect(guides.some(g => g.slug === guide.slug)).toBe(true)
    const text = JSON.stringify(guide)
    expect(text).toContain(`hasta ${DGI_KEY.maxAtAgents} claves`)
    for (const i of DGI_ONLINE_IDENTITIES) expect(text).toContain(i.name)
    expect(text).not.toMatch(/Generar Clave Web/i)
  })
})
