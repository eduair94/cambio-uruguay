import { describe, expect, it } from 'vitest'
import raw from '../../server/data/bpsPaymentPlaces.json'
import { bpsPlaceMapUrl, bpsPlaceOptions, bpsPlaces } from '../../utils/bpsPaymentPlaces'

const document = {
  listedOn: raw.listedOn,
  places: (raw.places as [string, string, string, string][]).map(
    ([department, area, network, address]) => ({ department, area, network, address })
  ),
}
const found = (lugar: unknown) => bpsPlaces(document, lugar).places

describe('los locales de pago del BPS', () => {
  it('cada fila de las dos listas quedó entera: una fila corrida mezclaba dos locales', () => {
    expect(document.places).toHaveLength(1043)
    expect(new Set(document.places.map(place => place.department)).size).toBe(19)
    expect([...new Set(document.places.map(place => place.network))].sort()).toEqual([
      'Abitab',
      'Anda',
      'El Dorado',
      'Redpagos',
    ])
    for (const place of document.places) {
      expect(Object.values(place).every(text => text.trim() === text && text)).toBeTruthy()
      expect(place.address.length).toBeLessThan(110)
    }
  })

  it('sin un lugar pedido dice cuántos hay y ninguna dirección', () => {
    const { total, departments, places } = bpsPlaces(document, undefined)
    expect(places).toEqual([])
    expect(departments.reduce((sum, one) => sum + one.total, 0)).toBe(total)
    for (const { total: whole, areas } of departments) {
      expect(areas.reduce((sum, one) => sum + one.total, 0)).toBe(whole)
    }
  })

  it('encuentra por departamento, por lugar o por los dos, sin mirar tildes ni mayúsculas', () => {
    expect(found('paysandu').every(place => place.department === 'Paysandú')).toBe(true)
    expect(found('PANDO').every(place => place.area === 'Pando')).toBe(true)
    expect(found('PANDO').length).toBeGreaterThan(5)
    // El mismo nombre en dos departamentos.
    expect(new Set(found('Cerro Chato').map(place => place.department)).size).toBe(2)
    expect(new Set(found('Durazno|Cerro Chato').map(place => place.department)).size).toBe(1)
    expect(found('no existe')).toEqual([])
  })

  it('dos lugares suman, y uno adentro del otro no repite', () => {
    expect(found('Pando,Chuy')).toHaveLength(found('Pando').length + found('Chuy').length)
    expect(found('Rocha|Chuy,Rocha')).toHaveLength(found('Rocha').length)
  })

  it('cada opción del buscador trae tantos locales como dice', () => {
    for (const { title, value } of bpsPlaceOptions(bpsPlaces(document, '').departments)) {
      expect(title).toContain(`(${found(value).length})`)
    }
  })

  it('elegir muchos lugares no pierde ninguno', () => {
    const { departments, total } = bpsPlaces(document, '')
    const areas = bpsPlaceOptions(departments).filter(option => option.value.includes('|'))
    expect(found(areas.map(option => option.value).join(','))).toHaveLength(total)
  })

  it('miles de nombres en un pedido no recorren la lista por cada uno', () => {
    // Recorriéndola, 12.000 letras de «a,» trababan el servidor 8 s (2027-01-01).
    const names = Array.from({ length: 2_600 }, (_, n) => n.toString(36)).join(',')
    const start = performance.now()
    expect(found(names)).toEqual([])
    expect(found('a,'.repeat(6_000))).toEqual([])
    expect(performance.now() - start).toBeLessThan(500)
  })

  it('una dirección no termina en el teléfono que trae la lista', () => {
    const ends = document.places.filter(place => /(?:\d[ .-]?){7,}$/.test(place.address))
    expect(ends).toEqual([])
  })

  it('el enlace al mapa lleva la red, la dirección y el lugar', () => {
    const url = new URL(bpsPlaceMapUrl(found('Chuy')[0]!))
    expect(url.searchParams.get('query')).toMatch(
      /^(Abitab|Redpagos|Anda) .+, Chuy, Rocha, Uruguay$/
    )
  })
})
