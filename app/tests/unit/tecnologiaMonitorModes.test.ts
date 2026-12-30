import { describe, expect, it } from 'vitest'
import {
  tecnologiaListInMemory,
  tecnologiaMatch,
  tecnologiaNormalizeQuery,
  tecnologiaSpecChips,
  type TecnologiaPublicListing,
  type TecnologiaSpecs,
} from '../../utils/tecnologia'
import { computerFilterMatches } from '../../utils/computadoras'

const today = '2026-12-29'
const monitor = (listingId: string, specs: TecnologiaSpecs): TecnologiaPublicListing =>
  ({
    listingId,
    category: 'monitor',
    title: listingId,
    variant: 'gamer',
    condition: 'new',
    brandKey: 'fake',
    source: 'store',
    sellerKey: 'fake',
    priceUyu: 1000,
    lastSeen: today,
    suspect: false,
    specs,
  }) as unknown as TecnologiaPublicListing

const msi = monitor('MSI MAG275UPD', {
  resolucion: '4k',
  hz: 288,
  modosPantalla: { '4k': 144, fhd: 288 },
})
const gigabyte = monitor('Gigabyte M27UP', {
  resolucion: '4k',
  hz: 320,
  modosPantalla: { '4k': 160, fhd: 320 },
})
const samsung = monitor('Samsung G80SH', {
  resolucion: '4k',
  hz: 240,
  modosPantalla: { '4k': 240 },
})
const uncertain = monitor('Ambiguo', {
  resolucion: '4k',
  hz: 360,
  modosPantalla: { '4k': null },
})
const legacy = monitor('Legacy', { resolucion: '4k', hz: 288 })
const rows = [msi, gigabyte, samsung, uncertain, legacy]
const query = (resolucion: string, hzMin: number | null) =>
  tecnologiaNormalizeQuery(
    { resolucion, ...(hzMin == null ? {} : { hzMin: String(hzMin) }) },
    'monitor'
  )
const results = (resolucion: string, hzMin: number | null) =>
  tecnologiaListInMemory(rows, null, query(resolucion, hzMin), today)

describe('monitor resolution and refresh rate refer to the same mode', () => {
  it('keeps genuine 4K/240, rejects both dual-mode false positives and unknown/legacy pairs', () => {
    expect(results('4k', 240).items.map(row => row.listingId)).toEqual([samsung.listingId])
    expect(results('4k', 165).items.map(row => row.listingId)).toEqual([samsung.listingId])
  })

  it('finds high-refresh FHD modes and counts each resolution against the same rate filter', () => {
    expect(
      results('fhd', 240)
        .items.map(row => row.listingId)
        .sort()
    ).toEqual([gigabyte.listingId, msi.listingId].sort())
    const facets = results('4k', 240).facets.resolucion
    expect(facets.find(f => f.value === '4k')?.count).toBe(1)
    expect(facets.find(f => f.value === 'fhd')?.count).toBe(2)
    expect(facets.find(f => f.value === 'qhd')?.count).toBe(0)
  })

  it('keeps resolution-only and Hz-only searches; multiple resolutions match either mode', () => {
    expect(results('4k', null).total).toBe(5)
    expect(results('', 240).total).toBe(5)
    expect(results('4k,fhd', 240).total).toBe(3)
  })

  it('shares the database predicate used by alerts, without mismatching two modes', () => {
    const match = tecnologiaMatch(query('4k', 240), today, 3)
    expect(computerFilterMatches(match, msi)).toBe(false)
    expect(computerFilterMatches(match, gigabyte)).toBe(false)
    expect(computerFilterMatches(match, samsung)).toBe(true)
    expect(computerFilterMatches(match, legacy)).toBe(false)
  })

  it('labels explicit modes together and never silently attaches a maximum to 4K', () => {
    expect(tecnologiaSpecChips(msi)).toEqual(['4K / 144 Hz', 'Full HD / 288 Hz'])
    expect(tecnologiaSpecChips(gigabyte)).toEqual(['4K / 160 Hz', 'Full HD / 320 Hz'])
    expect(tecnologiaSpecChips(samsung)).toEqual(['4K / 240 Hz'])
    expect(tecnologiaSpecChips(uncertain)).toEqual(['4K', '360 Hz máx. (modo sin confirmar)'])
    expect(tecnologiaSpecChips(legacy)).toEqual(['4K', '288 Hz máx. (modo sin confirmar)'])
  })
})
