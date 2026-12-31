// The panel of one account: what it follows, read once for the page and again, whole, for the file.
import {
  PANEL_GAP_PCT,
  type PanelHome,
  PANEL_LIMITS,
  type PanelPlan,
  type PanelQuery,
  type PanelReply,
  type PanelWeek,
} from '../../utils/propertyPanel'
import { PanelRowModel, type StoredPanelRow } from '../models/PropertyPanelData'
import {
  agenciesByNode,
  agencyFilter,
  openFollows,
  panelBusinesses,
  panelCount,
  panelFilters,
  panelHome,
  panelMeta,
  panelPhotos,
  panelRows,
  panelTotals,
  viewFilter,
  zoneFilter,
} from './propertyPanel'
import { readPanel } from './propertyPanelFollows'

const today = (): string => new Date().toISOString().slice(0, 10)

async function followed(uid: string, plan: PanelPlan) {
  const limits = PANEL_LIMITS[plan]
  const panel = await readPanel(uid)
  const { properties, agencies, drafts, paused } = openFollows(panel, limits)
  const known = await agenciesByNode(agencies.map(({ node }) => node))
  const portfolios = agencies.flatMap(follow => {
    const agency = known.get(follow.node)
    return agency ? [agencyFilter(agency.id, follow)] : []
  })
  // The ones still published.
  const live = await PanelRowModel.find({ id: { $in: properties.map(({ id }) => id) } })
    .select({ _id: 0, id: 1, home: 1, agencyId: 1 })
    .maxTimeMS(8_000)
    .lean<Pick<StoredPanelRow, 'id' | 'home' | 'agencyId'>[]>()
    .exec()
  const ids = new Set(live.map(({ id }) => id))
  const { all, shown } = await panelFilters(live, portfolios, limits.portfolio)
  const names = new Map([...known.values()].map(agency => [agency.id, agency.name]))
  const weekly = Boolean(panel?.weeklyEmail)
  return { properties, agencies, drafts, paused, known, ids, all, shown, names, weekly }
}

export async function panelReply(
  uid: string,
  plan: PanelPlan,
  query: PanelQuery
): Promise<PanelReply> {
  const [meta, own] = await Promise.all([panelMeta(), followed(uid, plan)])
  const picked = query.agency.split(',').flatMap(node => own.known.get(node)?.id ?? [])
  const view = { $and: [own.shown, viewFilter(query, picked)] }
  const [totals, shown, total, rows, businesses, agencies] = await Promise.all([
    panelTotals(own.all),
    panelCount(own.shown),
    panelCount(view),
    panelRows(view, query.sort, query.page),
    panelBusinesses(own.agencies.map(({ node }) => node)),
    Promise.all(
      own.agencies.map(async follow => {
        const agency = own.known.get(follow.node)
        if (!agency) return { homes: 0, deduced: 0 }
        const filter = agencyFilter(agency.id, follow)
        const [homes, deduced] = await Promise.all([
          panelCount(filter),
          panelCount({ ...filter, agencyBasis: 'matched' }),
        ])
        return { homes, deduced }
      })
    ),
  ])
  return {
    plan,
    generatedAt: meta?.generatedAt ?? null,
    usdUyu: meta?.usdUyu ?? null,
    agencies: own.agencies.map((follow, index) => {
      const agency = own.known.get(follow.node)
      return {
        node: follow.node,
        name: agency?.name ?? follow.name,
        operation: follow.operation,
        department: follow.department,
        neighborhood: follow.neighborhood,
        portals: [...new Set((agency?.names ?? []).map(({ source }) => source))],
        ...agencies[index]!,
        business: businesses.get(follow.node) ?? null,
        gone: !agency,
      }
    }),
    properties: own.properties.map(({ id, title }) => ({ id, title, gone: !own.ids.has(id) })),
    drafts: own.drafts.map(({ key, params }) => ({ key, params })),
    paused: own.paused,
    ...totals,
    homes: await homesOfRows(rows, own.names, own.ids),
    total,
    page: query.page,
    hidden: Math.max(0, totals.summary.homes - shown),
    weekly: own.weekly,
  }
}

/** Every home of the same filters, without photos: the file somebody downloads. */
export async function panelExport(
  uid: string,
  plan: PanelPlan,
  query: PanelQuery,
  most: number
): Promise<{ homes: PanelHome[]; usdUyu: number }> {
  const [meta, own] = await Promise.all([panelMeta(), followed(uid, plan)])
  const picked = query.agency.split(',').flatMap(node => own.known.get(node)?.id ?? [])
  const view = { $and: [own.shown, viewFilter(query, picked)] }
  const rows = await panelRows(view, query.sort, 1, most)
  const context = { today: today(), own: own.ids, agencies: own.names }
  return { homes: rows.map(row => panelHome(row, context)), usdUyu: meta?.usdUyu ?? 0 }
}

const EMAIL_HOMES = 8
const EMAIL_ZONES = 5
/** The last seven days of what an account follows. Null when none of it is published. */
export async function panelWeek(uid: string, plan: PanelPlan): Promise<PanelWeek | null> {
  const own = await followed(uid, plan)
  // The same day of last week was in the email before.
  const since = { $gt: new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10) }
  const changedNow = {
    homeChangedOn: since,
    // Less than this reads «0 %».
    $or: [{ homeLastPct: { $gte: 0.5 } }, { homeLastPct: { $lte: -0.5 } }],
  }
  const changed = { $and: [own.shown, changedNow] }
  const stuck = {
    $and: [own.shown, { late: true, 'estimate.gapPct': { $gte: PANEL_GAP_PCT } }],
  }
  const [{ summary, zones }, changedRows, changedTotal, stuckRows, stuckTotal] = await Promise.all([
    panelTotals(own.all),
    panelRows(changed, 'gap', 1, EMAIL_HOMES),
    panelCount(changed),
    panelRows(stuck, 'gap', 1, EMAIL_HOMES),
    panelCount(stuck),
  ])
  if (!summary.homes) return null
  const context = { today: today(), agencies: own.names }
  return {
    summary,
    changed: changedRows.map(row => panelHome(row, context)),
    changedTotal,
    stuck: stuckRows.map(row => panelHome(row, context)),
    stuckTotal,
    zones: await Promise.all(
      zones.slice(0, EMAIL_ZONES).map(async zone => {
        // A home of two agencies has a leading advert in each: here it counts once.
        const there = { ...zoneFilter(zone.id), $expr: { $eq: ['$id', '$home'] } }
        const [entered, lowered] = await Promise.all([
          panelCount({ ...there, homeSince: since }),
          panelCount({ ...there, homeChangedOn: since, homeLastPct: { $lt: 0 } }),
        ])
        return { zone, entered, lowered }
      })
    ),
  }
}

export async function homesOfRows(
  rows: Parameters<typeof panelPhotos>[0],
  agencies: ReadonlyMap<string, string> = new Map(),
  own: ReadonlySet<string> = new Set()
): Promise<PanelHome[]> {
  const photos = await panelPhotos(rows)
  return rows.map(row => panelHome(row, { today: today(), own, agencies, photos }))
}
