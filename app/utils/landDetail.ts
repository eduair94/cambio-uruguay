// What only the page of one land advert works out: its title without the shouting, its head for a search
// engine, the facts as pairs, the scale of the comparison and its price over time. PURE module.
import {
  LAND_DEALS_PATH,
  LAND_FEATURES,
  LAND_PATH,
  LAND_SOILS,
  landSourceName,
  type LandCard,
  type LandListing,
  type LandZone,
} from './land'
import {
  LAND_HECTARE,
  LAND_SPREAD_SHOWN,
  landFullPlace,
  landKindLabel,
  landNumber as formatNumber,
  landPriceNotes,
  landPriceText,
  landSeaText,
  landSurface,
} from './landText'
import { seriesFromMarketLog, type PriceHistorySeries } from './priceHistory'

export const LAND_DETAIL_TITLE_MAX = 43
export const LAND_DETAIL_DESCRIPTION_MAX = 155

// --- The title -----------------------------------------------------------------------------------

/** One letter in, one letter out: a position found here is the same one in the text. */
const flat = (text: string): string =>
  [...text].map(letter => letter.normalize('NFD').charAt(0).toLowerCase() || letter).join('')

/** Writes a name of ours over the same name in the text, whatever its accents and capitals. */
function withName(text: string, name: string): string {
  const letters = [...text]
  const known = [...name]
  const inside = flat(text)
  const wanted = flat(name)
  const isWord = (letter: string | undefined) => letter !== undefined && /[\p{L}\d]/u.test(letter)
  for (let at = inside.indexOf(wanted); at !== -1; at = inside.indexOf(wanted, at + known.length))
    if (!isWord(letters[at - 1]) && !isWord(letters[at + known.length]))
      letters.splice(at, known.length, ...known)
  return letters.join('')
}

/** The seller's title in plain writing: no capitals throughout, no «¡¡!!», no drawings. */
export function landDetailTitle(
  land: Pick<LandCard, 'title' | 'kind' | 'place' | 'within' | 'department'>
): string {
  const clean = land.title
    .replace(/[\p{Extended_Pictographic}\p{Variation_Selector}\p{Join_Control}<>*¡!]+/gu, ' ')
    .replace(/([-–—_.,|/])\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/^[\s\-–—_.,|/]+|[\s\-–—_,|/]+$/g, '')
  if (!clean) return landKindLabel(land.kind)
  const letters = clean.match(/\p{L}/gu) ?? []
  const capitals = clean.match(/\p{Lu}/gu) ?? []
  if (letters.length < 8 || capitals.length / letters.length < 0.6) return clean
  const calm = clean
    .toLocaleLowerCase('es')
    .replace(/\bm2\b/g, 'm²')
    .replace(/\b(?:usd|ute|ose|fos|fot|ph)\b/g, word => word.toUpperCase())
    .replace(/\bu\$s/g, 'US$')
  const named = [land.department, land.within, land.place].filter(Boolean).reduce(withName, calm)
  return named.replace(/\p{L}/u, first => first.toLocaleUpperCase('es'))
}

/** What the advert offers and where, never what its seller shouts. */
export function landSeoTitle(
  land: Pick<LandCard, 'kind' | 'area' | 'place' | 'within' | 'department'>
): string {
  const kind = landKindLabel(land.kind)
  const place = land.place || land.within || land.department
  return (
    [
      ...(land.area && land.area.check !== 'conflict'
        ? [`${kind} de ${landSurface(land.area.m2)} en ${place}`]
        : []),
      `${kind} en venta en ${place}`,
      `${kind} en ${place}`,
    ].find(title => title.length <= LAND_DETAIL_TITLE_MAX) ?? `${kind} en venta en Uruguay`
  )
}

export function landSeoDescription(land: LandCard): string {
  const { main } = landPriceText(land.price)
  const { unit } = landPriceNotes(land)
  const surface =
    land.area && land.area.check !== 'conflict' ? ` de ${landSurface(land.area.m2)}` : ''
  const parts = [
    `${landKindLabel(land.kind)}${surface} en ${landFullPlace(land)}.`,
    ` Pide ${main.charAt(0).toLowerCase() === 'd' ? main.replace('Desde', 'desde') : main}${unit && `, ${unit}`}.`,
    ...(landComparison(land)
      ? [' Comparado con terrenos parecidos de otros anunciantes.']
      : [' Con el mapa y el enlace al aviso original.']),
  ]
  let text = ''
  for (const part of parts)
    if (text.length + part.length <= LAND_DETAIL_DESCRIPTION_MAX) text += part
  return text.trim()
}

