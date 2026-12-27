import { describe, expect, it } from 'vitest'
// En la suite del APP a propósito: el app puede importar la raíz, la raíz no puede cargar app/. El job
// guarda claves de servicio y la página les pone nombre: si divergen, un filtro queda sin nadie.
import { RUBROS } from '../../../classes/negocios/rubros'
import { NEGOCIO_RUBROS, negocioPlural } from '../../utils/negociosRubros'

describe('los rubros de la página son los del job', () => {
  it('mismas claves, en el mismo orden', () => {
    expect(NEGOCIO_RUBROS.map(rubro => rubro.key)).toEqual(RUBROS.map(rubro => rubro.key))
  })

  it.each(RUBROS.map(rubro => [rubro.key, rubro] as const))(
    '%s: mismos servicios, orden y nombres',
    (key, rubro) => {
      const own = NEGOCIO_RUBROS.find(item => item.key === key)!
      expect(own.services).toEqual(
        rubro.services.map(service => ({ key: service.key, label: service.label }))
      )
      // Un rubro muestra precios si el job acepta el precio de alguno de sus servicios.
      expect(own.prices).toBe(rubro.services.some(service => service.band !== null))
    }
  )

  it('cada uno tiene su nombre, su ícono y su tipo', () => {
    for (const rubro of NEGOCIO_RUBROS) {
      expect(rubro.icon).toMatch(/^mdi-[a-z0-9-]+$/)
      expect(rubro.schemaType).toMatch(/^[A-Z][A-Za-z]+$/)
      expect(negocioPlural(rubro)).not.toBe(rubro.singular)
    }
    expect(new Set(NEGOCIO_RUBROS.map(rubro => rubro.icon)).size).toBe(NEGOCIO_RUBROS.length)
  })
})
