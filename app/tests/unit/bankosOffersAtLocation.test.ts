// La página de un local lista los emisores que descuentan EN ESE LOCAL, no los de la marca: un par
// limitado a otros locales (oferta por sucursal o ficha oficial del emisor que no lo incluye) no
// cuenta. Sin ningún emisor, la ruta devuelve 404.
import { describe, expect, it } from 'vitest'
import { bankosCatalogIndex, offersAtLocation } from '../../server/utils/bankosCatalogIndex'

function catalog() {
  return {
    brands: { moby: { brandId: 'moby', name: 'Moby Dick', categories: ['Restaurantes'] } },
    locations: {
      'moby-pde': {
        locationId: 'moby-pde',
        brandId: 'moby',
        location: { coordinates: [-54.95, -34.96] },
      },
      'moby-mvd': {
        locationId: 'moby-mvd',
        brandId: 'moby',
        location: { coordinates: [-56.16, -34.91] },
      },
    },
    bankBrands: {
      itau: {
        moby: {
          creditDescription: '20% con crédito',
          debitDescription: null,
          hasCredit: true,
          hasDebit: false,
          availableDays: null,
        },
      },
      clubelpais: {
        moby: {
          creditDescription: null,
          debitDescription: '15% con la tarjeta',
          hasCredit: false,
          hasDebit: true,
          availableDays: null,
          onlyLocationIds: ['moby-mvd'],
        },
      },
    },
    brandLocations: { moby: ['moby-pde', 'moby-mvd'] },
  }
}

describe('offersAtLocation', () => {
  it('un emisor limitado a otro local no aparece en éste', () => {
    const index = bankosCatalogIndex(catalog())
    expect(offersAtLocation(index, 'moby', 'moby-pde').map(o => o.bankId)).toEqual(['itau'])
    expect(
      offersAtLocation(index, 'moby', 'moby-mvd')
        .map(o => o.bankId)
        .sort()
    ).toEqual(['clubelpais', 'itau'])
  })

  it('un alcance vacío no vale en ningún local', () => {
    const data = catalog()
    data.bankBrands.clubelpais.moby.onlyLocationIds = []
    const index = bankosCatalogIndex(data)
    expect(offersAtLocation(index, 'moby', 'moby-mvd').map(o => o.bankId)).toEqual(['itau'])
  })
})