// --- The facts -----------------------------------------------------------------------------------

export interface LandFact {
  label: string
  value: string
}

/** Always answered: whoever buys land asks for these three first. */
const SERVICES = ['agua', 'luz', 'saneamiento'] as const
const YES = 'Sí'

/** What the advert says, one pair each. A service it does not name is «Sin dato», never a no. */
export function landDetailFacts(land: LandCard): LandFact[] {
  const { facts } = land
  const service = { agua: facts.water, luz: facts.power, saneamiento: facts.sewer }
  const rows: Array<[string, string | 0 | false | null | undefined]> = [
    ['Tipo', landKindLabel(land.kind)],
    ['Superficie', land.area ? landSurface(land.area.m2) : 'Sin dato'],
    ['Frente', facts.frontM && `${formatNumber(facts.frontM, 1)} m`],
    ['Fondo', facts.depthM && `${formatNumber(facts.depthM, 1)} m`],
    ['Construido', land.builtM2 && `${formatNumber(land.builtM2)} m²`],
    ...LAND_FEATURES.map(({ id, label, has }): [string, string | false] => {
      const asked = SERVICES.find(name => name === id)
      if (!asked) return [label, has(land) && YES]
      if (service[asked] === null) return [label, 'Sin dato']
      return [label, service[asked] ? YES : 'Dice que no tiene']
    }),
    ['Mar', landSeaText(land)],
    ['Suelo', LAND_SOILS.find(({ id }) => id === facts.category)?.label],
    ['Ocupación del suelo (FOS)', facts.fos !== null && `${formatNumber(facts.fos, 1)} %`],
    ['Ocupación total (FOT)', facts.fot !== null && `${formatNumber(facts.fot, 1)} %`],
    ['Altura permitida', facts.heightM && `${formatNumber(facts.heightM, 1)} m`],
    ['Pisos permitidos', facts.floors && formatNumber(facts.floors)],
    ['Índice Coneat', facts.coneat && formatNumber(facts.coneat)],
  ]
  return rows.flatMap(([label, value]) => (value ? [{ label, value }] : []))
}

// --- The comparison ------------------------------------------------------------------------------

/** From here up the similar adverts agree so little that their middle is only a hint. */
export const LAND_SPREAD_LOOSE = 0.6

/** The comparison the page draws, or `null` when a figure would say nothing. */
export const landComparison = (land: Pick<LandCard, 'compare' | 'usdM2'>) =>
  land.compare && land.usdM2 !== null && land.compare.spread <= LAND_SPREAD_SHOWN
    ? land.compare
    : null

/** Why there is no comparison, in one sentence. */
export function landNoComparison(land: LandCard): string {
  if (land.kind === 'campo')
    return 'No comparamos campos: su precio depende de la calidad del suelo, y los avisos casi nunca la dicen.'
  if (land.price.from)
    return 'El aviso ofrece varios terrenos y publica el precio del más barato: no hay un solo precio para comparar.'
  if (land.area?.check === 'conflict')
    return 'El aviso da dos superficies distintas: sin saber cuál es, compararlo sería inventar.'
  if (!land.area)
    return 'El aviso no aclara la superficie: sin ella no se puede comparar el precio.'
  if (land.compare)
    return 'Los terrenos parecidos piden precios muy distintos entre sí: compararlo con ellos no diría nada.'
  return 'No encontramos suficientes terrenos parecidos de otros anunciantes en la zona para comparar el precio.'
}

export interface LandScale {
  min: number
  max: number
  band: [number, number]
  median: number
  value: number
}
/** This land among the similar ones, in the unit its kind is talked about: the m² or the hectare. */
export function landCompareScale(
  land: Pick<LandCard, 'compare' | 'usdM2' | 'kind'>
): LandScale | null {
  const compare = landComparison(land)
  if (!compare || land.usdM2 === null) return null
  const unit = land.kind === 'terreno' ? 1 : LAND_HECTARE
  const [p25, median, p75, value] = [compare.p25, compare.median, compare.p75, land.usdM2].map(
    usdM2 => usdM2 * unit
  ) as [number, number, number, number]
  const low = Math.min(p25, value)
  const high = Math.max(p75, value)
  const air = (high - low) * 0.15 || high * 0.15
  return { min: Math.max(0, low - air), max: high + air, band: [p25, p75], median, value }
}

