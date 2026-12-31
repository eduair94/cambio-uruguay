import { describe, expect, it } from 'vitest'
import {
  isListingAlertKind,
  kindSupportsPriceDrops,
  listingAlertChips,
  listingAlertPath,
  normalizeListingAlertFilters,
  type ListingAlertKind,
} from '../../utils/listingAlerts'
import { computerDealNormalizeQuery, computerDealSearch } from '../../utils/computadoras'
import {
  RENTAL_ALERT_KINDS,
  RENTAL_ALERT_LIMIT,
  normalizeRentalAlertFilters,
  rentalAlertOfUrl,
  rentalAlertSearchUrl,
  rentalAlertSignature,
} from '../../utils/rentalAlerts'

const code = (fn: () => unknown) => {
  try {
    fn()
  } catch (error) {
    return (error as { code?: string }).code
  }
  return 'no-error'
}

describe('listing alert kinds', () => {
  it('knows the listing directories and keeps rental kinds apart', () => {
    expect(RENTAL_ALERT_KINDS).toEqual([
      'rental-search',
      'rental-opportunity',
      'car-search',
      'moto-search',
      'sale-search',
      'part-search',
      'computer-search',
      'pcpart-search',
      'home-search',
      'mobility-search',
      'mower-search',
      'solar-search',
      'container-search',
      'tech-search',
      'listing-watch',
      'lead-search',
    ])
    expect(isListingAlertKind('car-search')).toBe(true)
    expect(isListingAlertKind('rental-search')).toBe(false)
    expect(listingAlertPath('moto-search')).toBe('/motos-usadas-uruguay')
    expect(listingAlertPath('sale-search')).toBe('/venta-viviendas-uruguay')
    expect(kindSupportsPriceDrops('rental-opportunity')).toBe(false)
    expect(kindSupportsPriceDrops('rental-search')).toBe(true)
    expect(kindSupportsPriceDrops('car-search')).toBe(true)
    expect(RENTAL_ALERT_LIMIT).toBe(20)
  })
})

describe('car search filters', () => {
  it('keeps the search and drops presentation and age limits', () => {
    expect(
      normalizeRentalAlertFilters('car-search', {
        q: 'Xsara',
        brand: 'citroen',
        yearMin: '2010',
        sort: 'price_asc',
        page: '3',
        sinceDays: '7',
      })
    ).toEqual({ brand: 'citroen', q: 'Xsara', yearMin: '2010' })
  })
  it('rejects a value the directory would silently ignore and unknown keys', () => {
    expect(code(() => normalizeListingAlertFilters('car-search', { brand: 'Citroën!!' }))).toBe(
      'unsupported_filter'
    )
    expect(code(() => normalizeListingAlertFilters('car-search', { foo: '1' }))).toBe(
      'unsupported_filter'
    )
    expect(code(() => normalizeListingAlertFilters('car-search', { fuel: 'vapor' }))).toBe(
      'unsupported_filter'
    )
    expect(code(() => normalizeListingAlertFilters('car-search', 'brand=citroen'))).toBe(
      'invalid_alert'
    )
  })
  it('treats an explicit "off" switch as no filter', () => {
    expect(normalizeListingAlertFilters('car-search', { priceDrop: '0' })).toEqual({})
  })
  it('accepts thousands separators the way the page does', () => {
    expect(normalizeListingAlertFilters('car-search', { priceMax: '8.000' })).toEqual({
      priceMax: '8000',
    })
  })
})

describe('moto search filters', () => {
  it('orders a reversed year range like the page', () => {
    expect(
      normalizeListingAlertFilters('moto-search', {
        marca: 'honda',
        anioDesde: '2020',
        anioHasta: '2015',
      })
    ).toEqual({ anioDesde: '2015', anioHasta: '2020', marca: 'honda' })
  })
  it('rejects an unknown displacement band', () => {
    expect(code(() => normalizeListingAlertFilters('moto-search', { cilindrada: 'x' }))).toBe(
      'unsupported_filter'
    )
  })
})

