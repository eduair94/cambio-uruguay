import { describe, expect, it, vi } from 'vitest'
import { landCard, landCoverage, landListing, landZone } from '../../server/utils/landPublic'
import {
  LAND_NOW,
  LAND_NO_FACTS,
  landCardOf,
  landComparison,
  landMeta,
  landRow,
  landZoneOf,
} from './helpers/landRows'

vi.setSystemTime(LAND_NOW)

const READ = '2026-12-26T11:00:00.000Z'
const PROFILE = 'https://www.infocasas.com.uy/inmobiliarias/perfil/10-uno'
const range = { q25Usd: 1, q75Usd: 2, n: 9 }

/** Every optional object of a row filled in. */
const full = () =>
  landRow({
    key: 'infocasas-9',
    image: 'https://fotos.example/1.jpg',
    images: ['https://fotos.example/1.jpg', 'https://fotos.example/2.jpg'],
    description: 'Lindo lote',
    geo: { lat: -34.9, lng: -54.9, precision: 'approximate' },
    history: [{ day: '2026-12-01', usd: 60_000 }],
    cut: { fromUsd: 70_000, day: '2026-12-20', pct: 14 },
    twins: ['infocasas-10'],
    soil: { category: 'urbano', instrument: 'Plan', flood: null, readAt: READ },
    compare: landComparison({ keys: ['infocasas-11'] }),
    rent: {
      bedrooms: 2,
      houseUsd: 180_000,
      houseM2: 80,
      houses: 12,
      roomUsdM2: 1_500,
      annual: { ...range, rentUsd: 700, summerMarket: false },
      january: { ...range, usd: 3_000 },
      place: 'La Barra',
    },
    growth: {
      place: 'La Barra',
      own: true,
      dwellings2011: 100,
      dwellings2023: 200,
      dwellingsPct: 100,
      builtSince2015Pct: 30,
      emptyPct: 40,
      emptyMedianM2: 700,
    },
    opportunity: { level: 'solid', reasons: ['price'] },
    agency: {
      version: 1,
      key: 'infocasas:10',
      name: 'Uno',
      profileUrl: PROFILE,
      observedAt: READ,
    },
  })

/** The same value with a private field in every object inside it. */
function spied(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(spied)
  if (!value || typeof value !== 'object') return value
  return {
    ...Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, spied(inner)])),
    secreto: 'SECRETO',
  }
}