/** Whether a path is a search of land, in any language: only then «volver» is the browser's «back». */
export function landIsSearch(fullPath: unknown): boolean {
  if (typeof fullPath !== 'string') return false
  const path = fullPath
    .replace(/[?#].*$/, '')
    .replace(/^\/[a-z]{2}(?:-[a-z]{2})?(?=\/)/i, '')
    .replace(/\/+$/, '')
  return (
    [LAND_PATH, LAND_DEALS_PATH].includes(path) ||
    /^\/(?:terrenos-en-venta\/[^/]+|(?:chacras|campos)-en-venta)$/.test(path)
  )
}

// --- The map, the price over time and an advert that left ----------------------------------------

export type LandSpot = { lat: number; lng: number } & (
  | { kind: 'point' }
  /** What the advert publishes is a place around the point, drawn as a circle. */
  | { kind: 'around' | 'shared'; radiusM: number }
  | { kind: 'zone'; zone: LandZone }
)
/** The circle InfoCasas draws for a zone: 76 px across at zoom 16 (measured on its page, 2026-12-28). */
const AROUND_M = 75
/** A point several adverts share can be the entrance of a development or the middle of a place. */
const SHARED_M = 300
/** What the advert publishes, as exactly as it says it; without a point, the middle of its zone. */
export function landSpot(land: Pick<LandCard, 'geo'>, zone: LandZone | null): LandSpot | null {
  if (land.geo) {
    const { lat, lng, precision, around } = land.geo
    if (precision === 'shared') return { kind: 'shared', lat, lng, radiusM: SHARED_M }
    return around ? { kind: 'around', lat, lng, radiusM: AROUND_M } : { kind: 'point', lat, lng }
  }
  if (zone && zone.lat !== null && zone.lng !== null)
    return { kind: 'zone', lat: zone.lat, lng: zone.lng, zone }
  return null
}

/**
 * What the map of a search opens on arriving (`?ver=`): the pin of the advert or, when it shares its
 * point or has none, the marker of its place. Empty when the map cannot show it.
 */
export const landMapTarget = (land: Pick<LandCard, 'key' | 'geo' | 'zone'>): string =>
  land.geo?.precision === 'approximate' ? land.key : (land.zone ?? '')

/** Only when the seller changed it: one price is not a history. */
export function landPriceSeries(
  land: Pick<LandListing, 'key' | 'history' | 'firstSeen' | 'lastSeen'>
): PriceHistorySeries | null {
  const series = seriesFromMarketLog({
    advertId: land.key,
    points: land.history.map(({ day, usd }) => ({ d: day, p: usd, c: 'USD' })),
    firstSeen: land.firstSeen,
    lastSeen: land.lastSeen,
  })
  return series && series.points.length > 1 ? series : null
}

/** The zone of an advert that is gone, when the 404 of /api/land/ficha says it. */
export function landGoneZone(error: unknown): string {
  const read = (value: unknown, name: string): unknown =>
    value && typeof value === 'object' ? (value as Record<string, unknown>)[name] : undefined
  const body = read(error, 'data')
  const zone = read(read(body, 'data'), 'zone') ?? read(body, 'zone')
  return typeof zone === 'string' && /^[a-z0-9-]{2,40}\/[a-z0-9-]{2,60}$/.test(zone) ? zone : ''
}

/** Structured data of the advert: what it says, with the advert itself as the source. */
export function landListingNode(
  land: LandListing,
  url: string,
  pictures: readonly string[]
): Record<string, unknown> {
  return {
    '@type': 'RealEstateListing',
    '@id': `${url}#listing`,
    url,
    name: landDetailTitle(land),
    ...(pictures.length ? { image: pictures } : {}),
    ...(land.publishedAt ? { datePosted: land.publishedAt } : {}),
    isBasedOn: land.url,
    provider: { '@type': 'Organization', name: landSourceName(land.source) },
    contentLocation: {
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        addressCountry: 'UY',
        addressRegion: land.department,
        ...(land.place ? { addressLocality: land.place } : {}),
      },
    },
    // «Desde US$ …» or the price of one hectare is not the price of what is offered here.
    ...(land.price.from || land.price.basis !== 'total'
      ? {}
      : {
          offers: {
            '@type': 'Offer',
            price: land.price.amount,
            priceCurrency: land.price.currency,
            url: land.url,
          },
        }),
  }
}
