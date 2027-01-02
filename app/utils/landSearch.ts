// A search over the whole land directory, in memory: ~10.000 light rows, one pass.
// The server keeps the rows (server/utils/landIndex.ts); this decides. PURE module.
import { advertEntryFits, type AdvertClaim } from './advertFacts'
import { multiFilterList } from './multiFilter'
import {
  LAND_FEATURES,
  LAND_FRESH_DAYS,
  LAND_KINDS,
  LAND_LEVELS,
  LAND_PER_PAGE,
  LAND_REASONS,
  LAND_SEA,
  LAND_SELLERS,
  LAND_SOILS,
  LAND_SOURCES,
  landCategory,
  type LandCard,
  type LandFacet,
  type LandFacetKey,
  type LandFacets,
  type LandMapResponse,
  type LandPoint,
  type LandQuery,
  type LandZone,
  type LandZoneMarker,
} from './land'
import { landShownComparison } from './landText'

/** The published rows, in their default order (the best opportunity first). */
export interface LandIndex {
  rows: readonly LandCard[]
  zones: ReadonlyMap<string, LandZone>
}

const DAY = 86_400_000
/** Facets with one entry per advertiser would be as long as the directory: the largest ones. */
const AGENCY_FACETS = 80

type Test = (card: LandCard) => boolean
type FilterKey = Exclude<keyof LandQuery, 'orden' | 'vista' | 'pagina'>

const between = (value: number | null, min: number | null, max: number | null) =>
  value !== null && (min === null || value >= min) && (max === null || value <= max)

/**
 * The conditions of a search, one per filter that is set. `words` are the adverts that carry the text
 * searched for (server/utils/landIndex.ts keeps the texts).
 */
function conditions(
  query: LandQuery,
  now: number,
  words: ReadonlySet<string> | null
): Array<[FilterKey, Test]> {
  const list: Array<[FilterKey, Test]> = []
  const add = (key: FilterKey, active: boolean, test: Test) => {
    if (active) list.push([key, test])
  }
  const set = (value: string) => new Set(multiFilterList(value))

  const departments = set(query.departamento)
  add('departamento', departments.size > 0, card => departments.has(card.department))
  const zones = set(query.zona)
  add('zona', zones.size > 0, card => card.zones.some(zone => zones.has(zone)))
  const kinds = set(query.tipo)
  add('tipo', kinds.size > 0, card => kinds.has(card.kind))
  add('preciomin', query.preciomin !== null || query.preciomax !== null, card =>
    between(card.price.usd, query.preciomin, query.preciomax)
  )
  // «Financia quien vende» asks for the down payment of that credit, not of the bank's.
  const credit: AdvertClaim[] = set(query.tiene).has('financia-casa') ? ['financia_casa'] : []
  add('entregamax', query.entregamax !== null, card =>
    advertEntryFits(card.advert, query.entregamax!, credit)
  )
  add('supmin', query.supmin !== null || query.supmax !== null, card =>
    between(card.area?.m2 ?? null, query.supmin, query.supmax)
  )
  add('m2min', query.m2min !== null || query.m2max !== null, card =>
    between(card.usdM2, query.m2min, query.m2max)
  )
  const features = LAND_FEATURES.filter(({ id }) => set(query.tiene).has(id))
  add('tiene', features.length > 0, card => features.every(({ has }) => has(card)))
  const bands: readonly string[] = LAND_SEA.find(({ id }) => id === query.mar)?.bands ?? []
  add('mar', bands.length > 0, card => card.facts.sea !== null && bands.includes(card.facts.sea))
  add('frente', query.frente !== null, card => (card.facts.frontM ?? 0) >= query.frente!)
  const soils = set(query.suelo)
  add('suelo', soils.size > 0, card => soils.has(landCategory(card)?.value ?? ''))
  const sellers = LAND_SELLERS.filter(({ id }) => set(query.vende).has(id))
  add('vende', sellers.length > 0, card => sellers.some(({ is }) => is(card)))
  const agencies = set(query.inmobiliaria)
  add('inmobiliaria', agencies.size > 0, card => agencies.has(card.agency?.key ?? ''))
  // The same land offered twice is one opportunity.
  add('oportunidades', query.oportunidades, card => card.opportunity !== null && !card.repeated)
  const reasons = LAND_REASONS.filter(({ id }) => set(query.motivo).has(id))
  add('motivo', reasons.length > 0, card =>
    reasons.some(({ reason }) => card.opportunity?.reasons.includes(reason) === true)
  )
  add('firmes', query.firmes, card => card.opportunity?.level === 'solid')
  // Only what the card says (landText.ts): where it shows no percentage there is nothing to filter by.
  add('debajo', query.debajo !== null, card => {
    const shown = landShownComparison(card)
    return shown !== null && shown.gapPct >= query.debajo!
  })
  add('bajo', query.bajo, card => card.cut !== null)
  add('libre', query.libre, card => card.building !== true)
  // Without a point nobody asked the map: «no data» is not «does not flood».
  add(
    'seco',
    query.seco,
    ({ soil, conditions }) =>
      soil !== null && soil.flood === null && !conditions.includes('floodable')
  )
  add('fotos', query.fotos, card => card.image !== null)
  const since = query.dias ? new Date(now - Number(query.dias) * DAY).toISOString() : ''
  add('dias', since !== '', card => card.freshAt >= since.slice(0, 10))
  const sources = set(query.fuente)
  add('fuente', sources.size > 0, card => sources.has(card.source))
  const keys = new Set(query.claves)
  add('claves', keys.size > 0, card => keys.has(card.key))
  add('q', words !== null, card => words!.has(card.key))
  return list
}

