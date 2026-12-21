import { describe, expect, it } from 'vitest'
import type { BrandIssuerOffer } from '../../utils/bankosBrandDetail'
import {
  BANKOS_DESCRIPTION_MAX,
  addressParts,
  approximateHasStreet,
  bankosSchemaType,
  bankosShareImage,
  brandPageDescription,
  brandPageJsonLd,
  brandPageTitle,
  locationPageDescription,
  locationPageIndexable,
  locationPageJsonLd,
  locationPageTitle,
  postalAddress,
  resolveLocationAddress,
  streetName,
} from '../../utils/bankosSeo'

/** Lo que el titleTemplate de app.vue agrega a todo título. */
const withBrand = (t: string) => `${t} | Cambio Uruguay`

const offer = (bankName: string, credit: string | null, debit: string | null = null) =>
  ({
    bankId: bankName.toLowerCase().replace(/\W+/g, ''),
    bankName,
    color: '#000',
    credit,
    debit,
    days: null,
  }) satisfies BrandIssuerOffer

const FARMASHOP = {
  name: 'Farmashop',
  categories: ['Farmacias'],
  locations: 96,
  offers: [
    offer('Itaú', '20% de descuento'),
    offer('Santander', 'Con Farmacard: 10% todos los días y 25% en productos seleccionados'),
    offer('OCA', '15%', '15%'),
    offer('BBVA', '10%'),
  ],
}

// Un caso largo: nombre de 32 letras y siete emisores con un beneficio largo.
const LONG = {
  name: 'Heladería Las Delicias del Prado',
  categories: ['Heladerías'],
  locations: 4,
  offers: ['Itaú', 'Santander', 'BBVA', 'Scotiabank', 'OCA', 'Mercado Pago', 'BROU'].map(b =>
    offer(b, '2x1 en helados los martes y jueves de 15 a 19 h')
  ),
}

describe('tipo de comercio', () => {
  it('mapea el rubro del catálogo al subtipo de schema.org, sin importar tildes', () => {
    expect(bankosSchemaType(['Farmacias'])).toBe('Pharmacy')
    expect(bankosSchemaType(['Cafeterías'])).toBe('CafeOrCoffeeShop')
    expect(bankosSchemaType(['Librerías y Papelerías'])).toBe('BookStore')
    expect(bankosSchemaType(['Ópticas'])).toBe('Optician')
    expect(bankosSchemaType(['Mercados'])).toBe('GroceryStore')
    expect(bankosSchemaType(['Vehículos'])).toBe('AutomotiveBusiness')
  })

  it('toma el primer rubro mapeado y si no hay ninguno queda LocalBusiness', () => {
    expect(bankosSchemaType(['Shoppings', 'Restaurantes'])).toBe('Restaurant')
    expect(bankosSchemaType(['Otros'])).toBe('LocalBusiness')
    expect(bankosSchemaType([])).toBe('LocalBusiness')
  })
})

describe('qué local se indexa (la regla del robots y del sitemap)', () => {
  it('la dirección del comercio vale sólo para una marca de un local', () => {
    expect(
      resolveLocationAddress({
        brandLocations: 1,
        brandAddress: 'Rambla 1',
        geocodedAddress: 'X 2',
      })
    ).toEqual({ text: 'Rambla 1', approximate: false })
    expect(
      resolveLocationAddress({
        brandLocations: 5,
        brandAddress: 'Rambla 1',
        geocodedAddress: 'X 2',
      })
    ).toEqual({ text: 'X 2', approximate: true })
    expect(resolveLocationAddress({ brandLocations: 5, brandAddress: 'Rambla 1' })).toBeNull()
    expect(resolveLocationAddress({ brandLocations: 1, brandAddress: '  ' })).toBeNull()
  })

  it('exige ficha aceptada Y dirección', () => {
    const address = { text: 'Av. Italia 2970, Montevideo', approximate: true }
    expect(locationPageIndexable({ brandSummary: 'Cadena de farmacias.', address })).toBe(true)
    expect(locationPageIndexable({ brandSummary: null, address })).toBe(false)
    expect(locationPageIndexable({ brandSummary: '   ', address })).toBe(false)
    expect(locationPageIndexable({ brandSummary: 'Cadena de farmacias.', address: null })).toBe(
      false
    )
  })
})

