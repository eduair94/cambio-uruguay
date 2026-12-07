import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { propertySaleMoney, propertySaleNumber } from '../../utils/propertySales'
import {
  SALE_MAP_CARDS_MAX,
  SALE_MAP_MAX_POINTS,
  parseSaleMapBox,
  propertySalePinLabel,
  saleMapBoxFilter,
  saleMapBoxParam,
  saleMapLeftArea,
  saleMapOffersSearch,
  saleMapVisibleIds,
} from '../../utils/propertySalesMap'
import type { GeoBox } from '../../utils/mapFit'

// A box over Montevideo's centre and coast.
const CITY: GeoBox = [-34.95, -56.25, -34.85, -56.1]

describe('the price written on a pin', () => {
  it('rounds thousands and keeps the currency', () => {
    expect(propertySalePinLabel({ amount: 173_400, currency: 'USD' })).toBe('U$S 173k')
    expect(propertySalePinLabel({ amount: 2_650_000, currency: 'UYU' })).toBe('$ 2,65M')
    expect(propertySalePinLabel({ amount: 89_600, currency: 'USD' })).toBe('U$S 90k')
  })

  it('writes millions with up to two decimals, in the language of the page', () => {
    expect(propertySalePinLabel({ amount: 1_250_000, currency: 'USD' })).toBe('U$S 1,25M')
    expect(propertySalePinLabel({ amount: 1_250_000, currency: 'USD' }, 'en')).toBe('U$S 1.25M')
    expect(propertySalePinLabel({ amount: 3_000_000, currency: 'USD' })).toBe('U$S 3M')
  })

  it('never writes «1000k»: from 999.500 it is a million', () => {
    expect(propertySalePinLabel({ amount: 999_499, currency: 'USD' })).toBe('U$S 999k')
    expect(propertySalePinLabel({ amount: 999_500, currency: 'USD' })).toBe('U$S 1M')
  })

  it('keeps a small amount whole instead of «0k»', () => {
    expect(propertySalePinLabel({ amount: 950, currency: 'USD' })).toBe('U$S 950')
  })

  it('stays short enough for a pill, whatever the price', () => {
    for (const amount of [1, 999, 45_000, 173_400, 999_999, 1_234_567, 987_654_321])
      expect(propertySalePinLabel({ amount, currency: 'USD' }).length).toBeLessThanOrEqual(12)
  })
})

describe('the box of «search this area»', () => {
  it('round-trips through the query parameter', () => {
    const param = saleMapBoxParam(CITY)
    expect(param).toBe('-34.95000,-56.25000,-34.85000,-56.10000')
    expect(parseSaleMapBox(param)).toEqual(CITY)
  })

  it('refuses what is not a box', () => {
    for (const value of [
      undefined,
      null,
      42,
      '',
      '1,2,3',
      '1,2,3,4,5',
      'a,b,c,d',
      '-34.9,,-34.8,-56.1',
      // South above north, west right of east: no area.
      '-34.85,-56.25,-34.95,-56.10',
      '-34.95,-56.10,-34.85,-56.25',
      '-34.9,-56.2,-34.9,-56.1',
      'x'.repeat(200),
    ])
      expect(parseSaleMapBox(value), String(value)).toBeNull()
  })

  it('refuses a box that does not touch Uruguay, and trims one that sticks out', () => {
    // Buenos Aires province, west of the band.
    expect(parseSaleMapBox('-36,-62,-35.6,-59')).toBeNull()
    expect(parseSaleMapBox('40,-4,41,-3')).toBeNull()
    // A country-wide view from a zoomed-out map: clamped to the catalogue's own band.
    expect(parseSaleMapBox('-40,-70,-20,-40')).toEqual([-35.5, -58.6, -30, -53])
  })

  it('becomes a match on the published coordinate', () => {
    expect(saleMapBoxFilter(CITY)).toEqual({
      'geo.lat': { $gte: -34.95, $lte: -34.85 },
      'geo.lng': { $gte: -56.25, $lte: -56.1 },
    })
  })
})

