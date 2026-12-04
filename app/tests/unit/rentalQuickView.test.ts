import { describe, expect, it } from 'vitest'
import { rentalMessages } from '../../utils/rentalMessages'
import {
  rentalQuickView,
  rentalQuickViewNeedsGallery,
  rentalQuickViewOffer,
} from '../../utils/rentalQuickView'
import type { RentalListItem, RentalOffer } from '../../utils/rentals'

// La vista rápida de un alquiler pinta al instante lo que ya vino con la lista. Las reglas son las
// de la tarjeta: manda el aviso que cumple los filtros, el precio grande es el total sólo si el
// aviso publica los gastos comunes, y lo que el aviso no dice no aparece.

const NBSP = '\u00A0'
/** El de utils/rentalMessages.ts, `pricePerM2`: sin corte entre la barra y la unidad. */
const WORD_JOINER = '\u2060'
/** El `t` de vue-i18n sobre los mensajes reales: plural con «|» y valores con llaves. */
const translate =
  (locale: 'es' | 'en' | 'pt') =>
  (name: string, values: Record<string, unknown> = {}, plural?: number) => {
    const message = (rentalMessages[locale] as Record<string, unknown>)[name]
    if (typeof message !== 'string') throw new Error(`Falta el mensaje ${name} en ${locale}`)
    const forms = message.split(' | ')
    const form = forms.length > 1 && plural !== undefined && plural !== 1 ? forms[1]! : forms[0]!
    return form.replace(/\{(\w+)\}/g, (_, field: string) => String(values[field]))
  }
const es = translate('es')
const NOW = new Date('2026-12-04T15:00:00Z')

function advert(overrides: Partial<RentalOffer> = {}): RentalOffer {
  return {
    source: 'infocasas',
    listingId: 'aviso-uno',
    title: 'Apartamento con balcón',
    url: 'https://www.infocasas.com.uy/aviso-uno',
    price: 30000,
    priceUyu: 30000,
    currency: 'UYU',
    commonExpenses: 5000,
    commonExpensesCurrency: 'UYU',
    sellerName: 'Inmobiliaria de prueba',
    sellerType: 'inmobiliaria',
    image: 'https://example.invalid/uno.jpg',
    parkingSpaces: null,
    furnished: null,
    publishedAt: '2026-12-03',
    firstSeen: '2026-12-03',
    lastSeen: '2026-12-04',
    ...overrides,
  }
}

function listing(offers: RentalOffer[], overrides: Partial<RentalListItem> = {}): RentalListItem {
  return {
    key: 'pocitos-uno',
    title: 'Apartamento con balcón',
    propertyType: 'apartamento',
    department: 'Montevideo',
    neighborhood: 'Pocitos',
    address: '',
    addressKey: '',
    latitude: null,
    longitude: null,
    bedrooms: 2,
    bathrooms: 1,
    area: 60,
    parkingSpaces: null,
    furnished: null,
    petsAllowed: null,
    guarantees: [],
    price: offers[0]!.price,
    priceUyu: offers[0]!.priceUyu,
    currency: offers[0]!.currency,
    offers,
    matchingOffer: offers[0],
    sources: [...new Set(offers.map(offer => offer.source))],
    freshAt: '2026-12-03',
    firstSeen: '2026-12-03',
    lastSeen: '2026-12-04',
    ...overrides,
  }
}

const view = (property: RentalListItem, usdUyu = 40, t = es, locale = 'es') =>
  rentalQuickView(property, { usdUyu, locale, now: NOW, t })
const fact = (model: ReturnType<typeof view>, label: string) =>
  model.facts.find(row => row.label === label)?.value