describe('direcciones', () => {
  it('parte la dirección corta en calle, localidad y departamento', () => {
    expect(addressParts('Agr. Francisco Ros 2721, Montevideo')).toEqual({
      street: 'Agr. Francisco Ros 2721',
      locality: 'Montevideo',
      region: 'Montevideo',
    })
    expect(
      addressParts('Ruta 10 km 160, 20000 La Barra, Departamento de Maldonado, Uruguay')
    ).toEqual({ street: 'Ruta 10 km 160', locality: 'La Barra', region: 'Maldonado' })
    expect(addressParts('Pocitos')).toEqual({ street: null, locality: 'Pocitos', region: null })
    expect(addressParts(null)).toEqual({ street: null, locality: null, region: null })
  })

  it('saca el número de la calle', () => {
    expect(streetName('Av. Italia 2970')).toBe('Av. Italia')
    expect(streetName('Av. 18 de Julio 1234')).toBe('Av. 18 de Julio')
    expect(streetName('Rambla')).toBe('Rambla')
  })

  it('una dirección aproximada no declara calle: sólo localidad, departamento y país', () => {
    expect(postalAddress({ text: 'Av. Italia 2970, Montevideo', approximate: true })).toEqual({
      '@type': 'PostalAddress',
      addressCountry: 'UY',
      addressLocality: 'Montevideo',
      addressRegion: 'Montevideo',
    })
    expect(postalAddress({ text: 'Av. Italia 2970, Montevideo', approximate: false })).toEqual({
      '@type': 'PostalAddress',
      addressCountry: 'UY',
      streetAddress: 'Av. Italia 2970',
      addressLocality: 'Montevideo',
      addressRegion: 'Montevideo',
    })
    expect(postalAddress(null)).toBeNull()
  })
})

describe('dirección aproximada sin calle', () => {
  it('una ciudad sola no es una calle', () => {
    expect(approximateHasStreet('Salto')).toBe(false)
    expect(approximateHasStreet('Ciudad de la Costa, Canelones')).toBe(false)
    expect(approximateHasStreet(null)).toBe(false)
  })

  it('una puerta, un kilómetro o una palabra de vía sí', () => {
    expect(approximateHasStreet('Berna 1295, Nueva Helvecia, Colonia')).toBe(true)
    expect(approximateHasStreet('Av. 18 de Julio 1551, Montevideo')).toBe(true)
    expect(approximateHasStreet('Ruta Interbalnearia, Canelones')).toBe(true)
    expect(approximateHasStreet('Rambla Gandhi, Montevideo')).toBe(true)
  })
})

describe('imagen para compartir', () => {
  it('toma la primera foto https de mapa de bits y descarta SVG o URLs sin extensión', () => {
    expect(
      bankosShareImage([
        { url: 'https://x.uy/logo.svg' },
        { url: 'http://x.uy/a.jpg' },
        { url: 'https://x.uy/img?id=3' },
        { url: 'https://x.uy/fotos/local.JPG?w=1200' },
      ])
    ).toBe('https://x.uy/fotos/local.JPG?w=1200')
    expect(bankosShareImage([])).toBeNull()
    expect(bankosShareImage(undefined)).toBeNull()
  })
})