/** What a facet counts on each advert, and which filters it leaves aside so the reader can change them. */
const FACETS: Record<
  LandFacetKey,
  {
    ignores: readonly FilterKey[]
    values: (card: LandCard) => readonly string[]
  }
> = {
  departamento: {
    ignores: ['departamento', 'zona'],
    values: card => [card.department],
  },
  // Every place of the country: the menu narrows them to the departments picked before asking again.
  zona: { ignores: ['departamento', 'zona'], values: card => card.zones },
  tipo: { ignores: ['tipo'], values: card => [card.kind] },
  // Asked for all at once: each count is what is left after adding that one.
  tiene: {
    ignores: [],
    values: card => LAND_FEATURES.filter(({ has }) => has(card)).map(({ id }) => id),
  },
  suelo: {
    ignores: ['suelo'],
    values: card => [landCategory(card)?.value ?? ''],
  },
  vende: {
    ignores: ['vende'],
    values: card => LAND_SELLERS.filter(({ is }) => is(card)).map(({ id }) => id),
  },
  inmobiliaria: {
    ignores: ['inmobiliaria'],
    values: card => [card.agency?.key ?? ''],
  },
  oportunidades: {
    ignores: ['oportunidades', 'motivo', 'firmes'],
    values: card => (card.opportunity && !card.repeated ? [card.opportunity.level] : []),
  },
  motivo: {
    ignores: ['motivo'],
    values: card =>
      card.opportunity && !card.repeated
        ? LAND_REASONS.filter(({ reason }) => card.opportunity!.reasons.includes(reason)).map(
            ({ id }) => id
          )
        : [],
  },
  fuente: { ignores: ['fuente'], values: card => [card.source] },
}
const FACET_KEYS = Object.keys(FACETS) as LandFacetKey[]
const FACET_LIST = FACET_KEYS.map(key => ({ key, ...FACETS[key] }))
/** The most filters one facet leaves aside: past that, an advert counts for none. */
const MAX_IGNORED = Math.max(...FACET_KEYS.map(key => FACETS[key].ignores.length))

export const landEmptyFacets = (): LandFacets =>
  Object.fromEntries(FACET_KEYS.map(key => [key, []])) as unknown as LandFacets