describe('el precio de la vista rápida', () => {
  it('muestra el total mensual cuando el aviso publica los gastos comunes, con su desglose', () => {
    const model = view(listing([advert()]))
    expect(model.price).toBe(`$${NBSP}35.000`)
    expect(model.priceLabel).toBe('Alquiler + gastos comunes')
    expect(model.priceNote).toBe(
      `$${NBSP}30.000${NBSP}alquiler${NBSP}· Gastos${NBSP}comunes:${NBSP}$${NBSP}5.000`
    )
  })

  it('sin gastos comunes publicados el precio es el alquiler y lo dice', () => {
    const model = view(listing([advert({ commonExpenses: null, commonExpensesCurrency: null })]))
    expect(model.price).toBe(`$${NBSP}30.000`)
    expect(model.priceLabel).toBe('Alquiler')
    expect(model.priceNote).toBe(`Gastos${NBSP}comunes${NBSP}sin${NBSP}informar`)
  })

  it('un cero publicado es «sin gastos comunes», no un dato que falta', () => {
    const model = view(listing([advert({ commonExpenses: 0, commonExpensesCurrency: null })]))
    expect(model.price).toBe(`$${NBSP}30.000`)
    expect(model.priceLabel).toBe('Alquiler + gastos comunes')
    expect(model.priceNote).toContain(`Sin${NBSP}gastos${NBSP}comunes`)
  })

  it('en dólares suma en pesos y agrega la cotización con la coma del idioma', () => {
    const dollars = advert({ price: 600, currency: 'USD', priceUyu: 24060 })
    const model = view(listing([dollars]), 40.1)
    expect(model.price).toBe(`$${NBSP}29.060`)
    expect(model.priceNote).toContain(`U$S${NBSP}600${NBSP}alquiler`)
    expect(model.priceNote).toContain(`Conversión:${NBSP}U$S${NBSP}1${NBSP}=${NBSP}$${NBSP}40,10`)
    expect(view(listing([advert()])).priceNote).not.toContain('Conversión')
  })

  it('dice cuando los gastos comunes salieron de la descripción, y esa aclaración se puede partir', () => {
    const model = view(listing([advert({ commonExpensesSource: 'description' })]))
    expect(model.priceNote).toContain(`$${NBSP}5.000 (según la descripción del aviso)`)
  })

  it('usa el aviso que cumple los filtros, no el primero', () => {
    const first = advert()
    const matching = advert({
      source: 'mercadolibre',
      listingId: 'aviso-dos',
      url: 'https://casa.mercadolibre.com.uy/aviso-dos',
      price: 28000,
      priceUyu: 28000,
      commonExpenses: 4000,
    })
    const property = listing([first, matching], { matchingOffer: matching })
    expect(rentalQuickViewOffer(property)).toBe(matching)
    const model = view(property)
    expect(model.price).toBe(`$${NBSP}32.000`)
    expect(model.external).toEqual({
      href: 'https://casa.mercadolibre.com.uy/aviso-dos',
      label: 'Ver en Mercado Libre',
    })
  })

  it('no arma un enlace externo con una dirección que no es http', () => {
    expect(view(listing([advert({ url: 'javascript:alert(1)' })])).external).toBeNull()
  })
})

describe('los avisos de la vista rápida', () => {
  it('no agrega ninguno a un aviso común', () => {
    expect(view(listing([advert()])).notices).toEqual([])
  })

  it('avisa la moneda deducida, el posible precio por noche y el alquiler de invierno', () => {
    const model = view(
      listing([advert({ currencyInferred: true, stayPriceSuspect: true, terms: ['invernal'] })])
    )
    expect(model.notices.map(notice => notice.type)).toEqual(['info', 'warning', 'warning'])
    expect(model.notices[0]!.text).toBe(rentalMessages.es.currencyInferred)
    expect(model.notices[1]!.text).toContain('¿Precio por noche?')
    expect(model.notices[1]!.text).toContain(rentalMessages.es.stayPriceNote)
    expect(model.notices[2]!.text).toBe(rentalMessages.es.quickWinterNote)
  })
})

describe('la comparación de la vista rápida', () => {
  const cheap = advert()
  const dear = advert({
    source: 'mercadolibre',
    listingId: 'aviso-dos',
    url: 'https://casa.mercadolibre.com.uy/aviso-dos',
    price: 33000,
    priceUyu: 33000,
  })

  it('sin baja de precio ni otro portal no compara nada', () => {
    expect(view(listing([cheap])).compare).toBeNull()
  })

  it('con dos portales a distinto precio dice cuál es más barato y por cuánto', () => {
    const model = view(listing([cheap, dear]))
    expect(model.compare?.icon).toBe('mdi-swap-horizontal')
    expect(model.compare?.text).toBe(
      `Más barato en InfoCasas: $${NBSP}3.000 menos que en Mercado Libre (9 %)`
    )
  })

  it('la baja de precio va antes que la diferencia entre portales', () => {
    const model = view(
      listing([cheap, dear], {
        priceDrop: {
          listingId: 'aviso-uno',
          from: 33000,
          to: 30000,
          currency: 'UYU',
          at: '2026-12-01',
          pct: 9.1,
        },
      })
    )
    expect(model.compare?.icon).toBeNull()
    expect(model.compare?.text).toMatch(/^Bajó 9 %: antes \$\u00A033\.000, desde el 0?1\/12$/)
  })
})