describe('sale search filters', () => {
  it('drops recency, favourites and view, keeps the rest', () => {
    expect(
      normalizeListingAlertFilters('sale-search', {
        department: 'Montevideo',
        type: 'apartamento',
        bedrooms: '2',
        recent: '7',
        keys: 'infocasas-1',
        view: 'mapa',
      })
    ).toEqual({ bedrooms: '2', department: 'Montevideo', type: 'apartamento' })
  })
  it('treats defaults as no filter and maps the dueno alias', () => {
    expect(normalizeListingAlertFilters('sale-search', { type: 'all', currency: 'USD' })).toEqual(
      {}
    )
    expect(normalizeListingAlertFilters('sale-search', { dueno: '1' })).toEqual({ owner: '1' })
  })
  it('rejects an unknown amenity', () => {
    expect(code(() => normalizeListingAlertFilters('sale-search', { amenity: 'helipuerto' }))).toBe(
      'unsupported_filter'
    )
  })
})

describe('part search filters', () => {
  it('keeps the car and the piece, drops order and page', () => {
    expect(
      normalizeListingAlertFilters('part-search', {
        marca: 'fiat',
        modelo: 'fiat-uno,fiat-palio',
        anio: '2012',
        pieza: 'capot',
        orden: 'precio_asc',
        pagina: '3',
      })
    ).toEqual({ anio: '2012', marca: 'fiat', modelo: 'fiat-palio,fiat-uno', pieza: 'capot' })
  })
  it('rejects a filter the page would drop: the alert would follow every part instead', () => {
    const rejected = (filters: Record<string, unknown>) =>
      code(() => normalizeListingAlertFilters('part-search', filters))
    // A model without its brand, a piece outside the chosen system, a piece on a whole car.
    expect(rejected({ modelo: 'fiat-uno' })).toBe('unsupported_filter')
    expect(rejected({ sistema: 'motor', pieza: 'capot' })).toBe('unsupported_filter')
    expect(rejected({ tipo: 'vehiculos', pieza: 'capot' })).toBe('unsupported_filter')
    expect(rejected({ pieza: 'ala-delta' })).toBe('unsupported_filter')
    expect(rejected({ color: 'rojo' })).toBe('unsupported_filter')
  })
  it('names the car and the piece without repeating the brand', () => {
    expect(
      listingAlertChips(
        'part-search',
        { marca: 'fiat', modelo: 'fiat-uno', pieza: 'capot', estado: 'usado' },
        'es'
      )
    ).toEqual(['Fiat', 'Uno', 'Capot', 'Usados'])
  })
})

