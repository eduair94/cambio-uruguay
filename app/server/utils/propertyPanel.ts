// The queries of the panel of owners and agencies. What an account follows becomes ONE filter over
// the rows the job left (`panelFilter`), and the table, the tiles, the zones and the download read
// the same filter: they can never count different homes.
import type { PipelineStage, QueryFilter } from 'mongoose'
import {
  EMPTY_PANEL_SUMMARY,
  PANEL_GAP_PCT,
  PANEL_PAGE_SIZE,
  PANEL_UNLIKE,
  type PanelAgencyFollow,
  type PanelBusiness,
  type PanelHome,
  type PanelLimits,
  type PanelListing,
  type PanelQuery,
  type PanelSort,
  type PanelState,
  type PanelSummary,
  type PanelZone,
  type PanelZoneOption,
  zoneList,
} from '../../utils/propertyPanel'
import { propertySalePath } from '../../utils/propertySales'
import { rentalPropertyPath } from '../../utils/rentalPresentation'
import type { PropertyPanelDoc } from '../models/PropertyPanel'
import {
  PanelAgencyModel,
  PanelBusinessModel,
  PanelMetaModel,
  PanelRowModel,
  type StoredPanelAgency,
  type StoredPanelBusiness,
  type StoredPanelMeta,
  type StoredPanelRow,
  type StoredPanelZone,
} from '../models/PropertyPanelData'
import { propertyCards } from './propertyEstimateComparables'

const MAX_TIME_MS = 8_000
type RowFilter = QueryFilter<StoredPanelRow>
/** Too far from similar adverts to be compared with them. */
const UNLIKE = {
  $and: [
    { $isNumber: '$estimate.gapPct' },
    {
      $or: [
        { $gt: ['$estimate.gapPct', PANEL_UNLIKE.above] },
        { $lt: ['$estimate.gapPct', PANEL_UNLIKE.below] },
      ],
    },
  ],
}
/** A home published on several portals by one agency is one home: only its first advert counts. */
const LEAD: RowFilter = { lead: true }

export const panelMeta = (): Promise<StoredPanelMeta | null> =>
  PanelMetaModel.findOne({ key: 'uy' })
    .select({ _id: 0, key: 1, generatedAt: 1, usdUyu: 1 })
    .maxTimeMS(MAX_TIME_MS)
    .lean<StoredPanelMeta>()
    .exec()

/** The follows a plan opens. The ones past its limit wait: an old plan never deletes them. */
export function openFollows(
  panel: Pick<PropertyPanelDoc, 'properties' | 'agencies' | 'drafts'> | null,
  limits: PanelLimits
) {
  const properties = panel?.properties ?? []
  const agencies = panel?.agencies ?? []
  const drafts = panel?.drafts ?? []
  // Published or not, a home is a home: both share the limit.
  const open = {
    properties: properties.slice(0, limits.properties),
    drafts: drafts.slice(0, Math.max(0, limits.properties - properties.length)),
    agencies: agencies.slice(0, limits.agencies),
  }
  const paused =
    properties.length +
    drafts.length +
    agencies.length -
    open.properties.length -
    open.drafts.length -
    open.agencies.length
  return { ...open, paused }
}

export const agenciesByNode = async (
  nodes: readonly string[]
): Promise<Map<string, StoredPanelAgency>> => {
  if (!nodes.length) return new Map()
  const found = await PanelAgencyModel.find({ 'names.node': { $in: nodes } })
    .select({ _id: 0 })
    .maxTimeMS(MAX_TIME_MS)
    .lean<StoredPanelAgency[]>()
    .exec()
  return new Map(found.flatMap(agency => agency.names.map(({ node }) => [node, agency] as const)))
}

export function agencyFilter(
  agencyId: string,
  scope: Pick<PanelAgencyFollow, 'operation' | 'department' | 'neighborhood'>
): RowFilter {
  return {
    agencyId,
    ...LEAD,
    ...(scope.operation ? { operation: scope.operation } : {}),
    ...(scope.department ? { department: scope.department } : {}),
    ...(scope.neighborhood ? { neighborhood: scope.neighborhood } : {}),
  }
}
const anyOf = (filters: RowFilter[]): RowFilter =>
  filters.length ? { $or: filters } : { id: { $in: [] } }

