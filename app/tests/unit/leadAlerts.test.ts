import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RentalAlertDoc } from '../../server/models/RentalAlert'
import {
  LEAD_ALERT_LIMITS,
  leadAlertChips,
  leadAlertEventId,
  leadAlertLimit,
  leadAlertSearchUrl,
  normalizeLeadAlertFilters,
  parseLeadAlertEventId,
} from '../../utils/leadAlerts'
import {
  normalizeRentalAlertFilters,
  rentalAlertFiltersCurrent,
  rentalAlertLimit,
  rentalAlertSearchUrl,
} from '../../utils/rentalAlerts'
import { kindSupportsPriceDrops } from '../../utils/listingAlerts'

const h = vi.hoisted(() => ({
  propertyFind: vi.fn(),
  carFind: vi.fn(),
  propertyAggregate: vi.fn(),
  carAggregate: vi.fn(),
  productFind: vi.fn(),
  productAggregate: vi.fn(),
}))
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn().mockResolvedValue(null) }))
vi.mock('../../server/models/PropertyContact', () => ({
  PropertyContactModel: { find: h.propertyFind, aggregate: h.propertyAggregate },
}))
vi.mock('../../server/models/CarContact', () => ({
  CarContactModel: { find: h.carFind, aggregate: h.carAggregate },
}))

vi.mock('../../server/models/AdvertContact', () => ({
  AdvertContactModel: { find: h.productFind, aggregate: h.productAggregate },
}))

const { readLeadAlertInventory, matchLeadAlertCandidates } =
  await import('../../server/utils/leadAlertSource')
const { rentalAlertEmail } = await import('../../server/utils/rentalAlertDelivery')

const query = (rows: unknown[]) => ({ maxTimeMS: () => ({ lean: async () => rows }) })

describe('normalizeLeadAlertFilters', () => {
  it('keeps the desk filters, drops paging and order, sorts the keys', () => {
    expect(
      normalizeLeadAlertFilters({
        vertical: 'viviendas',
        operation: 'rent',
        department: 'Montevideo',
        bedrooms: 2,
        sort: 'price',
        page: '4',
        days: '7',
        agency: '',
      })
    ).toEqual({ bedrooms: '2', department: 'Montevideo', operation: 'rent', vertical: 'viviendas' })
  })

  it('refuses a filter of the other desk instead of widening the search', () => {
    expect(() => normalizeLeadAlertFilters({ vertical: 'viviendas', brand: 'Fiat' })).toThrow(
      'unsupported_filter'
    )
    expect(() => normalizeLeadAlertFilters({ vertical: 'autos', kmMax: 'mucho' })).toThrow(
      'unsupported_filter'
    )
  })

  it('needs a known desk', () => {
    expect(() => normalizeLeadAlertFilters({ operation: 'rent' })).toThrow('invalid_alert')
    expect(() => normalizeLeadAlertFilters(null)).toThrow('invalid_alert')
  })

  it('is wired into the engine: no drops, own limit, current filters, desk URL', () => {
    expect(
      normalizeRentalAlertFilters('lead-search', { vertical: 'autos', brand: 'Fiat' })
    ).toEqual({ brand: 'Fiat', vertical: 'autos' })
    expect(kindSupportsPriceDrops('lead-search')).toBe(false)
    expect(rentalAlertLimit('lead-search')).toBe(LEAD_ALERT_LIMITS.empresa)
    expect(rentalAlertFiltersCurrent('lead-search', { vertical: 'autos', brand: 'Fiat' })).toBe(
      true
    )
    expect(
      rentalAlertSearchUrl({
        kind: 'lead-search',
        filters: { vertical: 'autos', brand: 'Fiat' },
        locale: 'en',
      })
    ).toBe('/contactos-autos-uruguay?brand=Fiat')
  })
})