describe('los datos de la vista rápida', () => {
  it('lista lo que el aviso publica, con unidades que no se parten', () => {
    const model = view(
      listing(
        [
          advert({
            guarantees: ['anda', 'deposito', 'contaduria'],
            petsAllowed: true,
            parkingSpaces: 1,
            furnished: false,
            terms: ['anual'],
            publishedAt: '2026-11-11',
          }),
        ],
        { area: 1200, bedrooms: 3, bathrooms: 2, propertyType: 'casa' }
      )
    )
    expect(model.facts.map(row => row.label)).toEqual([
      'Tipo de propiedad',
      'Dormitorios',
      'Baños',
      'Superficie',
      'Garantías que publica',
      'El aviso dice',
      'Plazo',
      'Antigüedad del aviso',
    ])
    expect(fact(model, 'Tipo de propiedad')).toBe('Casa')
    expect(fact(model, 'Dormitorios')).toBe('3')
    expect(fact(model, 'Superficie')).toBe(`1.200${NBSP}m²`)
    // «Depósito» se cosecha pero no se publica (utils/rentals.ts, RENTAL_GUARANTEE_PUBLISHED).
    expect(fact(model, 'Garantías que publica')).toBe(`ANDA${NBSP}· Contaduría`)
    expect(fact(model, 'El aviso dice')).toBe(
      `Admite${NBSP}mascotas${NBSP}· Con${NBSP}garaje${NBSP}· Sin${NBSP}muebles`
    )
    expect(fact(model, 'Plazo')).toBe('Anual (todo el año)')
    expect(fact(model, 'Antigüedad del aviso')).toBe(`Publicado${NBSP}hace${NBSP}23${NBSP}días`)
  })

  it('el precio por m² sigue la regla del orden «menor precio por m²»', () => {
    const model = view(listing([advert()]))
    expect(fact(model, 'Alquiler por m²')).toBe(`$${NBSP}500/${WORD_JOINER}m²`)
    // Una habitación cobra por cama: no hay cifra por m².
    expect(
      fact(view(listing([advert()], { propertyType: 'habitacion' })), 'Alquiler por m²')
    ).toBeUndefined()
  })

  it('lo que el aviso no dice no aparece: nunca «sin garaje» ni «no admite mascotas»', () => {
    const model = view(
      listing([advert()], { bedrooms: null, bathrooms: null, area: null, propertyType: 'otro' })
    )
    expect(model.facts.map(row => row.label)).toEqual(['Tipo de propiedad'])
  })

  it('un monoambiente se nombra, y la antigüedad observada lo dice con otras palabras', () => {
    const model = view(
      listing([advert({ publishedAt: null, firstSeen: '2026-11-20' })], {
        bedrooms: 0,
        firstSeen: '2026-11-20',
      })
    )
    expect(fact(model, 'Dormitorios')).toBe('Monoambiente')
    expect(fact(model, 'Antigüedad del aviso')).toBe(
      `Lo${NBSP}vemos${NBSP}hace${NBSP}14${NBSP}días`
    )
  })

  it('el título va con mayúsculas de nombre y el lugar como en la tarjeta', () => {
    const model = view(listing([advert()], { title: 'APARTAMENTO EN POCITOS A ESTRENAR' }))
    expect(model.title).toBe('Apartamento en Pocitos a Estrenar')
    expect(model.place).toBe('Pocitos, Montevideo')
  })
})

describe('los tres idiomas', () => {
  it('arma el modelo entero sin una clave que falte', () => {
    const property = listing(
      [
        advert({
          currencyInferred: true,
          stayPriceSuspect: true,
          terms: ['invernal'],
          guarantees: ['anda'],
          petsAllowed: true,
          publishedAt: '2026-11-11',
        }),
        advert({ source: 'casasweb', listingId: 'aviso-tres', price: 36000, priceUyu: 36000 }),
      ],
      {}
    )
    for (const locale of ['es', 'en', 'pt'] as const) {
      const model = view(property, 40, translate(locale), locale)
      expect(model.facts.length).toBeGreaterThanOrEqual(7)
      expect(model.notices).toHaveLength(3)
      expect(model.compare).not.toBeNull()
      expect(JSON.stringify(model)).not.toContain('undefined')
    }
  })
})

describe('las fotos que faltan', () => {
  it('no pide nada cuando la lista ya mandó todas, o cuando no hay ninguna', () => {
    const photo = { url: 'https://example.invalid/uno.jpg', listingId: 'aviso-uno' }
    expect(rentalQuickViewNeedsGallery({ galleryPreview: [photo], photoCount: 1 })).toBe(false)
    expect(rentalQuickViewNeedsGallery({ galleryPreview: [], photoCount: 0 })).toBe(false)
  })

  it('pide la galería cuando hay más fotos que las de la tarjeta, o no se sabe cuántas hay', () => {
    const photo = { url: 'https://example.invalid/uno.jpg', listingId: 'aviso-uno' }
    expect(rentalQuickViewNeedsGallery({ galleryPreview: [photo], photoCount: 12 })).toBe(true)
    expect(rentalQuickViewNeedsGallery({ galleryPreview: [photo] })).toBe(true)
    expect(rentalQuickViewNeedsGallery({})).toBe(true)
  })
})
