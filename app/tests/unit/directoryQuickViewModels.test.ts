/**
 * La vista rápida de cada catálogo con modo repaso (docs/app/MODO_REPASO.md) sale de un modelo
 * puro: lo que dice la tarjeta, con nombre en cada dato. Acá se fija lo que un modelo nunca puede
 * perder (lo que el aviso declara arriba, el enlace al aviso original, la ficha cuando existe) y lo
 * que se guarda al marcar un aviso.
 */
import { describe, expect, it } from 'vitest'
import type { ComputerPublicListing } from '~/utils/computadorasPublic'
import { computerListingMark, computerQuickView } from '~/utils/computerQuickView'
import type { CortacespedPublicListing } from '~/utils/cortacesped'
import { cortacespedListingMark, cortacespedQuickView } from '~/utils/cortacespedQuickView'
import { quickFacts } from '~/utils/directoryQuickView'
import { motoListingMark, motoQuickView } from '~/utils/motoQuickView'
import type { MotoPublicListing } from '~/utils/motosPublic'
import { propertySaleQuickView } from '~/utils/propertySaleQuickView'
import type { PropertySaleSummary } from '~/utils/propertySales'

const factOf = (facts: { label: string; value: string }[], label: string) =>
  facts.find(fact => fact.label === label)?.value

describe('quickFacts', () => {
  it('saca los datos vacíos y escribe los demás', () => {
    expect(
      quickFacts([
        ['Año', 2020],
        ['Color', null],
        ['Motor', undefined],
        ['Único dueño', false],
        ['Caja', ''],
        ['Garaje', 0],
      ])
    ).toEqual([
      { label: 'Año', value: '2020' },
      { label: 'Garaje', value: '0' },
    ])
  })
})

const moto = (over: Partial<MotoPublicListing> = {}) =>
  ({
    key: 'ml-1',
    source: 'mercadolibre',
    sourceName: 'Mercado Libre',
    brand: 'Yumbo',
    model: 'GS',
    title: 'Yumbo GS 125 2020 impecable',
    year: 2020,
    km: 12_000,
    price: 95_000,
    currency: 'UYU',
    priceUsd: 2_300,
    priceConverted: true,
    currencyInferred: false,
    displacement: 125,
    displacementBasis: 'title',
    type: 'calle',
    fuel: 'nafta',
    department: 'Montevideo',
    neighborhood: null,
    picture: 'https://http2.mlstatic.com/a.jpg',
    pictures: ['https://http2.mlstatic.com/a.jpg', 'https://http2.mlstatic.com/b.jpg'],
    permalink: 'https://moto.mercadolibre.com.uy/MLU-1',
    firstSeen: '2026-09-10',
    priceDrop: null,
    flags: [],
    ...over,
  }) as MotoPublicListing

describe('motoQuickView', () => {
  it('trae la galería entera, la ficha y el aviso original', () => {
    const view = motoQuickView(moto(), '/motos-usadas-uruguay/aviso/ml-1')
    expect(view.pictures).toHaveLength(2)
    expect(view.detailTo).toBe('/motos-usadas-uruguay/aviso/ml-1')
    expect(view.externalHref).toBe('https://moto.mercadolibre.com.uy/MLU-1')
    expect(view.externalLabel).toBe('Ver en Mercado Libre')
    expect(factOf(view.facts, 'Año')).toBe('2020')
  })

  it('un enlace que no es de una fuente conocida no se ofrece', () => {
    expect(
      motoQuickView(moto({ permalink: 'https://example.com/x' }), '/x').externalHref
    ).toBeNull()
  })

  it('sin galería usa la portada, y sin foto, el ícono de moto', () => {
    expect(motoQuickView(moto({ pictures: undefined }), '/x').pictures).toEqual([
      'https://http2.mlstatic.com/a.jpg',
    ])
    const bare = motoQuickView(moto({ pictures: undefined, picture: null }), '/x')
    expect(bare.pictures).toEqual([])
    expect(bare.noPhotoIcon).toBe('mdi-motorbike')
  })

  it('la moneda deducida se dice arriba del precio', () => {
    const view = motoQuickView(moto({ currencyInferred: true }), '/x')
    expect(view.notices?.map(notice => notice.type)).toContain('info')
  })

  it('la marca guarda nombre, precio, foto y año · km', () => {
    const mark = motoListingMark(moto())
    expect(mark.key).toBe('ml-1')
    expect(mark.picture).toBe('https://http2.mlstatic.com/a.jpg')
    expect(mark.meta.startsWith('2020 · ')).toBe(true)
    expect(mark.href).toBeUndefined()
  })
})

const computer = (over: Partial<ComputerPublicListing> = {}) =>
  ({
    slug: 'fb-1',
    source: 'facebook',
    url: 'https://www.facebook.com/marketplace/item/1/',
    title: 'PC Gamer i5 12400F + RTX 3060',
    image: null,
    kind: 'desktop',
    kindGroup: 'computer',
    price: 23_900,
    currency: 'UYU',
    priceUsd: 598,
    priceUyu: 23_900,
    currencyInferred: false,
    department: 'Montevideo',
    city: 'Montevideo',
    condition: 'good',
    brand: null,
    cpu: null,
    gpu: null,
    ramGb: null,
    storage: [],
    screenInches: null,
    psuWatts: null,
    includes: { monitor: false, monitorInches: null, peripherals: false },
    faults: [],
    valuation: null,
    comparables: null,
    firstSeen: '2026-11-20',
    lastSeen: '2026-11-24',
    ...over,
  }) as unknown as ComputerPublicListing