/** A closed list, in its own order and without the options nobody has. */
const named = (
  counts: ReadonlyMap<string, number>,
  options: ReadonlyArray<{ id: string; label: string }>
): LandFacet[] =>
  options.flatMap(({ id, label }) =>
    counts.has(id) ? [{ value: id, label, count: counts.get(id)! }] : []
  )
const byCount = (a: LandFacet, b: LandFacet) =>
  b.count - a.count || a.label.localeCompare(b.label, 'es')

function facetLists(
  counts: Record<LandFacetKey, Map<string, number>>,
  zones: ReadonlyMap<string, LandZone>,
  agencies: ReadonlyMap<string, string>,
  /** Agencies searched for: always listed, or the page would not know their name. */
  picked: ReadonlySet<string>
): LandFacets {
  // «Centro» is in several departments: only then does its name need the department.
  const places = new Map<string, number>()
  for (const { place } of zones.values()) places.set(place, (places.get(place) ?? 0) + 1)
  const entries = (key: LandFacetKey) => [...counts[key]]
  return {
    departamento: entries('departamento')
      .map(([value, count]) => ({ value, label: value, count }))
      .sort(byCount),
    zona: entries('zona')
      .flatMap(([value, count]) => {
        const zone = zones.get(value)
        if (!zone) return []
        const label = places.get(zone.place)! > 1 ? `${zone.place}, ${zone.department}` : zone.place
        return [{ value, label, count }]
      })
      .sort(byCount),
    tipo: named(
      counts.tipo,
      LAND_KINDS.map(({ id, plural }) => ({ id, label: plural }))
    ),
    tiene: named(counts.tiene, LAND_FEATURES),
    suelo: named(counts.suelo, LAND_SOILS),
    vende: named(counts.vende, LAND_SELLERS),
    inmobiliaria: entries('inmobiliaria')
      .flatMap(([value, count]) =>
        agencies.has(value) ? [{ value, label: agencies.get(value)!, count }] : []
      )
      .sort(byCount)
      .filter(({ value }, index) => index < AGENCY_FACETS || picked.has(value)),
    oportunidades: named(counts.oportunidades, LAND_LEVELS),
    motivo: named(counts.motivo, LAND_REASONS),
    fuente: named(counts.fuente, LAND_SOURCES),
  }
}

/** What each order looks at, lowest first. Infinity = nothing to order by: last, both ways. */
const SORTS: Record<LandQuery['orden'], ((card: LandCard) => number) | null> = {
  // The rows already come in this order.
  oportunidad: null,
  recientes: card => -Date.parse(card.freshAt) || Infinity,
  precio: card => card.price.usd,
  'precio-desc': card => -card.price.usd,
  m2: card => card.usdM2 ?? Infinity,
  superficie: card => card.area?.m2 ?? Infinity,
  'superficie-desc': card => (card.area ? -card.area.m2 : Infinity),
}
/** Equal ones keep the default order, so a page never repeats or skips an advert. */
function sorted(rows: LandCard[], order: LandQuery['orden']): LandCard[] {
  const by = SORTS[order]
  if (!by) return rows
  return rows
    .map(card => ({ card, value: by(card) }))
    .sort((a, b) => (a.value === b.value ? 0 : a.value - b.value))
    .map(({ card }) => card)
}

/** Still on offer: a job that stopped must not leave old adverts looking alive. */
export const landIsFresh = (card: Pick<LandCard, 'lastSeen'>, now: number): boolean =>
  Date.parse(card.lastSeen) >= now - LAND_FRESH_DAYS * DAY

/** What every search reads of an advert, worked out once: half of its time went into it. */
interface Traits {
  seen: number
  /** Its value in each facet, in the order of FACET_LIST. */
  facets: ReadonlyArray<readonly string[]>
}
const traits = new WeakMap<LandCard, Traits>()
function traitsOf(card: LandCard): Traits {
  let found = traits.get(card)
  if (!found) {
    found = {
      seen: Date.parse(card.lastSeen),
      facets: FACET_LIST.map(({ values }) => values(card).filter(Boolean)),
    }
    traits.set(card, found)
  }
  return found
}

