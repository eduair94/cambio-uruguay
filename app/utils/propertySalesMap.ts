import type { GeoBox } from './mapFit'
import type { PropertySaleMoney } from './propertySales'

/**
 * What the sale map needs that the list does not: the price written short enough to fit on a pin,
 * the name a pin announces, the box a "search this area" request carries, and which pins are inside
 * what the visitor is looking at.
 *
 * Pure on purpose (no Leaflet, no Vue): the server route and the component share it.
 */

/** Pins drawn at once. The route never answers with more; the component says so when it is hit. */
export const SALE_MAP_MAX_POINTS = 3000
/** Cards the list beside the map asks for at once (server/api/property-sales/tarjetas.get.ts). */
export const SALE_MAP_CARDS_MAX = 24

const LOCALE_TAG = { en: 'en-US', pt: 'pt-BR' } as const
const localeTag = (locale: string) => LOCALE_TAG[locale as keyof typeof LOCALE_TAG] ?? 'es-UY'

/**
 * The price on a pin: «U$S 173k», «U$S 1,25M».
 *
 * A map of prices is read by comparing many at once, and a pin is as wide as its text: the whole
 * figure («U$S 1.250.000») covers its neighbours. Thousands are rounded to the nearest thousand and
 * millions keep up to two decimals, so the pin never claims more precision than it shows; the exact
 * amount is in the pin's accessible name and in the advert's panel.
 */
export function propertySalePinLabel(price: PropertySaleMoney, locale = 'es'): string {
  const symbol = price.currency === 'USD' ? 'U$S' : '$'
  const amount = price.amount
  if (!(amount >= 1000)) return `${symbol} ${Math.round(amount || 0)}`
  // 999.500 rounds to «1.000k»: from there it is written in millions.
  if (amount < 999_500) return `${symbol} ${Math.round(amount / 1000)}k`
  const millions = new Intl.NumberFormat(localeTag(locale), { maximumFractionDigits: 2 }).format(
    amount / 1_000_000
  )
  return `${symbol} ${millions}M`
}

/**
 * The box a "search this area" request carries, as `south,west,north,east` with five decimals
 * (about a metre: more would only make every pan a different cache entry).
 */
export function saleMapBoxParam(box: GeoBox): string {
  return box.map(value => value.toFixed(5)).join(',')
}

/**
 * Reads that parameter back. `null` for anything that is not four finite numbers describing a box
 * with some area that touches Uruguay: a malformed box must not become a query that matches
 * nothing (an empty map reads as "no adverts here").
 */
export function parseSaleMapBox(value: unknown): GeoBox | null {
  if (typeof value !== 'string' || value.length > 80) return null
  const parts = value.split(',')
  if (parts.length !== 4) return null
  const [south, west, north, east] = parts.map(part => (part.trim() === '' ? NaN : Number(part)))
  if (![south, west, north, east].every(Number.isFinite)) return null
  if (!(south! < north!) || !(west! < east!)) return null
  // The catalogue only holds points inside this band (utils/propertySalesQuery.ts).
  if (north! < -35.5 || south! > -30 || east! < -58.6 || west! > -53) return null
  return [
    Math.max(south!, -35.5),
    Math.max(west!, -58.6),
    Math.min(north!, -30),
    Math.min(east!, -53),
  ]
}

/** The Mongo match for adverts whose published coordinate falls inside the box. */
export function saleMapBoxFilter(box: GeoBox): Record<string, unknown> {
  return {
    'geo.lat': { $gte: box[0], $lte: box[2] },
    'geo.lng': { $gte: box[1], $lte: box[3] },
  }
}

/**
 * Has the camera left the area the pins were asked for? True once a tenth of what is on screen
 * lies outside it (or the screen shows more than the area held), which is when "search this area"
 * would bring something new. Zooming IN never asks: everything visible was already requested.
 */
export function saleMapLeftArea(view: GeoBox, searched: GeoBox): boolean {
  const height = view[2] - view[0]
  const width = view[3] - view[1]
  if (!(height > 0) || !(width > 0)) return false
  const overlapHeight = Math.min(view[2], searched[2]) - Math.max(view[0], searched[0])
  const overlapWidth = Math.min(view[3], searched[3]) - Math.max(view[1], searched[1])
  const inside = Math.max(0, overlapHeight) * Math.max(0, overlapWidth)
  return inside / (height * width) < 0.9
}

/** The ids of the points inside the box, in the order given (the search's own order). */
export function saleMapVisibleIds(
  points: ReadonlyArray<{ key: string; lat: number; lng: number }>,
  view: GeoBox,
  limit = Infinity
): string[] {
  const ids: string[] = []
  for (const point of points) {
    if (ids.length >= limit) break
    if (
      point.lat >= view[0] &&
      point.lat <= view[2] &&
      point.lng >= view[1] &&
      point.lng <= view[3]
    )
      ids.push(point.key)
  }
  return ids
}

const boxArea = (box: GeoBox) => Math.max(0, box[2] - box[0]) * Math.max(0, box[3] - box[1])

/**
 * Should the map offer "search this area"?
 *
 * Only once somebody moved the camera (`user`), and only when asking again would bring something:
 *  - nothing was asked by area yet and the search has more located adverts than pins (`capped`);
 *  - the camera left the area the pins were asked for;
 *  - the camera is well inside that area and the area itself held more adverts than pins.
 */
export function saleMapOffersSearch(
  view: { bounds: GeoBox; user: boolean } | null,
  searched: GeoBox | null,
  capped: boolean
): boolean {
  if (!view || !view.user) return false
  if (!searched) return capped
  if (saleMapLeftArea(view.bounds, searched)) return true
  return capped && boxArea(view.bounds) < boxArea(searched) * 0.5
}
