/**
 * Un rango desde/hasta dado vuelta se da vuelta en TODOS los directorios.
 *
 * 21/12/2026: `/api/cars?yearMin=2020&yearMax=2015` devolvía 0 autos (7.663 con el rango al
 * derecho), y lo mismo ventas por precio y cortadoras por precio, mientras alquileres, motos y
 * computadoras ya lo daban vuelta, cada uno con su copia de la regla.
 */
import { describe, expect, it } from 'vitest'
import { normalizeCarsQuery } from '~/utils/cars'
import { carPartsNormalizeQuery } from '~/utils/carPartsDirectory'
import { computerNormalizeQuery } from '~/utils/computadoras'
import { contenedorNormalize } from '~/utils/contenedores'
import { tecnologiaNormalizeQuery } from '~/utils/tecnologia'
import { DEPOSITO_RANGE_NAMES, depositoNormalize } from '~/utils/depositos'
import { cortacespedNormalizeQuery } from '~/utils/cortacesped'
import { solarEquipmentNormalize } from '~/utils/solarEquipment'
import { motoNormalizeQuery } from '~/utils/motos'
import { orderedRange } from '~/utils/orderedRange'
import { normalizePropertySalesQuery } from '~/utils/propertySales'
import { normalizeRentalQuery } from '~/utils/rentals'

describe('orderedRange', () => {
  it('swaps only a range that arrives inverted', () => {
    expect(orderedRange(2020, 2015)).toEqual([2015, 2020])
    expect(orderedRange(2015, 2020)).toEqual([2015, 2020])
    expect(orderedRange(5, 5)).toEqual([5, 5])
    expect(orderedRange(null, 3)).toEqual([null, 3])
    expect(orderedRange(3, null)).toEqual([3, null])
  })
})

describe('every directory orders its desde/hasta ranges', () => {
  it.each([
    [
      'autos: año',
      () => normalizeCarsQuery({ yearMin: '2020', yearMax: '2015' }),
      ['yearMin', 'yearMax'],
    ],
    [
      'autos: precio',
      () => normalizeCarsQuery({ priceMin: '30000', priceMax: '1000' }),
      ['priceMin', 'priceMax'],
    ],
    [
      'ventas: precio',
      () => normalizePropertySalesQuery({ minPrice: '300000', maxPrice: '100000' }),
      ['minPrice', 'maxPrice'],
    ],
    [
      'ventas: superficie',
      () => normalizePropertySalesQuery({ minArea: '200', maxArea: '50' }),
      ['minArea', 'maxArea'],
    ],
    [
      'cortadoras: precio',
      () => cortacespedNormalizeQuery({ precioMinUsd: '2000', precioMaxUsd: '100' }),
      ['precioMinUsd', 'precioMaxUsd'],
    ],
    [
      'tecnologia: precio',
      () => tecnologiaNormalizeQuery({ precioMin: '20000', precioMax: '1000' }, 'tablet'),
      ['precioMin', 'precioMax'],
    ],
    [
      'contenedores: precio',
      () => contenedorNormalize({ precioMinUsd: '2000', precioMaxUsd: '100' }),
      ['precioMinUsd', 'precioMaxUsd'],
    ],
    [
      'contenedores: superficie',
      () => contenedorNormalize({ m2Min: '60', m2Max: '15' }),
      ['m2Min', 'm2Max'],
    ],
    ...DEPOSITO_RANGE_NAMES.map(
      name =>
        [
          `depositos: ${name}`,
          () => depositoNormalize({ [`${name}Min`]: '60', [`${name}Max`]: '15' }),
          [`${name}Min`, `${name}Max`],
        ] as [string, () => object, [string, string]]
    ),
    [
      'equipos solares: precio',
      () => solarEquipmentNormalize({ precioMinUsd: '2000', precioMaxUsd: '100' }),
      ['precioMinUsd', 'precioMaxUsd'],
    ],
    [
      'repuestos: precio',
      () => carPartsNormalizeQuery({ precioMin: '2000', precioMax: '100' }),
      ['precioMin', 'precioMax'],
    ],
    [
      'motos: año',
      () => motoNormalizeQuery({ anioDesde: '2020', anioHasta: '2015' }),
      ['anioDesde', 'anioHasta'],
    ],
    [
      'alquileres: precio',
      () => normalizeRentalQuery({ priceMin: '50000', priceMax: '10000' }),
      ['priceMin', 'priceMax'],
    ],
    [
      'computadoras: precio',
      () => computerNormalizeQuery({ precioMinUsd: '900', precioMaxUsd: '200' }),
      ['precioMinUsd', 'precioMaxUsd'],
    ],
  ] as const)('%s', (_name, run, [minKey, maxKey]) => {
    const query = run() as unknown as Record<string, number | null>
    expect(query[minKey]).not.toBeNull()
    expect(query[minKey]!).toBeLessThan(query[maxKey]!)
  })
})