describe('what a stored land lets out', () => {
  it('leaves behind any field added to storage, however deep', () => {
    const row = spied({ ...full(), hash: 'SECRETO', _id: 'SECRETO', sellerKey: 'SECRETO' })
    expect(JSON.stringify(row).match(/SECRETO/g)!.length).toBeGreaterThan(15)
    expect(JSON.stringify(landCard(row as never))).not.toContain('SECRETO')
    expect(JSON.stringify(landListing(row as never))).not.toContain('SECRETO')
    const zone = landZoneOf('maldonado/x', {
      lots: {
        n: 9,
        sellers: 4,
        p25UsdM2: 1,
        medianUsdM2: 2,
        p75UsdM2: 3,
        medianUsd: 4,
        medianM2: 5,
      },
    })
    expect(landZone(spied(zone) as never)).toEqual(zone)
    const meta = spied(landMeta({ usdUyu: 41 })) as never
    expect(JSON.stringify(landCoverage(meta, [landCardOf()]))).not.toContain('SECRETO')
  })

  it('loses nothing of what it does publish', () => {
    const row = full()
    const { rank: _rank, twins, compare, images, description, history, ...rest } = row
    const { places: _places, keys: _keys, ...comparison } = compare!
    const listing = landListing(row)
    expect(listing).toMatchObject({ ...rest, compare: comparison, description, images, history })
    expect(listing.twins).toBe(twins.length)
    expect(landCard(row)).not.toHaveProperty('description')
    expect(landCard(row).compare).not.toHaveProperty('keys')
  })

  it('never carries the phone or the e-mail of who sells, in a list or in the advert', () => {
    const publicContact = {
      version: 1 as const,
      name: 'Uno',
      channels: (['phone', 'whatsapp', 'email'] as const).map(kind => ({
        kind,
        value: kind === 'email' ? 'ventas@example.com' : '+59899123456',
        sourceUrl: PROFILE,
        observedAt: READ,
      })),
    }
    const row = { ...full(), publicContact }
    for (const answer of [landCard(row), landListing(row)]) {
      expect(answer).not.toHaveProperty('publicContact')
      expect(JSON.stringify(answer)).not.toMatch(/99123456|ventas@/)
      expect(answer.agency?.key).toBe('infocasas:10')
    }
  })

  it('says it is the owner only when the advert does and no agency signs it', () => {
    const ownerDirect = {
      declared: true as const,
      evidence: 'advert_text' as const,
      sourceUrl: 'https://www.infocasas.com.uy/terreno/infocasas-1',
      observedAt: READ,
    }
    expect(landCardOf({ ownerDirect, sellerType: 'particular' }).ownerDirect).toEqual(ownerDirect)
    expect(landCard({ ...full(), ownerDirect }).ownerDirect).toBeNull()
  })

  it('does not publish an address a browser should not open', () => {
    const row = landRow({
      url: 'javascript:alert(1)',
      image: 'https://user:pass@fotos.example/1.jpg',
      images: ['data:text/html,x', 'https://fotos.example/2.jpg', '', null as never],
    })
    expect(landListing(row)).toMatchObject({
      url: '',
      image: null,
      images: ['https://fotos.example/2.jpg'],
    })
  })

  it('reads a row that lacks every optional field as «no data»', () => {
    const { key, source, url, title, kind, price, department, sellerType } = landRow()
    const seen = { firstSeen: READ, freshAt: READ, lastSeen: READ }
    const bare = { key, source, url, title, kind, price, department, sellerType, ...seen }
    const answer = landListing(bare as never)
    expect(answer).toMatchObject({
      area: null,
      usdM2: null,
      zones: [],
      zone: null,
      place: '',
      sellerName: '',
      conditions: [],
      facts: LAND_NO_FACTS,
      photos: 0,
      twins: 0,
      compare: null,
      rent: null,
      opportunity: null,
      images: [],
      history: [],
      description: '',
    })
    expect(Object.entries(answer).filter(([, value]) => value === undefined)).toEqual([])
  })

  it('carries the first photos of each advert, and the video only when it is one of YouTube', () => {
    const urls = Array.from({ length: 9 }, (_, index) => `https://fotos.example/${index}.jpg`)
    expect(landCard(landRow({ images: urls })).pictures).toEqual(urls.slice(0, 3))
    // The database cuts them for the directory, which never reads the gallery.
    const cut = { ...landRow(), images: undefined as never, pictures: [urls[0]!, 'data:x'] }
    expect(landCard(cut).pictures).toEqual([urls[0]])
    expect(landListing(landRow({ videoId: 'ldS4kkHqvjA' })).videoId).toBe('ldS4kkHqvjA')
    expect(landListing(landRow({ videoId: 'x"><script>' })).videoId).toBeNull()
    expect(landListing(landRow()).videoId).toBeNull()
  })
  it('counts the photos the list does not carry', () => {
    expect(landCard({ ...landRow(), photos: 12, images: undefined as never }).photos).toBe(12)
    expect(landCard(landRow({ images: ['a', 'b'] })).photos).toBe(2)
  })
})

describe('the coverage of the directory', () => {
  it('counts what is in it and dates each portal, also the one the job has no date for', () => {
    const cards = [
      landCardOf(),
      landCardOf({ key: 'casasweb-1', source: 'casasweb', kind: 'campo' }),
      landCardOf({ key: 'casasweb-2', source: 'casasweb' }),
    ]
    expect(landCoverage(landMeta({ total: 99 }), cards)).toMatchObject({
      total: 3,
      kinds: { terreno: 2, chacra: 0, campo: 1 },
      sources: [
        { source: 'infocasas', adverts: 1, readAt: READ },
        { source: 'casasweb', adverts: 2, readAt: null },
      ],
    })
  })
})