/**
 * Everything followed, and what of it the plan shows one by one. A home followed by itself is that
 * advert: its agency's own one, on another portal, does not count it again. The same home offered by
 * another followed agency does: it is the competition.
 */
export async function panelFilters(
  own: readonly Pick<StoredPanelRow, 'id' | 'home' | 'agencyId'>[],
  agencies: readonly RowFilter[],
  limit: number | null
): Promise<{ all: RowFilter; shown: RowFilter }> {
  const adverts: RowFilter[] = own.length ? [{ id: { $in: own.map(({ id }) => id) } }] : []
  const portfolios = agencies.map((filter): RowFilter => {
    const homes = own
      .filter(({ agencyId }) => agencyId === null || agencyId === filter.agencyId)
      .map(({ home }) => home)
    return homes.length ? { ...filter, home: { $nin: homes } } : filter
  })
  const all = anyOf([...adverts, ...portfolios])
  if (limit === null || !portfolios.length) return { all, shown: all }
  // The furthest from their estimate that can still be compared: what the free plan shows of an agency.
  const furthest = await PanelRowModel.aggregate<{ id: string }>([
    { $match: anyOf([...portfolios]) },
    { $project: { _id: 0, id: 1, unlike: UNLIKE, away: { $abs: '$estimate.gapPct' } } },
    { $sort: { unlike: 1, away: -1, id: 1 } },
    { $limit: limit },
  ]).option({ maxTimeMS: MAX_TIME_MS })
  return { all, shown: anyOf([...adverts, { id: { $in: furthest.map(row => row.id) } }]) }
}

const ABOVE: RowFilter = { 'estimate.gapPct': { $gte: PANEL_GAP_PCT, $lte: PANEL_UNLIKE.above } }
export const FIRST: RowFilter = { ...ABOVE, late: true }
const STATE_FILTER: Record<PanelState, RowFilter> = {
  first: FIRST,
  above: ABOVE,
  price: { 'estimate.gapPct': { $gt: -PANEL_GAP_PCT, $lt: PANEL_GAP_PCT } },
  below: { 'estimate.gapPct': { $lte: -PANEL_GAP_PCT, $gte: PANEL_UNLIKE.below } },
  late: { late: true },
}
/** The adverts of a zone: its id ends with the type of home. */
export function zoneFilter(id: string): RowFilter {
  const cut = id.lastIndexOf('|')
  return { zone: id.slice(0, cut), propertyType: id.slice(cut + 1) }
}
/** The filters of the table. `agencyIds`: the followed agencies picked, by their id of today. */
export function viewFilter(query: PanelQuery, agencyIds: readonly string[]): RowFilter {
  const list = (value: string) => value.split(',').filter(Boolean)
  const filters: RowFilter[] = []
  if (query.operation) filters.push({ operation: { $in: list(query.operation) as ['rent'] } })
  if (query.agency) filters.push({ agencyId: { $in: [...agencyIds] } })
  if (query.state)
    filters.push(anyOf(list(query.state).map(state => STATE_FILTER[state as PanelState])))
  const zones = zoneList(query.zone).map(zoneFilter)
  if (zones.length) filters.push(anyOf(zones))
  return filters.length ? { $and: filters } : {}
}

const SORTS: Record<PanelSort, [field: string, order: 1 | -1]> = {
  gap: ['estimate.gapPct', -1],
  gap_asc: ['estimate.gapPct', 1],
  late: ['homeSince', 1],
  price: ['priceUsd', 1],
  price_desc: ['priceUsd', -1],
}
export async function panelRows(
  filter: RowFilter,
  sort: PanelSort,
  page = 1,
  size = PANEL_PAGE_SIZE
): Promise<StoredPanelRow[]> {
  const [field, order] = SORTS[sort]
  const pipeline: PipelineStage[] = [
    { $match: filter },
    // A row without the figure goes last whichever way it is sorted, after the ones it says nothing of.
    {
      $addFields: {
        unknown: {
          $cond: [
            { $gt: [`$${field}`, null] },
            field === 'estimate.gapPct' ? { $cond: [UNLIKE, 1, 0] } : 0,
            2,
          ],
        },
      },
    },
    { $sort: { unknown: 1, [field]: order, id: 1 } },
    { $skip: (page - 1) * size },
    { $limit: size },
    { $project: { _id: 0, unknown: 0 } },
  ]
  return PanelRowModel.aggregate<StoredPanelRow>(pipeline).option({
    maxTimeMS: MAX_TIME_MS,
    allowDiskUse: true,
  })
}