describe('when the map offers «search this area»', () => {
  const moved = (bounds: GeoBox) => ({ bounds, user: true })
  const POCITOS: GeoBox = [-34.92, -56.17, -34.9, -56.14]

  it('never while the camera is where the automatic framing left it', () => {
    expect(saleMapOffersSearch({ bounds: CITY, user: false }, null, true)).toBe(false)
    expect(saleMapOffersSearch(null, null, true)).toBe(false)
  })

  it('with every located advert already drawn, there is nothing to ask for', () => {
    expect(saleMapOffersSearch(moved(POCITOS), null, false)).toBe(false)
  })

  it('offers it once somebody moves a map that could not draw them all', () => {
    expect(saleMapOffersSearch(moved(POCITOS), null, true)).toBe(true)
  })

  it('after an area search, only when the camera leaves that area', () => {
    expect(saleMapOffersSearch(moved(CITY), CITY, false)).toBe(false)
    // A small pan: nine tenths of the screen are still inside.
    expect(saleMapOffersSearch(moved([-34.95, -56.245, -34.85, -56.095]), CITY, false)).toBe(false)
    // Half a screen to the east.
    expect(saleMapOffersSearch(moved([-34.95, -56.175, -34.85, -56.025]), CITY, false)).toBe(true)
    // Zoomed out: the screen shows more than was asked for.
    expect(saleMapOffersSearch(moved([-35.2, -56.6, -34.6, -55.7]), CITY, false)).toBe(true)
  })

  it('zooming in asks again only if the area itself was capped', () => {
    expect(saleMapOffersSearch(moved(POCITOS), CITY, false)).toBe(false)
    expect(saleMapOffersSearch(moved(POCITOS), CITY, true)).toBe(true)
  })

  it('a screen with no area never counts as having left', () => {
    expect(saleMapLeftArea([-34.9, -56.2, -34.9, -56.1], CITY)).toBe(false)
  })
})

describe('the adverts on screen', () => {
  const points = [
    { key: 'infocasas-1', lat: -34.9, lng: -56.16 },
    { key: 'infocasas-2', lat: -34.4, lng: -55.2 },
    { key: 'casasweb-3', lat: -34.91, lng: -56.2 },
    { key: 'infocasas-4', lat: -34.95, lng: -56.25 },
  ]

  it('keeps the order of the search and counts the edges', () => {
    expect(saleMapVisibleIds(points, CITY)).toEqual(['infocasas-1', 'casasweb-3', 'infocasas-4'])
  })

  it('stops at the limit', () => {
    expect(saleMapVisibleIds(points, CITY, 2)).toEqual(['infocasas-1', 'casasweb-3'])
  })
})

describe('the caps', () => {
  it('draws thousands of pins and asks for a screenful of cards', () => {
    expect(SALE_MAP_MAX_POINTS).toBe(3000)
    expect(SALE_MAP_CARDS_MAX).toBe(24)
  })
})

describe('counts on the sales directory and its map', () => {
  it('groups four digits too: «3.000 de 5.294», never «3000»', () => {
    expect(propertySaleNumber(3000)).toBe('3.000')
    expect(propertySaleNumber(14_357)).toBe('14.357')
    expect(propertySaleNumber(999)).toBe('999')
    expect(propertySaleNumber(3000, 'en')).toBe('3,000')
    expect(propertySaleNumber(3000, 'pt')).toBe('3.000')
    expect(propertySaleMoney(1500)).toBe('U$S 1.500')
  })

  it('no sales component formats a count with the bare locale', () => {
    // `toLocaleString('es')` leaves four digits ungrouped: the map read «3000» next to «10.631».
    for (const name of ['Directory', 'MapBrowser', 'SearchFilters']) {
      const source = readFileSync(
        join(__dirname, `../../components/property-sales/${name}.vue`),
        'utf8'
      )
      expect(source, name).not.toMatch(/\.toLocaleString\(/)
    }
  })
})
