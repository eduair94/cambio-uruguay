import { describe, expect, it } from 'vitest'
import registryJson from '~/server/data/servicesOficiales.json'
import { formatIsoDay } from '~/utils/format'
import type { NegocioEntry, NegociosSnapshot } from '~/utils/negocios'
import {
  OFFICIAL_BRAND_SLUGS,
  OFFICIAL_SERVICES_PATH,
  type OfficialCheck,
  type OfficialRegistry,
  departmentSlug,
  filterOfficial,
  officialBrandDescription,
  officialBrandPath,
  officialBrandTitle,
  officialBrandView,
  officialCheckId,
  officialDepartments,
  officialHub,
  officialMapsUrl,
  officialPhoneHref,
  officialServicesLink,
  officialSources,
  withOfficialServices,
} from '~/utils/officialServices'
import {
  MOST_SEARCHED,
  OFFICIAL_HUB_FAQ,
  OFFICIAL_PRICE_LISTS,
  officialBrandFaq,
} from '~/utils/officialServicesContent'
import { pageTitle } from '~/utils/pageSeo'

const registry = registryJson as OfficialRegistry
const check = (brand: string, point: string, rest: Partial<OfficialCheck>): OfficialCheck => ({
  id: officialCheckId(brand, point),
  askedAt: '2027-02-01',
  okAt: null,
  misses: 0,
  ...rest,
})

const TINY: OfficialRegistry = {
  brands: [
    { slug: 'fiat', name: 'Fiat', site: null, booking: null, readAt: '2026-12-31' },
    { slug: 'opel', name: 'Opel', site: null, booking: null, readAt: '2026-12-30' },
    {
      slug: 'kia',
      name: 'Kia',
      site: 'https://kia.com.uy/',
      booking: 'https://kia.com.uy/service',
      readAt: '2026-12-31',
    },
  ],
  points: [
    {
      id: 'taller-uno-salto',
      name: 'Taller Uno',
      address: 'Uruguay 100',
      locality: 'Salto',
      department: 'Salto',
      lat: -31.4,
      lng: -57.9,
      placeId: 'place-uno',
      phones: ['099 183 479'],
      brands: [
        {
          brand: 'fiat',
          work: null,
          url: 'https://fiat.com.uy/',
          data: null,
          written: 'Uruguay 100',
          plain: true,
        },
        {
          brand: 'opel',
          work: 'chapa',
          url: 'https://opel.uy/',
          data: 'https://opel.uy/datos.json',
          written: 'Uruguay 100',
          plain: false,
        },
      ],
    },
    {
      id: 'taller-dos-montevideo',
      name: 'Taller Dos',
      address: null,
      locality: 'Montevideo',
      department: 'Montevideo',
      lat: null,
      lng: null,
      placeId: null,
      phones: [],
      brands: [
        {
          brand: 'fiat',
          work: 'mecanica',
          url: 'https://fiat.com.uy/',
          data: null,
          written: 'Taller Dos',
          plain: true,
        },
      ],
    },
  ],
}
const entry = (placeId: string) =>
  ({
    placeId,
    slug: 'taller-uno',
    rating: 4.6,
    reviews: 31,
    photo: true,
    closedForNow: false,
  }) as unknown as NegocioEntry