describe('the directories of things for sale', () => {
  const rejected = (kind: ListingAlertKind, filters: Record<string, unknown>) =>
    code(() => normalizeListingAlertFilters(kind, filters))

  it.each<[ListingAlertKind, Record<string, string>, string[]]>([
    [
      'computer-search',
      { tipo: 'notebook', gpu: 'rtx-3060', ramMin: '16', oportunidad: '1' },
      ['Sólo oportunidades'],
    ],
    ['pcpart-search', { pieza: 'gpu', estado: 'usado', buenas: '1' }, []],
    ['home-search', { categoria: 'heladera', condicion: 'usado', precioMax: '15000' }, []],
    [
      'mobility-search',
      { categoria: 'monopatin-electrico', condicion: 'usado' },
      ['Monopatines eléctricos'],
    ],
    ['mower-search', { tipo: 'tractor' }, []],
    ['solar-search', { tipo: 'panel' }, []],
    ['container-search', { ambito: 'casas' }, ['Casas contenedor']],
    [
      'tech-search',
      { categoria: 'consola', tipo: 'ps5', estado: 'usado', precioMax: '20000' },
      ['Consolas de videojuegos', 'PlayStation 5', 'Usadas'],
    ],
    [
      'tech-search',
      { categoria: 'monitor', pantalla: '27', hzMin: '144' },
      ['Monitores', '26 a 28 pulgadas'],
    ],
  ])(
    '%s keeps its filters, forgets the order and the page, and says them',
    (kind, filters, chips) => {
      const kept = normalizeListingAlertFilters(kind, {
        ...filters,
        orden: 'recientes',
        pagina: '2',
        page: '2',
        dias: '7',
      })
      expect(kept).toEqual(filters)
      // What is stored reads the same the next day: the alert is never «sin efecto» on its own.
      expect(normalizeListingAlertFilters(kind, kept)).toEqual(filters)
      const labels = listingAlertChips(kind, kept, 'es')
      expect(labels.length).toBeGreaterThanOrEqual(1)
      expect(labels).toEqual(expect.arrayContaining(chips))
    }
  )

  it('rejects a filter the page would drop instead of following more than was asked', () => {
    expect(rejected('computer-search', { ramMin: '17' })).toBe('unsupported_filter')
    expect(rejected('computer-search', { color: 'rojo' })).toBe('unsupported_filter')
    expect(rejected('pcpart-search', { pieza: 'turbina' })).toBe('unsupported_filter')
    expect(rejected('home-search', { categoria: 'submarino' })).toBe('unsupported_filter')
    expect(rejected('solar-search', { tipo: 'molino' })).toBe('unsupported_filter')
    // A console has no inches, and without its directory a search would mix the six.
    expect(rejected('tech-search', { categoria: 'consola', pantalla: '27' })).toBe(
      'unsupported_filter'
    )
    expect(rejected('tech-search', { estado: 'usado' })).toBe('unsupported_filter')
  })
  it('does not follow doubtful prices, nor scooters and bikes together', () => {
    expect(rejected('home-search', { precio: 'dudoso' })).toBe('unsupported_filter')
    expect(rejected('mobility-search', {})).toBe('unsupported_filter')
    expect(rejected('mobility-search', { condicion: 'usado' })).toBe('unsupported_filter')
  })
  it('opens the page of the category or the scope, without repeating it in the address', () => {
    const url = (kind: ListingAlertKind, filters: Record<string, string>) =>
      rentalAlertSearchUrl({ kind, filters })
    expect(url('mobility-search', { categoria: 'bicicleta-electrica', condicion: 'usado' })).toBe(
      '/bicicletas-electricas-uruguay?condicion=usado'
    )
    expect(url('mobility-search', { categoria: 'monopatin-electrico' })).toBe(
      '/monopatines-electricos-uruguay'
    )
    expect(listingAlertPath('container-search', { ambito: 'casas' })).not.toBe(
      listingAlertPath('container-search', { ambito: 'contenedores' })
    )
    expect(url('container-search', { ambito: 'casas' })).not.toContain('?')
    expect(url('tech-search', { categoria: 'tablet', marca: 'samsung' })).toBe(
      '/tablets-uruguay?marca=samsung'
    )
    expect(url('computer-search', { gpu: 'rtx-3060' })).toBe(
      '/computadoras-usadas-uruguay?gpu=rtx-3060'
    )
  })
  it('stores which container page was followed even when nobody says it', () => {
    expect(normalizeListingAlertFilters('container-search', {})).toEqual({ ambito: 'contenedores' })
  })
  it('follows the computer opportunities as a search of the directory', () => {
    const search = (raw: Record<string, string>) =>
      normalizeListingAlertFilters(
        'computer-search',
        computerDealSearch(computerDealNormalizeQuery(raw))
      )
    // Without a type the opportunities page shows computers and parts; the directory, computers.
    expect(search({})).toEqual({ oportunidad: '1', tipo: 'todos' })
    expect(search({ tipo: 'computadoras', orden: 'precio' })).toEqual({ oportunidad: '1' })
    expect(search({ tipo: 'gpu', evidencia: 'solida', precioMaxUsd: '300' })).toEqual({
      evidencia: 'solida',
      oportunidad: '1',
      precioMaxUsd: '300',
      tipo: 'gpu',
    })
  })
})

