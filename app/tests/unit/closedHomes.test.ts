// Las viviendas que ya no se ofrecen (docs/app/AVISOS_VENDIDOS.md): qué se le saca al pedido, qué queda
// de un aviso retirado y que sus páginas usan el directorio de siempre sin su encabezado ni su SEO.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { ClosedInfo } from '../../utils/closedScope'
import {
  RENTAL_CLOSED_STALE_DAYS,
  rentalClosedRaw,
  withoutRentalAdvert,
} from '../../utils/rentalClosed'
import { rentalReturnPath } from '../../utils/rentalPresentation'
import { rentalQuickView } from '../../utils/rentalQuickView'
import {
  RENTAL_STALE_DAYS,
  buildRentalFilter,
  normalizeRentalQuery,
  rentalOfferStages,
  type RentalListItem,
} from '../../utils/rentals'

const APP = fileURLToPath(new URL('../../', import.meta.url))
const read = (file: string) => readFileSync(APP + file, 'utf8')
const closed = (state: ClosedInfo['state']): ClosedInfo => ({
  state,
  since: '2026-12-20T15:00:00.000Z',
  days: 12,
  exact: true,
})
const offer = {
  source: 'infocasas',
  listingId: 'a',
  url: 'https://www.infocasas.com.uy/a',
  image: 'https://cdn.infocasas.com.uy/a.jpg',
  price: 20000,
  priceUyu: 20000,
  currency: 'UYU',
  commonExpenses: 3000,
  commonExpensesCurrency: 'UYU',
  guarantees: [],
  lastSeen: '2026-12-20T15:00:00.000Z',
  firstSeen: '2026-12-01T15:00:00.000Z',
  details: { description: 'Luminoso', images: ['https://cdn.infocasas.com.uy/b.jpg'], area: 40 },
}
const home = (state: ClosedInfo['state']) =>
  ({
    key: 'montevideo-pocitos-a',
    title: 'Apartamento en Pocitos',
    department: 'Montevideo',
    neighborhood: 'Pocitos',
    propertyType: 'apartamento',
    bedrooms: 1,
    bathrooms: 1,
    area: 40,
    price: 20000,
    currency: 'UYU',
    offers: [offer],
    matchingOffer: offer,
    galleryPreview: [{ url: offer.image, sourceUrl: offer.url, source: 'infocasas' }],
    photoCount: 2,
    firstSeen: offer.firstSeen,
    lastSeen: offer.lastSeen,
    closed: closed(state),
  }) as unknown as RentalListItem

describe('el pedido de los alquileres que ya no se ofrecen', () => {
  it('saca lo que habla de la oferta de hoy y nunca queda en el orden de oportunidades', () => {
    expect(
      rentalClosedRaw({ department: 'Montevideo', sinceDays: '3', availability: 'hide_any' })
    ).toEqual({ department: 'Montevideo', sort: 'recientes' })
    expect(rentalClosedRaw({ sort: 'oportunidad' }).sort).toBe('recientes')
    expect(rentalClosedRaw({ sort: 'precio' }).sort).toBe('precio')
  })
  it('«Dueño directo» acepta la evidencia de cuando el aviso estaba publicado', () => {
    const query = normalizeRentalQuery({ owner: '1' })
    // Hace cuántos días empieza la ventana más larga que pide la consulta.
    const oldest = (stage: unknown) => {
      const dates = JSON.stringify(stage).match(/\d{4}-\d\d-\d\dT[\d:.]+Z/g) ?? []
      return Math.round((Date.now() - Date.parse(dates.sort()[0]!)) / 86_400_000)
    }
    const since = (staleDays: number) => oldest(buildRentalFilter(query, staleDays).filter.$expr)
    expect(since(RENTAL_STALE_DAYS)).toBe(30)
    expect(since(RENTAL_CLOSED_STALE_DAYS)).toBe(RENTAL_CLOSED_STALE_DAYS)
    expect(oldest(rentalOfferStages(query, 40, RENTAL_CLOSED_STALE_DAYS))).toBe(
      RENTAL_CLOSED_STALE_DAYS
    )
  })
  it('de un aviso retirado queda qué pedía, sin fotos, texto ni enlace', () => {
    const property = withoutRentalAdvert(home('removed'))
    expect(JSON.stringify(property)).not.toMatch(/infocasas\.com|Luminoso/)
    expect(property.matchingOffer).toMatchObject({ price: 20000, details: { area: 40 } })
    expect(property).toMatchObject({ galleryPreview: [], photoCount: 0 })
  })
  it('la vista rápida dice qué pasó y sólo enlaza el aviso que todavía abre', () => {
    const view = (state: ClosedInfo['state']) =>
      rentalQuickView(home(state), {
        usdUyu: 40,
        locale: 'es',
        now: new Date('2026-12-26T12:00:00Z'),
        t: name => name,
      })
    const sold = view('sold')
    expect(sold.priceLabel).toBe('Pedía, con gastos comunes')
    expect(sold.facts[0]).toEqual({ label: 'Qué pasó', value: 'Alquilado' })
    expect(sold.facts.map(fact => fact.label)).not.toContain('quickListed')
    expect(sold.external?.href).toBe(offer.url)
    expect(view('unlisted').external).toBeNull()
  })
  it('«Volver» de la ficha conserva los filtros propios de la página', () => {
    const back = rentalReturnPath(
      '/alquileres-uruguay/alquilados?department=Montevideo&demora=semana'
    )
    expect(back).toContain('department=Montevideo')
    expect(back).toContain('demora=semana')
    expect(rentalReturnPath('/alquileres-uruguay?demora=semana')).not.toContain('demora')
  })
})

describe('las dos páginas', () => {
  it.each([
    ['components/rentals/Directory.vue', 'components/rentals/SearchFilters.vue'],
    ['components/property-sales/Directory.vue', 'components/property-sales/SearchFilters.vue'],
  ])(
    '%s: sin encabezado ni SEO propios, con los filtros de lo cerrado en su panel',
    (file, panel) => {
      const source = read(file)
      expect(source).toMatch(/<(?:VBreadcrumbs|PageCrumbs)\s+v-if="!closed"/)
      expect(source).toMatch(/if \(closed\) \{|if \(!closed\)/)
      expect(source).toContain('useClosedSort(')
      expect(read(panel)).toContain('<ClosedScopeFilters :live="false" />')
    }
  )
})