export interface LandSearchOptions {
  now: number
  /** The adverts that carry the text of `q`; null when nothing was written. */
  words?: ReadonlySet<string> | null
  /** The map has no filters to count: without them its search is three times shorter. */
  count?: boolean
}

/** Every advert of the search, in order, and how many each option of the filters would leave. */
export function landSearch(
  { rows, zones }: LandIndex,
  query: LandQuery,
  { now, words = null, count = true }: LandSearchOptions
): { rows: LandCard[]; facets: LandFacets } {
  const tests = conditions(query, now, words)
  const since = now - LAND_FRESH_DAYS * DAY
  /** Filters an advert may miss and still count for a facet. */
  const missing = count ? MAX_IGNORED : 0
  const found: LandCard[] = []
  const agencies = new Map<string, string>()
  const counts = Object.fromEntries(
    FACET_KEYS.map(key => [key, new Map<string, number>()])
  ) as Record<LandFacetKey, Map<string, number>>
  // An agency searched for with nothing left is still listed, with its zero.
  const picked = new Set(multiFilterList(query.inmobiliaria))
  for (const key of picked) counts.inmobiliaria.set(key, 0)
  for (const card of rows) {
    const { seen, facets } = traitsOf(card)
    if (!(seen >= since)) continue
    if (card.agency) agencies.set(card.agency.key, card.agency.name)
    const failed: FilterKey[] = []
    for (const [key, test] of tests) {
      if (!test(card)) failed.push(key)
      if (failed.length > missing) break
    }
    if (failed.length > missing) continue
    if (!failed.length) found.push(card)
    if (!count) continue
    FACET_LIST.forEach(({ key, ignores }, index) => {
      if (!failed.every(filter => ignores.includes(filter))) return
      const options = counts[key]
      for (const value of facets[index]!) options.set(value, (options.get(value) ?? 0) + 1)
    })
  }
  return {
    rows: sorted(found, query.orden),
    facets: count ? facetLists(counts, zones, agencies, picked) : landEmptyFacets(),
  }
}

export const landPageOf = (rows: readonly LandCard[], page: number): LandCard[] =>
  rows.slice((page - 1) * LAND_PER_PAGE, page * LAND_PER_PAGE)

export const landPoint = (card: LandCard): LandPoint | null =>
  card.geo?.precision === 'approximate'
    ? {
        key: card.key,
        lat: card.geo.lat,
        lng: card.geo.lng,
        usd: card.price.usd,
        from: card.price.from,
        kind: card.kind,
        m2: card.area?.m2 ?? null,
        level: card.repeated ? null : (card.opportunity?.level ?? null),
        place: card.place || card.department,
      }
    : null

/**
 * The map of a search: a pin for each advert with a point of its own, and a marker per place for the
 * rest (most portals' adverts hide it, or publish the point of the whole development).
 */
export function landMap({ zones }: LandIndex, rows: readonly LandCard[]): LandMapResponse {
  const points: LandPoint[] = []
  const markers = new Map<string, LandZoneMarker>()
  let unplaced = 0
  for (const card of rows) {
    const point = landPoint(card)
    if (point) {
      points.push(point)
      continue
    }
    const own = card.zones.find(key => (zones.get(key)?.lat ?? null) !== null)
    const zone = own === undefined ? undefined : zones.get(own)
    if (!zone) {
      unplaced++
      continue
    }
    const marker = markers.get(zone.key) ?? {
      key: zone.key,
      place: zone.place,
      department: zone.department,
      lat: zone.lat!,
      lng: zone.lng!,
      count: 0,
      opportunities: 0,
      medianUsdM2: zone.lots?.medianUsdM2 ?? null,
    }
    marker.count++
    if (card.opportunity && !card.repeated) marker.opportunities++
    markers.set(zone.key, marker)
  }
  return {
    points,
    zones: [...markers.values()].sort((a, b) => b.count - a.count),
    total: rows.length,
    unplaced,
  }
}