describe('the registry', () => {
  it('names known brands, once per workshop, with the page that names it', () => {
    const brands = new Set(registry.brands.map(brand => brand.slug))
    // The pages print it on every card: without a day they do not render.
    for (const { slug, readAt } of registry.brands) {
      expect(readAt, slug).toMatch(/^20\d{2}-\d{2}-\d{2}$/)
      expect(formatIsoDay(readAt), slug).toBeTruthy()
    }
    const ids = registry.points.map(point => point.id)
    expect(new Set(ids).size).toBe(ids.length)
    const places = registry.points.flatMap(point => point.placeId ?? [])
    expect(new Set(places).size).toBe(places.length)
    for (const point of registry.points) {
      const own = point.brands.map(one => one.brand)
      expect(own.length, point.id).toBeGreaterThan(0)
      expect(new Set(own).size, point.id).toBe(own.length)
      expect(
        own.filter(slug => !brands.has(slug)),
        point.id
      ).toEqual([])
      for (const one of point.brands) {
        expect(one.url, point.id).toMatch(/^https?:\/\//)
        expect(one.written.trim(), point.id).not.toBe('')
      }
      expect(point.lat === null, point.id).toBe(point.lng === null)
    }
  })

  it('keeps the list of brands with a page that the browser gets', () => {
    expect(officialHub(registry, []).brands.map(brand => brand.slug)).toEqual(
      expect.arrayContaining([...OFFICIAL_BRAND_SLUGS])
    )
    expect(officialHub(registry, []).brands).toHaveLength(OFFICIAL_BRAND_SLUGS.length)
    for (const slug of [...MOST_SEARCHED, ...OFFICIAL_PRICE_LISTS.map(list => list.brand)])
      expect(OFFICIAL_BRAND_SLUGS).toContain(slug)
  })

  it('gives every brand a title that fits and a description', () => {
    for (const slug of OFFICIAL_BRAND_SLUGS) {
      const view = officialBrandView(registry, [], slug, [])!
      expect(pageTitle(officialBrandTitle(view.brand.name)).length, slug).toBeLessThanOrEqual(60)
      expect(officialBrandDescription(view).length, slug).toBeLessThanOrEqual(160)
    }
  })
})

describe('the weekly check', () => {
  it('asks only for what can be read again without a browser', () => {
    const { places, points, byHandAt } = officialSources(TINY)
    expect(byHandAt).toBe('2026-12-30')
    expect(places).toEqual(['place-uno'])
    expect(points.map(point => point.id)).toEqual([
      'fiat:taller-uno-salto',
      'fiat:taller-dos-montevideo',
    ])
  })

  it('drops a workshop the brand stopped naming twice, and only for that brand', () => {
    const once = [check('fiat', 'taller-uno-salto', { misses: 1 })]
    expect(officialBrandView(TINY, once, 'fiat', [])!.cards).toHaveLength(2)
    const twice = [check('fiat', 'taller-uno-salto', { misses: 2 })]
    expect(officialBrandView(TINY, twice, 'fiat', [])!.cards.map(card => card.name)).toEqual([
      'Taller Dos',
    ])
    expect(officialBrandView(TINY, twice, 'opel', [])!.cards).toHaveLength(1)
  })

  it('says the last day the brand named it, never an older one', () => {
    const seen = (okAt: string) =>
      officialBrandView(TINY, [check('opel', 'taller-uno-salto', { okAt })], 'opel', [])!.cards[0]!
        .seenAt
    expect(seen('2027-02-01')).toBe('2027-02-01')
    expect(seen('2026-11-01')).toBe('2026-12-30')
  })
})

describe('the pages', () => {
  it('counts a workshop once in the front page, and lists apart a brand that names none', () => {
    const hub = officialHub(TINY, [])
    expect(hub.total).toBe(2)
    expect(hub.brands.map(({ slug, total }) => [slug, total])).toEqual([
      ['fiat', 2],
      ['opel', 1],
    ])
    expect(hub.unlisted).toEqual([{ name: 'Kia', url: 'https://kia.com.uy/service' }])
    expect(hub.departments.map(one => one.value)).toEqual(['montevideo', 'salto'])
    expect(hub.readAt).toBe('2026-12-30')
  })

  it('joins the listing of the workshops directory and the other brands', () => {
    const view = officialBrandView(TINY, [], 'fiat', [entry('place-uno')])!
    const [first, second] = view.cards
    expect(first!.name).toBe('Taller Dos')
    expect(first!.listing).toBeNull()
    expect(second!.listing).toMatchObject({ slug: 'taller-uno', rating: 4.6, photo: true })
    expect(second!.also).toEqual([{ slug: 'opel', name: 'Opel' }])
  })

  it('has no page for a brand without workshops or that does not exist', () => {
    expect(officialBrandView(TINY, [], 'kia', [])).toBeNull()
    expect(officialBrandView(TINY, [], 'nadie', [])).toBeNull()
  })

  it('filters by several departments', () => {
    const { cards } = officialBrandView(TINY, [], 'fiat', [])!
    expect(officialDepartments(cards).map(one => one.label)).toEqual(['Montevideo', 'Salto'])
    expect(filterOfficial(cards, 'salto')).toHaveLength(1)
    expect(filterOfficial(cards, 'salto,montevideo')).toHaveLength(2)
    expect(filterOfficial(cards, '')).toHaveLength(2)
    expect(departmentSlug('Río Negro')).toBe('rio-negro')
  })

  it('gives directions only when it knows where', () => {
    const [nowhere, listed] = officialBrandView(TINY, [], 'fiat', [])!.cards
    expect(officialMapsUrl(nowhere!)).toBeNull()
    expect(officialMapsUrl(listed!)).toContain('query_place_id=place-uno')
    expect(officialPhoneHref('099 183 479')).toBe('tel:+59899183479')
    expect(officialPhoneHref('4733 2211')).toBe('tel:+59847332211')
  })

  it('sends a brand without a page to the front page', () => {
    expect(officialServicesLink('fiat').to).toBe(officialBrandPath('fiat'))
    expect(officialServicesLink('kia').to).toBe(OFFICIAL_SERVICES_PATH)
    expect(officialServicesLink(undefined).to).toBe(OFFICIAL_SERVICES_PATH)
  })

  it('explains the body shops only where there is one', () => {
    const ids = (list: readonly { id?: string }[]) => list.map(item => item.id)
    expect(ids(officialBrandFaq(false))).not.toContain('chapa')
    expect(ids(officialBrandFaq(true))).toContain('chapa')
    expect(new Set(ids(OFFICIAL_HUB_FAQ)).size).toBe(OFFICIAL_HUB_FAQ.length)
  })
})

describe('the workshops directory', () => {
  it('says which brands name each business', () => {
    const snapshot = {
      entries: [entry('place-uno'), entry('place-otro')],
    } as unknown as NegociosSnapshot
    const [one, other] = withOfficialServices(snapshot, TINY, []).entries
    expect(one!.official!.map(brand => brand.name)).toEqual(['Fiat', 'Opel'])
    expect(other!.official).toBeUndefined()
  })
})