describe('título y descripción de la marca', () => {
  it('lleva el mejor beneficio, tal cual lo escribe el emisor, y cuántos más hay', () => {
    expect(brandPageTitle(FARMASHOP)).toBe('Farmashop: 20% de descuento con Itaú')
    expect(
      brandPageTitle({ ...FARMASHOP, offers: [offer('Itaú', '20%'), offer('OCA', '10%')] })
    ).toBe('Farmashop: 20% con Itaú y 1 más')
  })

  it('entra en 60 caracteres con la marca, también en el peor caso', () => {
    for (const input of [FARMASHOP, LONG, { ...FARMASHOP, offers: FARMASHOP.offers.slice(0, 1) }]) {
      const title = brandPageTitle(input)
      expect(withBrand(title).length, title).toBeLessThanOrEqual(60)
      expect(title).toContain(input.name.split(' ')[0]!)
    }
  })

  it('un nombre que no entra con nada alrededor queda solo, sin texto agregado', () => {
    const name = 'Heladería y Cafetería Artesanal Las Delicias del Prado'
    expect(brandPageTitle({ ...LONG, name })).toBe(name)
  })

  it('un beneficio largo no entra al título: queda la cuenta de bancos', () => {
    const title = brandPageTitle({
      ...FARMASHOP,
      offers: [FARMASHOP.offers[1]!, offer('BROU', 'Cuotas sin recargo en toda la tienda')],
    })
    expect(title).toBe('Descuentos en Farmashop: 2 bancos')
  })

  it('no llama «bancos» a emisores que no lo son', () => {
    const anda = { ...offer('ANDA', 'Cuotas sin recargo'), bankId: 'anda' }
    const mp = {
      ...offer('Mercado Pago', 'Reintegro con QR en toda la tienda'),
      bankId: 'mercadopago',
    }
    const title = brandPageTitle({
      ...FARMASHOP,
      offers: [
        { ...offer('BROU', 'Cuotas sin recargo en toda la tienda'), bankId: 'brou' },
        anda,
        mp,
      ],
    })
    expect(title).toBe('Descuentos en Farmashop: 3 tarjetas')
  })

  it('la descripción nombra emisores y rubro y entra en 155', () => {
    const d = brandPageDescription(FARMASHOP)
    expect(
      d.startsWith('Descuentos con tarjeta en Farmashop (farmacias): Itaú, Santander, OCA y BBVA.')
    ).toBe(true)
    expect(d).toContain('96 locales')
    expect(d.length).toBeLessThanOrEqual(BANKOS_DESCRIPTION_MAX)
    const long = brandPageDescription(LONG)
    expect(long.length).toBeLessThanOrEqual(BANKOS_DESCRIPTION_MAX)
    expect(long).toContain('Las Delicias')
  })

  it('dos marcas distintas no comparten título ni descripción', () => {
    const other = { ...FARMASHOP, name: 'San Roque' }
    expect(brandPageTitle(other)).not.toBe(brandPageTitle(FARMASHOP))
    expect(brandPageDescription(other)).not.toBe(brandPageDescription(FARMASHOP))
  })
})