describe('computerQuickView', () => {
  it('lleva a la ficha y al aviso de Facebook', () => {
    const view = computerQuickView(computer(), '/computadoras-usadas-uruguay/aviso/fb-1')
    expect(view.detailTo).toBe('/computadoras-usadas-uruguay/aviso/fb-1')
    expect(view.externalHref).toBe('https://www.facebook.com/marketplace/item/1/')
    expect(view.pictures).toEqual([])
    expect(factOf(view.facts, 'Dónde')).toBeTruthy()
  })

  it('la moneda deducida va arriba del precio', () => {
    const view = computerQuickView(computer({ currencyInferred: true }), '/x')
    expect(view.notices?.some(notice => notice.text.includes('dólares'))).toBe(true)
  })

  it('la marca guarda la clave del aviso (slug)', () => {
    const mark = computerListingMark(computer())
    expect(mark.key).toBe('fb-1')
    expect(mark.title).toBe('PC Gamer i5 12400F + RTX 3060')
  })
})

const mower = (over: Partial<CortacespedPublicListing> = {}) =>
  ({
    listingId: 'ml-MLU9',
    kind: 'cortadora',
    variant: 'nafta',
    variantLabel: 'Cortadora a nafta',
    condition: 'new',
    source: 'mercadolibre',
    sellerName: 'Tienda',
    officialStore: false,
    brand: 'Gamma',
    title: 'Cortadora de césped Gamma 4 HP',
    url: 'https://articulo.mercadolibre.com.uy/MLU-9',
    image: 'https://http2.mlstatic.com/c.jpg',
    price: 9_990,
    currency: 'UYU',
    priceUyu: 9_990,
    priceUsd: 250,
    listPrice: 12_990,
    discountPct: 23,
    location: null,
    department: 'Canelones',
    freeShipping: true,
    motor: 'nafta',
    hp: 4,
    cc: null,
    watts: null,
    volts: null,
    cutCm: 46,
    collector: true,
    selfPropelled: false,
    mulching: false,
    electricStart: false,
    zeroTurn: false,
    engineBrand: null,
    ...over,
  }) as CortacespedPublicListing

describe('cortacespedQuickView', () => {
  it('sin ficha propia: el botón principal es el aviso original', () => {
    const view = cortacespedQuickView(mower())
    expect(view.detailTo).toBeNull()
    expect(view.externalHref).toBe('https://articulo.mercadolibre.com.uy/MLU-9')
    expect(view.externalLabel).toBe('Ver en Mercado Libre')
    expect(view.downloadable).toBe(false)
  })

  it('dice el precio de antes, el envío y lo que declara el aviso', () => {
    const view = cortacespedQuickView(mower())
    expect(view.priceNote).toContain('23 % menos')
    expect(factOf(view.facts, 'Envío')).toBe('Gratis')
    expect(factOf(view.facts, 'Lo que dice el aviso')).toContain('Corte 46 cm')
  })

  it('sin foto, el ícono de su tipo', () => {
    expect(cortacespedQuickView(mower({ image: null, kind: 'robot' })).noPhotoIcon).toBe(
      'mdi-robot-mower-outline'
    )
  })

  it('la marca lleva al aviso original, porque no hay ficha', () => {
    const mark = cortacespedListingMark(mower())
    expect(mark.key).toBe('ml-MLU9')
    expect(mark.href).toBe('https://articulo.mercadolibre.com.uy/MLU-9')
  })
})

const sale = (over: Partial<PropertySaleSummary> = {}) =>
  ({
    key: 'infocasas-1',
    source: 'infocasas',
    url: 'https://www.infocasas.com.uy/1',
    title: 'Apartamento en Pocitos',
    neighborhood: 'Pocitos',
    locality: null,
    department: 'Montevideo',
    propertyType: 'apartment',
    bedrooms: 2,
    bathrooms: 0,
    parkingSpaces: null,
    areas: { total: 80, covered: 70 },
    price: { amount: 200_000, currency: 'USD' },
    expenses: null,
    conditions: ['occupied'],
    sellerName: 'Inmobiliaria',
    ownerDirect: null,
    ...over,
  }) as unknown as PropertySaleSummary

describe('propertySaleQuickView', () => {
  const t = (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key
  const context = {
    t,
    locale: 'es',
    areaBasis: 'total' as const,
    photos: [{ url: 'https://img/1.jpg', sourceName: 'InfoCasas' }],
    detailTo: '/venta-viviendas-uruguay/infocasas-1',
  }

  it('las condiciones del precio van arriba, nunca escondidas', () => {
    const view = propertySaleQuickView(sale(), context as never)
    expect(view.notices).toEqual([{ type: 'warning', text: 'occupied' }])
  })

  it('cada foto lleva su crédito y nada se descarga', () => {
    const view = propertySaleQuickView(sale(), context as never)
    expect(view.pictures).toEqual(['https://img/1.jpg'])
    expect(view.credits).toEqual(['photoCredit:{"source":"InfoCasas"}'])
    expect(view.downloadable).toBe(false)
  })

  it('un dato que el aviso no trae no se inventa: cero baños no se escribe', () => {
    const view = propertySaleQuickView(sale(), context as never)
    expect(factOf(view.facts, 'bathrooms')).toBeUndefined()
    expect(factOf(view.facts, 'expenses')).toBe('unknown')
    expect(view.priceNote).toContain('perArea')
  })
})
