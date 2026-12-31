// A zone of the panel: its summary for anybody; who publishes most and what moved, with a plan.
import { isPanelZoneId, type PanelZoneReply } from '../../../utils/propertyPanel'
import {
  PanelRowModel,
  PanelZoneModel,
  type StoredPanelRow,
  type StoredPanelZone,
} from '../../models/PropertyPanelData'
import { connectDb } from '../../utils/db'
import { panelMeta, publicZone } from '../../utils/propertyPanel'
import { panelPlan } from '../../utils/propertyPanelFollows'
import { homesOfRows } from '../../utils/propertyPanelReply'

const MOST = 12
const DAYS = 30

export default defineEventHandler(async (event): Promise<PanelZoneReply> => {
  const { id } = getQuery(event)
  setResponseHeader(event, 'cache-control', 'private, no-store')
  if (!isPanelZoneId(id)) throw createError({ statusCode: 400, statusMessage: 'Invalid zone' })
  await connectDb()
  const plan = await panelPlan(event)
  const [meta, zone] = await Promise.all([
    panelMeta(),
    PanelZoneModel.findOne({ id })
      .select({ _id: 0 })
      .maxTimeMS(5_000)
      .lean<StoredPanelZone>()
      .exec(),
  ])
  const full = plan !== 'gratis'
  const reply = {
    plan,
    generatedAt: meta?.generatedAt ?? null,
    usdUyu: meta?.usdUyu ?? null,
    zone: zone && publicZone(zone, full),
  }
  if (!zone || !full) return { ...reply, lowered: [], entered: [] }
  const since = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10)
  const cut = id.lastIndexOf('|')
  // One advert per home: the one whose id names it.
  const here = {
    zone: id.slice(0, cut),
    propertyType: id.slice(cut + 1),
    $expr: { $eq: ['$id', '$home'] },
  }
  const latest = (where: object, sort: Record<string, 1 | -1>) =>
    PanelRowModel.find({ ...here, ...where })
      .select({ _id: 0 })
      .sort({ ...sort, id: 1 })
      .limit(MOST)
      .maxTimeMS(5_000)
      .lean<StoredPanelRow[]>()
      .exec()
  const [lowered, entered] = await Promise.all([
    latest({ homeLastPct: { $lt: 0 }, homeChangedOn: { $gte: since } }, { homeChangedOn: -1 }),
    latest({ homeSince: { $gte: since } }, { homeSince: -1 }),
  ])
  return { ...reply, lowered: await homesOfRows(lowered), entered: await homesOfRows(entered) }
})
