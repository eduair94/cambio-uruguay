import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { propertyCardDay, propertyCardPlace } from '../../utils/propertyCard'
import { rentalPortalsSummary } from '../../utils/rentalPortals'
import type { RentalOffer } from '../../utils/rentals'

const APP = join(__dirname, '..', '..')
const read = (file: string) => readFileSync(join(APP, file), 'utf8')
const offer = (source: string, priceUyu: number | null) =>
  ({ source, listingId: `${source}:${priceUyu}`, price: priceUyu, priceUyu }) as RentalOffer

describe('propertyCardDay', () => {
  it('escribe el día de la lectura en la hora de Uruguay', () => {
    expect(propertyCardDay('2026-12-03T15:00:00Z')).toBe('3/12')
    // 01:00 UTC del 4 todavía es el 3 en Uruguay.
    expect(propertyCardDay('2026-12-04T01:00:00Z')).toBe('3/12')
  })

  it('una fecha sin hora no se corre de día', () => {
    expect(propertyCardDay('2026-12-03')).toBe('3/12')
  })

  it('vacío si no hay fecha que leer', () => {
    expect(propertyCardDay(null)).toBe('')
    expect(propertyCardDay('ayer')).toBe('')
  })
})

describe('propertyCardPlace', () => {
  it('no repite un nombre ni deja separadores sueltos', () => {
    expect(propertyCardPlace('Florida', '', 'Florida')).toBe('Florida')
    expect(propertyCardPlace('Cordón', null, 'Montevideo')).toBe('Cordón · Montevideo')
  })
})

describe('rentalPortalsSummary', () => {
  it('con un solo aviso no hay nada que resumir', () => {
    expect(rentalPortalsSummary({ offers: [offer('infocasas', 17000)] })).toBeNull()
    expect(rentalPortalsSummary(null)).toBeNull()
  })

  it('dice cuántos portales y cuál es el más barato', () => {
    const summary = rentalPortalsSummary({
      offers: [offer('infocasas', 18000), offer('casasweb', 17000), offer('elpais', 18000)],
    })
    expect(summary).toMatchObject({ portals: 3, adverts: 3 })
    expect(summary!.cheapest!.source).toBe('casasweb')
  })

  it('dos avisos del mismo portal son un portal y dos avisos', () => {
    expect(
      rentalPortalsSummary({ offers: [offer('mercadolibre', 18000), offer('mercadolibre', 17000)] })
    ).toMatchObject({ portals: 1, adverts: 2 })
  })

  it('sin «desde» cuando todos piden lo mismo o falta un precio', () => {
    expect(
      rentalPortalsSummary({ offers: [offer('infocasas', 17000), offer('casasweb', 17000)] })!
        .cheapest
    ).toBeNull()
    expect(
      rentalPortalsSummary({ offers: [offer('infocasas', 17000), offer('casasweb', null)] })!
        .cheapest
    ).toBeNull()
  })
})

describe('la tarjeta común de inmuebles', () => {
  const cards = [
    'components/rentals/ListingCard.vue',
    'components/property-sales/ListingCard.vue',
    'components/property-opportunities/OpportunityCard.vue',
  ]

  // Desde el 9/12/2026 el título abre la vista rápida con un toque (directory/QuickLink.vue) y
  // conserva el href de la ficha para Ctrl/Cmd y los buscadores.
  it('la usan alquileres, ventas y oportunidades, y el título es un enlace a la ficha', () => {
    for (const file of cards) expect(read(file), file).toMatch(/<PropertyCard\n[\s\S]*?:to="/)
    expect(read('components/property/Card.vue')).toMatch(
      /<h3[^>]*class="property-card__title">\s*<DirectoryQuickLink\s+v-if="to"\s+:to="to"\s+:quick-view="quickView"/
    )
  })

  it('las advertencias que evitan una mala lectura están en la tarjeta, no en un menú', () => {
    const rental = read(cards[0]!)
    for (const key of ['currencyInferred', 'stayPriceChip', 'expensesUnknown', 'winter', 'owner'])
      expect(rental, key).toContain(`t('${key}')`)
    expect(rental).toContain('<RentalsAvailabilityNotice')
    expect(read(cards[1]!)).toContain('property.conditions.map')
    expect(read(cards[2]!)).toContain("t('notAppraisal')")
  })

  it('con color en la tarjeta de alquiler sólo va lo que ningún portal puede escribir', () => {
    const rental = read(cards[0]!)
    const marks = rental.slice(rental.indexOf('const marks = computed'))
    const notes = rental.slice(
      rental.indexOf('const featureNotes = computed'),
      rental.indexOf('const marks = computed')
    )
    // Baja de precio y diferencia entre portales, más la advertencia del alquiler de invierno.
    expect([...marks.matchAll(/id: '(\w+)'/g)].map(match => match[1])).toEqual([
      'drop',
      'gap',
      'winter',
    ])
    // En cuántos portales y desde cuándo: texto suave en el renglón de características.
    expect([...notes.matchAll(/id: '(\w+)'/g)].map(match => match[1])).toEqual([
      'portals',
      'listed',
    ])
    expect(rental).toContain(':feature-notes="featureNotes"')
    expect(read('components/property/Card.vue')).toContain('v-for="(item, index) in featureLine"')
  })

  it('la comparación del barrio que salió de las tarjetas está en las dos fichas', () => {
    for (const file of ['pages/alquileres/[key].vue', 'pages/venta-viviendas-uruguay/[key].vue'])
      expect(read(file), file).toContain('<RentalsZoneBars')
  })
})