describe('título y descripción del local', () => {
  const address = { text: 'Av. Italia 2970, Montevideo', approximate: true }

  it('nombra la marca y la calle', () => {
    expect(locationPageTitle({ brandName: 'Farmashop', offers: FARMASHOP.offers, address })).toBe(
      'Farmashop en Av. Italia 2970: descuentos'
    )
  })

  it('entra en 60 con la marca aunque el nombre y la calle sean largos', () => {
    const title = locationPageTitle({
      brandName: LONG.name,
      offers: LONG.offers,
      address: { text: 'Avenida Doctor Américo Ricaldoni 2405, Montevideo', approximate: true },
    })
    expect(withBrand(title).length, title).toBeLessThanOrEqual(60)
  })

  it('una calle que se llama como otro departamento no queda sola, sin su número', () => {
    // Medido en producción el 21/12/2026: «Drogueria Paysandu en Paysandú: descuentos», un local
    // de la calle Paysandú de Montevideo.
    const title = locationPageTitle({
      brandName: 'Drogueria Paysandu',
      offers: [],
      address: { text: 'Paysandú 1076, Montevideo', approximate: true },
    })
    expect(title).toBe('Drogueria Paysandu en Paysandú 1076')
    expect(withBrand(title).length).toBeLessThanOrEqual(60)
    const at = (text: string) =>
      locationPageTitle({
        brandName: 'Farmacia Sanguinetti Centro',
        offers: [],
        address: { text, approximate: true },
      })
    expect(at('Rivera 2970, Montevideo')).toBe('Farmacia Sanguinetti Centro en Rivera 2970')
    // «Av. Rivera» ya dice que es una calle.
    expect(at('Av. Rivera 2970, Montevideo')).toBe('Farmacia Sanguinetti Centro en Av. Rivera')
  })

  it('sin dirección vuelve el título genérico', () => {
    expect(locationPageTitle({ brandName: 'Farmashop', offers: [], address: null })).toBe(
      'Farmashop: descuentos con tarjeta'
    )
    // 32 letras de nombre no dejan lugar para nada más: queda el nombre solo.
    expect(locationPageTitle({ brandName: LONG.name, offers: [], address: null })).toBe(LONG.name)
  })

  it('la descripción marca la dirección aproximada y entra en 155', () => {
    const d = locationPageDescription({ brandName: 'Farmashop', offers: FARMASHOP.offers, address })
    expect(d).toContain('(Av. Italia 2970, Montevideo, aprox.)')
    expect(d.length).toBeLessThanOrEqual(BANKOS_DESCRIPTION_MAX)
    const long = locationPageDescription({ brandName: LONG.name, offers: LONG.offers, address })
    expect(long.length).toBeLessThanOrEqual(BANKOS_DESCRIPTION_MAX)
  })
})

type Node = Record<string, any>
const graphOf = (ld: Node) => ld['@graph'] as Node[]
const byType = (ld: Node, type: string) => graphOf(ld).find(n => n['@type'] === type)

describe('JSON-LD de la marca', () => {
  const ld = brandPageJsonLd({
    slug: 'farmashop',
    name: 'Farmashop',
    categories: ['Farmacias'],
    rubro: { label: 'Farmacias', slug: 'farmacias' },
    summary: 'Cadena uruguaya de farmacias.',
    description: 'Cadena uruguaya de farmacias y perfumería con locales en todo el país.',
    images: [{ url: 'https://farmashop.com.uy/a.jpg' }],
    website: 'https://www.farmashop.com.uy',
    instagram: 'https://www.instagram.com/farmashop/',
    tags: ['farmacia', 'perfumería'],
    indexableLocations: [{ locationId: 'farmashop-001', address: 'Av. Italia 2970, Montevideo' }],
  })

  it('migas Inicio › Descuentos con tarjeta › Rubro › Marca', () => {
    const crumbs = byType(ld, 'BreadcrumbList')!.itemListElement as Node[]
    expect(crumbs.map(c => c.name)).toEqual([
      'Inicio',
      'Descuentos con tarjeta',
      'Farmacias',
      'Farmashop',
    ])
    expect(crumbs[2]!.item).toBe(
      'https://cambio-uruguay.com/descuentos-con-tarjeta-uruguay/rubro/farmacias'
    )
    expect(crumbs[3]!.item).toBe(
      'https://cambio-uruguay.com/descuentos-con-tarjeta-uruguay/marca/farmashop'
    )
  })

  it('el comercio con su subtipo, sitio e Instagram en sameAs, y SIN aggregateRating ni Offer', () => {
    const business = byType(ld, 'Pharmacy')!
    expect(business['@id']).toBe(
      'https://cambio-uruguay.com/descuentos-con-tarjeta-uruguay/marca/farmashop#comercio'
    )
    expect(business.description).toContain('perfumería')
    expect(business.image).toEqual(['https://farmashop.com.uy/a.jpg'])
    expect(business.sameAs).toEqual([
      'https://www.farmashop.com.uy',
      'https://www.instagram.com/farmashop/',
    ])
    expect(business).not.toHaveProperty('address')
    expect(JSON.stringify(ld)).not.toMatch(/aggregateRating|"Offer"|makesOffer/)
  })

  it('lista los locales indexables con su URL', () => {
    const list = byType(ld, 'ItemList')!
    expect(list.itemListElement[0].url).toBe(
      'https://cambio-uruguay.com/descuentos-con-tarjeta-uruguay/local/farmashop-001'
    )
  })

  it('sin ficha ni locales indexables: migas y comercio, nada vacío', () => {
    const bare = brandPageJsonLd({ slug: 'x', name: 'X', categories: [] })
    expect(graphOf(bare).map(n => n['@type'])).toEqual(['BreadcrumbList', 'LocalBusiness'])
    const business = graphOf(bare)[1]!
    expect(business).not.toHaveProperty('image')
    expect(business).not.toHaveProperty('sameAs')
    expect(business).not.toHaveProperty('description')
  })

  it('una marca de un local declara su dirección (la del comercio) y su punto', () => {
    const one = brandPageJsonLd({
      slug: 'cafe',
      name: 'Café',
      categories: ['Cafeterías'],
      single: {
        lat: -34.9,
        lng: -56.1,
        address: { text: 'Rambla 1, Montevideo', approximate: false },
      },
    })
    const business = byType(one, 'CafeOrCoffeeShop')!
    expect(business.address.streetAddress).toBe('Rambla 1')
    expect(business.geo).toEqual({ '@type': 'GeoCoordinates', latitude: -34.9, longitude: -56.1 })
  })
})