describe('lead alert helpers', () => {
  it('gives three searches with Completo, twenty with Empresa and none below', () => {
    expect(leadAlertLimit('completo')).toBe(3)
    expect(leadAlertLimit('empresa')).toBe(20)
    expect(leadAlertLimit('aporte')).toBe(0)
    expect(leadAlertLimit(null)).toBe(0)
  })

  it('round-trips the event ids of both desks', () => {
    expect(parseLeadAlertEventId(leadAlertEventId('autos', 'MLU-1'))).toEqual({
      vertical: 'autos',
      id: 'MLU-1',
    })
    expect(parseLeadAlertEventId('v:abc')).toEqual({ vertical: 'viviendas', id: 'abc' })
    expect(parseLeadAlertEventId(leadAlertEventId('productos', 'fb:123'))).toEqual({
      vertical: 'productos',
      id: 'fb:123',
    })
    expect(parseLeadAlertEventId('x:abc')).toBeNull()
  })

  it('links to the desk with the same filters', () => {
    expect(leadAlertSearchUrl({ vertical: 'viviendas', operation: 'sale' })).toBe(
      '/contactos-inmobiliarios-uruguay?operation=sale'
    )
  })

  it('names the filters in the account panel', () => {
    expect(
      leadAlertChips({
        vertical: 'viviendas',
        operation: 'rent',
        department: 'Canelones',
        wa: 'yes',
      })
    ).toEqual(['Contactos inmobiliarios', 'Alquiler', 'Canelones', 'Con WhatsApp'])
    expect(
      leadAlertChips({
        vertical: 'productos',
        category: 'moto,componente-pc',
        condition: 'used',
        department: 'Montevideo,Canelones',
      })
    ).toEqual([
      'Contactos de productos',
      'Rubro: moto o componente pc',
      'Usado',
      'Montevideo o Canelones',
    ])
  })
})