export async function panelTotals(
  filter: RowFilter
): Promise<{ summary: PanelSummary; zones: PanelZoneOption[] }> {
  const when = (test: object) => ({ $sum: { $cond: [test, 1, 0] } })
  const gap = '$estimate.gapPct'
  // `null` compares lower than any number: it would count as «below».
  const known = { $isNumber: gap }
  const above = { $and: [{ $gte: [gap, PANEL_GAP_PCT] }, { $lte: [gap, PANEL_UNLIKE.above] }] }
  const late = { $eq: ['$late', true] }
  const [found] = await PanelRowModel.aggregate<{
    summary: PanelSummary[]
    zones: PanelZoneOption[]
  }>([
    { $match: filter },
    {
      $project: {
        zone: 1,
        department: 1,
        neighborhood: 1,
        propertyType: 1,
        late: 1,
        'estimate.gapPct': 1,
      },
    },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              homes: { $sum: 1 },
              estimated: when(known),
              first: when({ $and: [above, late] }),
              above: when(above),
              price: when({
                $and: [known, { $gt: [gap, -PANEL_GAP_PCT] }, { $lt: [gap, PANEL_GAP_PCT] }],
              }),
              below: when({
                $and: [known, { $lte: [gap, -PANEL_GAP_PCT] }, { $gte: [gap, PANEL_UNLIKE.below] }],
              }),
              unlike: when(UNLIKE),
              late: when(late),
            },
          },
          { $project: { _id: 0 } },
        ],
        zones: [
          {
            $group: {
              _id: { $concat: ['$zone', '|', '$propertyType'] },
              department: { $first: '$department' },
              neighborhood: { $first: '$neighborhood' },
              homes: { $sum: 1 },
            },
          },
          { $sort: { homes: -1, _id: 1 } },
          { $limit: 200 },
          { $project: { _id: 0, id: '$_id', department: 1, neighborhood: 1, homes: 1 } },
        ],
      },
    },
  ]).option({ maxTimeMS: MAX_TIME_MS })
  return {
    summary: found?.summary[0] ?? { ...EMPTY_PANEL_SUMMARY },
    zones: found?.zones ?? [],
  }
}

export const panelCount = (filter: RowFilter): Promise<number> =>
  PanelRowModel.countDocuments(filter).maxTimeMS(MAX_TIME_MS).exec()

export interface HomeContext {
  /** Day of today, `2026-12-31`. */
  today: string
  own?: ReadonlySet<string>
  agencies?: ReadonlyMap<string, string>
  photos?: ReadonlyMap<string, string | null>
}
/** A stored row as the page gets it: field by field, so nothing internal leaves with it. */
export function panelHome(row: StoredPanelRow, context: HomeContext): PanelHome {
  const { estimate, time } = row
  const days = row.homeSince
    ? Math.round((Date.parse(context.today) - Date.parse(row.homeSince)) / 86_400_000)
    : null
  const agency = row.agencyId ? context.agencies?.get(row.agencyId) : undefined
  return {
    id: row.id,
    operation: row.operation,
    path: row.operation === 'rent' ? rentalPropertyPath(row.page) : propertySalePath(row.page),
    url: /^https:\/\//.test(row.url) ? row.url : '',
    title: String(row.title ?? '').slice(0, 200),
    department: row.department,
    neighborhood: row.neighborhood,
    propertyType: row.propertyType,
    bedrooms: row.bedrooms,
    areaM2: row.areaM2,
    photo: context.photos?.get(row.id) ?? null,
    price: { amount: row.price.amount, currency: row.price.currency },
    ...(row.currencyInferred === true && { currencyInferred: true as const }),
    priceUsd: row.priceUsd,
    estimate: estimate && {
      usd: estimate.usd,
      lowUsd: estimate.lowUsd,
      highUsd: estimate.highUsd,
      n: estimate.n,
      gapPct: estimate.gapPct,
    },
    time: time && {
      fromWeeks: time.fromWeeks,
      halfWeeks: time.halfWeeks,
      toWeeks: time.toWeeks,
    },
    days: days !== null && days >= 0 ? days : null,
    zoneDays: row.zoneAgeDays,
    late: row.late,
    lastPct: row.homeLastPct,
    changedOn: row.homeChangedOn,
    portals: row.portals,
    agency: agency ? { name: agency, deduced: row.agencyBasis === 'matched' } : null,
    own: context.own?.has(row.id) ?? false,
  }
}