describe('JSON-LD del local', () => {
  const ld = locationPageJsonLd({
    locationId: 'farmashop-001',
    brandName: 'Farmashop',
    brandSlug: 'farmashop',
    categories: ['Farmacias'],
    rubro: { label: 'Farmacias', slug: 'farmacias' },
    summary: 'Cadena uruguaya de farmacias.',
    lat: -34.89,
    lng: -56.15,
    address: { text: 'Av. Italia 2970, Montevideo', approximate: true },
  })

  it('migas hasta el local, pasando por la marca', () => {
    const crumbs = byType(ld, 'BreadcrumbList')!.itemListElement as Node[]
    expect(crumbs.map(c => c.name)).toEqual([
      'Inicio',
      'Descuentos con tarjeta',
      'Farmacias',
      'Farmashop',
      'Av. Italia 2970, Montevideo',
    ])
  })

  it('geo, dirección sin calle (aproximada) y la marca como parentOrganization', () => {
    const local = byType(ld, 'Pharmacy')!
    expect(local.geo).toEqual({ '@type': 'GeoCoordinates', latitude: -34.89, longitude: -56.15 })
    expect(local.address).not.toHaveProperty('streetAddress')
    expect(local.address.addressLocality).toBe('Montevideo')
    expect(local.address.addressCountry).toBe('UY')
    expect(local.parentOrganization['@id']).toBe(
      'https://cambio-uruguay.com/descuentos-con-tarjeta-uruguay/marca/farmashop#comercio'
    )
    expect(local.url).toBe(
      'https://cambio-uruguay.com/descuentos-con-tarjeta-uruguay/local/farmashop-001'
    )
    expect(JSON.stringify(ld)).not.toContain('aggregateRating')
  })

  it('una marca sin página no inventa el enlace', () => {
    const orphan = locationPageJsonLd({
      locationId: 'x-1',
      brandName: 'X',
      brandSlug: null,
      categories: [],
      lat: 0,
      lng: 0,
      address: null,
    })
    expect(graphOf(orphan)[1]).not.toHaveProperty('parentOrganization')
    expect(graphOf(orphan)[1]).not.toHaveProperty('address')
  })
})