describe('leadAlertSource', () => {
  beforeEach(() => vi.clearAllMocks())

  it('reads every desk into one id space', async () => {
    h.propertyFind.mockReturnValue(
      query([
        { listingId: 'p1', observedAt: '2026-12-08T10:00:00Z' },
        { listingId: '', observedAt: '2026-12-09T10:00:00Z' },
      ])
    )
    h.carFind.mockReturnValue(query([{ key: 'MLU1', observedAt: '2026-12-09T09:00:00Z' }]))
    const advert = { autos: 'fb:200200', alquileres: 'fb:100100' } as Record<string, string>
    h.productFind.mockImplementation(({ vertical }) =>
      query([{ advertId: advert[vertical] ?? 'fb:123', observedAt: '2026-12-01T09:00:00Z' }])
    )
    const inventory = await readLeadAlertInventory(Date.parse('2026-12-09T12:00:00Z'))
    expect(inventory.ids).toEqual([
      'a:MLU1',
      'a:fb-200200',
      'p:fb:123',
      'v:facebook:100100',
      'v:p1',
    ])
    expect(inventory.sourceVersion).toBe('2026-12-09T09:00:00Z')
    expect(inventory.algorithm).toBe('lead-search-v2')
  })

  it("runs the desk's pipeline only over its own ids, with full numbers", async () => {
    h.propertyAggregate.mockReturnValue({
      exec: async () => [
        {
          rows: [
            {
              listingId: 'p1',
              phone: '+598 99 123 456',
              operation: 'rent',
              agency: 'Inmobiliaria Sur',
              title: 'Apartamento en Pocitos',
              department: 'Montevideo',
              neighborhood: 'Pocitos',
              propertyType: 'apartamento',
              bedrooms: 2,
              price: 30000,
              currency: 'UYU',
              url: 'https://www.infocasas.com.uy/aviso/1',
              whatsapp: true,
            },
          ],
        },
      ],
    })
    const filters = { vertical: 'viviendas', department: 'Montevideo' }
    const candidates = await matchLeadAlertCandidates(filters, ['v:p1', 'a:MLU1', 'v:p2'])
    const pipeline = h.propertyAggregate.mock.calls[0]![0] as Record<string, any>[]
    expect(pipeline[0]).toEqual({ $match: { listingId: { $in: ['p1', 'p2'] } } })
    expect(h.carAggregate).not.toHaveBeenCalled()
    expect(candidates).toEqual([
      expect.objectContaining({
        id: 'v:p1',
        url: '/contactos-inmobiliarios-uruguay?department=Montevideo',
        link: 'https://www.infocasas.com.uy/aviso/1',
        lead: { phone: '+598 99 123 456', advertiser: 'Inmobiliaria Sur', whatsapp: true },
      }),
    ])
  })

  it('maps car rows by their catalogue key', async () => {
    h.carAggregate.mockReturnValue({
      exec: async () => [
        {
          rows: [
            {
              key: 'MLU1',
              phone: '+598 98 000 111',
              brand: 'Fiat',
              model: 'Uno',
              title: 'Fiat Uno 2015',
              year: 2015,
              km: 90000,
              price: 7000,
              currency: 'USD',
              dealerName: null,
              whatsapp: null,
            },
          ],
        },
      ],
    })
    const [car] = await matchLeadAlertCandidates({ vertical: 'autos' }, ['a:MLU1'])
    expect(car).toMatchObject({ id: 'a:MLU1', price: { amount: 7000, currency: 'USD' } })
    expect(car!.facts).toContain('2015')
  })

  it('maps product rows by their advert', async () => {
    h.productAggregate.mockReturnValue({
      exec: async () => [
        {
          rows: [
            {
              id: 'fb:123',
              phone: '+598 98 000 111',
              title: 'Yumbo City 125',
              categoryLabel: 'Moto',
              condition: 'used',
              price: 30000,
              currency: 'UYU',
              department: 'Canelones',
              url: 'https://www.facebook.com/marketplace/item/123/',
              whatsapp: true,
            },
          ],
        },
      ],
    })
    const [moto] = await matchLeadAlertCandidates({ vertical: 'productos' }, ['p:fb:123', 'a:x'])
    expect(moto).toMatchObject({
      id: 'p:fb:123',
      title: 'Yumbo City 125',
      facts: ['Moto', 'Usado', 'Canelones'],
      lead: { phone: '+598 98 000 111', advertiser: null, whatsapp: true },
    })
  })

  it('matches nothing without ids of its desk', async () => {
    expect(await matchLeadAlertCandidates({ vertical: 'autos' }, ['v:p1'])).toEqual([])
    expect(h.carAggregate).not.toHaveBeenCalled()
  })
})

describe('lead alert email', () => {
  it('puts the full number first and links to the original advert', () => {
    const alert = {
      _id: 'alert1',
      uid: 'u1',
      kind: 'lead-search',
      filters: { vertical: 'viviendas', department: 'Montevideo' },
      channels: { email: true, push: false },
      locale: 'es',
      unsubscribeToken: 'a'.repeat(64),
    } as unknown as RentalAlertDoc
    const email = rentalAlertEmail(
      alert,
      [
        {
          id: 'v:p1',
          propertyKey: 'v:p1',
          title: 'Apartamento en Pocitos',
          url: '/contactos-inmobiliarios-uruguay?department=Montevideo',
          price: { amount: 30000, currency: 'UYU' },
          expenses: null,
          department: 'Montevideo',
          neighborhood: 'Pocitos',
          bedrooms: 2,
          image: null,
          facts: ['Alquiler', 'Pocitos'],
          link: 'https://www.infocasas.com.uy/aviso/1',
          lead: { phone: '+598 99 123 456', advertiser: 'Inmobiliaria Sur', whatsapp: true },
        },
      ],
      'digest1'
    )
    expect(email.subject).toBe('Contactos nuevos para tu búsqueda')
    expect(email.text).toContain('+598 99 123 456 · Inmobiliaria Sur · tiene WhatsApp')
    expect(email.text).toContain('1 contacto nuevo')
    expect(email.html).toContain('https://www.infocasas.com.uy/aviso/1')
    expect(email.text).toContain('contactos-inmobiliarios-uruguay?department=Montevideo')
  })
})
