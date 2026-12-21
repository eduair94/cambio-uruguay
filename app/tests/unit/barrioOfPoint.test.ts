import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { barrioOfPoint, ringsOfPath } from '~/utils/barrioOfPoint'
import { matchesSearch, placeSearchText, searchHaystack, searchTokens } from '~/utils/bankosSearch'

describe('barrioOfPoint', () => {
  it('ubica puntos conocidos en su barrio INE', () => {
    // Comparado con los polígonos completos de classes/propertyzones/sources/ine2011.json: 3.192 de
    // los 3.219 locales de Montevideo del catálogo dan el mismo barrio (21/12/2026).
    expect(barrioOfPoint(-56.1663, -34.8943)).toBe('Tres Cruces') // terminal
    expect(barrioOfPoint(-56.149, -34.9175)).toBe('Pocitos') // la rambla en Kibón
    expect(barrioOfPoint(-56.1527, -34.9203)).toBe('Punta Carretas') // Villa Biarritz
    expect(barrioOfPoint(-56.2047, -34.9067)).toBe('Ciudad Vieja') // Plaza Matriz
    expect(barrioOfPoint(-56.0585, -34.8851)).toBe('Carrasco') // Portones
    expect(barrioOfPoint(-56.1528, -34.8946)).toBe('Parque Batlle, Villa Dolores') // Estadio
    expect(barrioOfPoint(-56.2575, -34.8865)).toBe('Cerro')
  })

  it('fuera de Montevideo, en el mar o sin coordenada no inventa un barrio', () => {
    expect(barrioOfPoint(-58.3816, -34.6037)).toBeNull() // Buenos Aires
    expect(barrioOfPoint(-54.95, -34.9)).toBeNull() // Maldonado
    expect(barrioOfPoint(-56.15, -34.95)).toBeNull() // el Río de la Plata
    expect(barrioOfPoint(0, 0)).toBeNull() // una marca sin local
    expect(barrioOfPoint(Number.NaN, -34.9)).toBeNull()
  })

  it('lee cada anillo de un trazo con varios', () => {
    const rings = ringsOfPath('M0 0L10 0L10 10Z M20 20L30 20L30 30Z')
    expect(rings).toHaveLength(2)
    expect(rings[1]).toMatchObject({ minX: 20, maxX: 30, minY: 20, maxY: 30 })
  })

  it('con el barrio, «farmacia pocitos» encuentra la farmacia de Pocitos', () => {
    // Daba 0: ningún local dice su barrio (21/12/2026).
    const hay = (lng: number, lat: number) =>
      searchHaystack(['Farmacia San Roque', 'Farmacias', 'Montevideo', barrioOfPoint(lng, lat)])
    expect(matchesSearch(hay(-56.149, -34.9175), searchTokens('farmacia pocitos'))).toBe(true)
    expect(matchesSearch(hay(-56.2047, -34.9067), searchTokens('farmacia pocitos'))).toBe(false)
    expect(matchesSearch(hay(-56.1528, -34.8946), searchTokens('villa dolores'))).toBe(true)
  })

  it('un barrio no responde a un sinónimo', () => {
    // «super» lleva a «mercado»: los 90 locales del barrio Mercado Modelo no son supermercados.
    expect(placeSearchText('Mercado Modelo, Bolívar')).toBe('modelo bolivar')
    expect(
      matchesSearch(
        searchHaystack(['Óptica Florida', 'Ópticas', 'modelo bolivar']),
        searchTokens('super')
      )
    ).toBe(false)
    expect(placeSearchText('Pocitos')).toBe('pocitos')
    expect(placeSearchText(null)).toBeNull()
  })

  it('la página lo suma al texto buscable de cada local', () => {
    const page = readFileSync(
      resolve(__dirname, '../../pages/descuentos-con-tarjeta-uruguay/index.vue'),
      'utf8'
    )
    expect(page).toContain("import('~/utils/barrioOfPoint')")
    expect(page).toContain('placeSearchText(barrioOf.value?.(it.lng, it.lat))')
    // Perezoso: nunca en el bundle de la página.
    expect(page).not.toMatch(/^import .*barrioOfPoint/m)
  })
})