describe('listing alert links and identity', () => {
  it('opens the localized directory with the stored filters', () => {
    expect(
      rentalAlertSearchUrl({ kind: 'car-search', filters: { brand: 'citroen' }, locale: 'en' })
    ).toBe('/en/autos-usados-uruguay?brand=citroen')
    expect(rentalAlertSearchUrl({ kind: 'sale-search', filters: {} })).toBe(
      '/venta-viviendas-uruguay'
    )
  })
  it('has one signature for the same search written in another order', () => {
    const a = normalizeRentalAlertFilters('car-search', { yearMin: '2010', brand: 'citroen' })
    const b = normalizeRentalAlertFilters('car-search', { brand: 'citroen', yearMin: '2010' })
    expect(rentalAlertSignature('car-search', a)).toBe(rentalAlertSignature('car-search', b))
  })
})

describe('listing alert summaries', () => {
  it('describes a car search with the directory chips', () => {
    expect(
      listingAlertChips('car-search', { brand: 'citroen', yearMin: '2010', priceMax: '8000' }, 'es')
    ).toEqual(['Citroen', 'Desde 2010', 'Hasta US$ 8.000'])
  })
  it('describes a moto search with the directory chips', () => {
    expect(listingAlertChips('moto-search', { cilindrada: 'hasta-125' }, 'es')).toEqual([
      'Hasta 125 cc',
    ])
  })
  it('describes a sale search in the subscriber language', () => {
    const es = listingAlertChips('sale-search', { department: 'Montevideo', parking: '1' }, 'es')
    const en = listingAlertChips('sale-search', { department: 'Montevideo', parking: '1' }, 'en')
    expect(es).toHaveLength(2)
    expect(es[0]).toContain('Montevideo')
    expect(en[0]).toContain('Montevideo')
    expect(en[1]).not.toBe(es[1])
    expect(listingAlertChips('sale-search', { rentDeal: '1' }, 'es')).toEqual([
      'Oportunidades para alquilar',
    ])
  })
  it('returns nothing for an unfiltered search', () => {
    expect(listingAlertChips('car-search', {}, 'es')).toEqual([])
  })
})

describe('an alert from the address of a page', () => {
  it('reads back the address of every kind that is a search', () => {
    const samples: [string, Record<string, string>][] = [
      ['rental-search', { department: 'Montevideo', bedrooms: '2' }],
      ['rental-opportunity', { department: 'Montevideo' }],
      ['car-search', { brand: 'fiat' }],
      ['moto-search', {}],
      ['sale-search', { department: 'Maldonado' }],
      ['part-search', {}],
      ['computer-search', {}],
      ['pcpart-search', {}],
      ['home-search', {}],
      ['mobility-search', { categoria: 'bicicleta-electrica' }],
      ['mower-search', {}],
      ['solar-search', {}],
      ['container-search', { ambito: 'casas' }],
      ['tech-search', { categoria: 'tablet' }],
    ]
    expect(samples.map(([kind]) => kind)).toEqual(
      RENTAL_ALERT_KINDS.filter(kind => kind !== 'listing-watch' && kind !== 'lead-search')
    )
    for (const [kind, asked] of samples) {
      const filters = normalizeRentalAlertFilters(kind as ListingAlertKind, asked)
      const path = rentalAlertSearchUrl({ kind: kind as ListingAlertKind, filters, locale: 'en' })
      const read = rentalAlertOfUrl(`https://cambio-uruguay.com${path}`)
      expect(read?.kind, kind).toBe(kind)
      expect(normalizeRentalAlertFilters(read!.kind, read!.filters), kind).toEqual(filters)
    }
  })

  it('takes nothing from other pages or other sites', () => {
    for (const url of [
      'https://cambio-uruguay.com/guias',
      'https://evil.com/alquileres-uruguay',
      'https://cambio-uruguay.com/oportunidades-inmobiliarias-uruguay?operation=sale',
      'https://cambio-uruguay.com/contactos-autos-uruguay',
      // The same filter twice: following only one of them would be another search.
      'https://cambio-uruguay.com/alquileres-uruguay?department=Montevideo&department=Salto',
      '',
      null,
    ])
      expect(rentalAlertOfUrl(url), String(url)).toBeNull()
  })
})