/** The home of a page: the row its zone counts speaks for it, and any of them may bring the weeks. */
export function listingTime(rows: readonly StoredPanelRow[], today: string): PanelListing | null {
  const lead = rows.find(row => row.lead) ?? rows[0]
  if (!lead) return null
  const timed = lead.time ? lead : (rows.find(row => row.time) ?? lead)
  const { days, zoneDays, late, time } = panelHome({ ...lead, time: timed.time }, { today })
  return { id: timed.id, days, zoneDays, late, time }
}

/** The photo of each row, from the page of its home. Without it the row is still a row. */
export async function panelPhotos(
  rows: readonly StoredPanelRow[]
): Promise<Map<string, string | null>> {
  const keys = (operation: 'rent' | 'sale') =>
    rows.filter(row => row.operation === operation).map(row => row.page)
  try {
    const [rent, sale] = await Promise.all([
      propertyCards('rent', keys('rent')),
      propertyCards('sale', keys('sale')),
    ])
    return new Map(
      rows.map(row => [
        row.id,
        (row.operation === 'rent' ? rent : sale).get(row.page)?.photo ?? null,
      ])
    )
  } catch (error) {
    console.error('[property-panel] photos failed', error)
    return new Map()
  }
}

/** The businesses of the followed agencies on Google Maps, by any of their names on the portals. */
export async function panelBusinesses(
  nodes: readonly string[]
): Promise<Map<string, PanelBusiness>> {
  if (!nodes.length) return new Map()
  const found = await PanelBusinessModel.find({ nodes: { $in: nodes }, status: 'linked' })
    .select({ _id: 0 })
    .maxTimeMS(MAX_TIME_MS)
    .lean<StoredPanelBusiness[]>()
    .exec()
  const link = (url: string | null): string | null =>
    url && /^https?:\/\//i.test(url) ? url : null
  return new Map(
    found.flatMap(({ nodes: names, business }) => {
      if (!business || business.main.status === 'CLOSED_PERMANENTLY') return []
      const { name, address, rating, reviews, website, mapsUrl, hours } = business.main
      const shown: PanelBusiness = {
        name,
        address,
        rating,
        reviews,
        website: link(website),
        mapsUrl: link(mapsUrl),
        hours: hours ?? [],
        proof: business.proof,
      }
      return names.map(node => [node, shown] as const)
    })
  )
}

export function publicZone(zone: StoredPanelZone, full: boolean): PanelZone {
  return {
    id: zone.id,
    operation: zone.operation,
    department: zone.department,
    neighborhood: zone.neighborhood,
    propertyType: zone.propertyType,
    homes: zone.homes,
    entered: zone.entered,
    lowered: zone.lowered,
    raised: zone.raised,
    left: zone.left,
    leftDays: zone.leftDays,
    ageDays: zone.ageDays,
    byBedrooms: zone.byBedrooms.map(({ bedrooms, n, lowUsd, usd, highUsd }) => ({
      bedrooms,
      n,
      lowUsd,
      usd,
      highUsd,
    })),
    agencies: full ? zone.agencies.map(({ name, homes, gapPct }) => ({ name, homes, gapPct })) : [],
  }
}
