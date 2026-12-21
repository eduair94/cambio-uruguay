// La página de UN local de /descuentos-con-tarjeta-uruguay: siempre hay forma de abrir el comercio en
// Google Maps (la ficha exacta si la fuente la trae, si no una búsqueda en ese punto), y lo que se
// publica del lugar (opiniones, horario, sitio, ficha oficial del emisor) pasa por una revisión
// campo por campo porque viene de la base.
import { describe, expect, it } from 'vitest'
import {
  brandLocationsLine,
  buildLocationPlace,
  googleMapsSearchUrl,
} from '../../utils/bankosLocationPlace'

const ALMA = { name: 'Alma Boutique', lat: -34.9239773, lng: -56.1587194 }

describe('buildLocationPlace', () => {
  it('con la ficha del local en la fuente, el botón abre esa ficha', () => {
    const place = buildLocationPlace({
      ...ALMA,
      point: { mapsUrl: 'https://maps.google.com/?cid=16670428841178598340' },
    })
    expect(place.mapsUrl).toBe('https://maps.google.com/?cid=16670428841178598340')
    expect(place.mapsKind).toBe('listing')
  })

  it('sin ficha (o con un enlace que no es de Google), busca el nombre en el punto del local', () => {
    const expected = 'https://www.google.com/maps/search/Alma%20Boutique/@-34.923977,-56.158719,17z'
    expect(buildLocationPlace({ ...ALMA, point: {} })).toMatchObject({
      mapsUrl: expected,
      mapsKind: 'search',
    })
    expect(
      buildLocationPlace({ ...ALMA, point: { mapsUrl: 'http://maps.google.com/?cid=1' } }).mapsUrl
    ).toBe(expected)
    expect(
      buildLocationPlace({ ...ALMA, point: { mapsUrl: 'https://evil.example/maps' } }).mapsKind
    ).toBe('search')
    expect(googleMapsSearchUrl('  ', -34.9, -56.1)).toContain('/search/comercio/')
  })

  it('las opiniones se publican sólo con nota de 0 a 5 y alguna reseña', () => {
    const reviews = (raw: unknown) =>
      buildLocationPlace({ ...ALMA, point: { reviews: raw } }).reviews
    expect(reviews({ rating: 4.4, count: 120 })).toEqual({ rating: 4.4, count: 120 })
    expect(reviews({ rating: 4.4, count: 0 })).toBeNull()
    expect(reviews({ rating: 7, count: 10 })).toBeNull()
    expect(reviews({ rating: 4.4, count: 2.5 })).toBeNull()
    expect(reviews(null)).toBeNull()
  })

  it('horario, sitio e Instagram: texto recortado y sólo enlaces seguros', () => {
    const place = buildLocationPlace({
      ...ALMA,
      point: { hours: '  Lun a Sáb 10:00 a 22:00  ' },
      brand: {
        website: 'javascript:alert(1)',
        instagram: '@almaboutique',
        description: ' Tienda de ropa ',
      },
    })
    expect(place.hours).toBe('Lun a Sáb 10:00 a 22:00')
    expect(place.website).toBeNull()
    expect(place.instagram).toBe('https://www.instagram.com/almaboutique/')
    expect(place.description).toBe('Tienda de ropa')
  })

  it('la ficha oficial del emisor sale con el nombre del emisor como lo muestra el sitio', () => {
    const place = buildLocationPlace({
      ...ALMA,
      point: {},
      brand: {
        officialListings: [
          {
            bankId: 'elpais',
            url: 'https://www.clubelpais.com.uy/comercio/alma-boutique/',
            places: ['Punta Carretas Shopping Nivel II, Montevideo'],
            chainWide: false,
            phone: '2711 7029',
          },
        ],
      },
    })
    expect(place.official).toEqual([
      {
        bankId: 'clubelpais',
        bankName: 'Club El País',
        url: 'https://www.clubelpais.com.uy/comercio/alma-boutique/',
        places: ['Punta Carretas Shopping Nivel II, Montevideo'],
        placeCount: 1,
        departments: [],
        chainWide: false,
        phone: '2711 7029',
      },
    ])
    expect(place.publishedBy).toBeNull()
  })

  it('un local que agregó la ficha oficial dice qué emisor lo publica', () => {
    const place = buildLocationPlace({
      ...ALMA,
      point: { official: { bankId: 'bbva', url: 'https://www.bbva.com.uy/x.html' } },
      brand: null,
    })
    expect(place.publishedBy).toEqual({ bankName: 'BBVA', url: 'https://www.bbva.com.uy/x.html' })
  })
})

describe('brandLocationsLine: cuántos locales tiene la marca', () => {
  it('con un solo local no dice «Uno de el único local»', () => {
    const line = brandLocationsLine(1, 'Farmacia Mafelugus')
    expect(line).toBe(
      'Es el único local de Farmacia Mafelugus en el mapa de descuentos con tarjeta.'
    )
    expect(line).not.toMatch(/Uno de el/)
  })

  it('con varios, los cuenta', () => {
    expect(brandLocationsLine(3, 'Damen')).toBe(
      'Uno de los 3 locales de Damen en el mapa de descuentos con tarjeta.'
    )
    expect(brandLocationsLine(1200, 'BROU')).toContain('Uno de los 1.200 locales')
  })
})
