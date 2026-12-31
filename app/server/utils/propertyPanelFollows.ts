// What an account follows in the panel, and the change of it. One conditional update per change: two
// clicks at the same time can never pass the limit of the plan.
import { createError, type H3Event } from 'h3'
import { PANEL_LIMITS, type PanelPlan, panelPlanOf } from '../../utils/propertyPanel'
import { PropertyPanelModel, type PropertyPanelDoc } from '../models/PropertyPanel'
import { requireUser } from './auth'
import { connectDb } from './db'
import { leadAccess } from './propertyLeadAccess'
import { retryUpsertRace } from './upsertRace'

export interface PanelSession {
  uid: string
  plan: PanelPlan
}

/** The account and its plan. A guest session names nobody: its panel would be lost with the browser. */
export async function panelSession(event: H3Event): Promise<PanelSession> {
  const { uid, anonymous } = await requireUser(event)
  setResponseHeader(event, 'cache-control', 'private, no-store')
  if (anonymous) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Para usar el panel necesitás una cuenta: entrá con Google o con tu correo.',
    })
  }
  const { tier } = await leadAccess(event)
  return { uid, plan: panelPlanOf(tier) }
}

/** The plan of whoever asks, signed in or not. */
export const panelPlan = async (event: H3Event): Promise<PanelPlan> =>
  panelPlanOf((await leadAccess(event)).tier)

export const readPanel = (uid: string): Promise<PropertyPanelDoc | null> =>
  PropertyPanelModel.findOne({ uid }).select({ _id: 0 }).lean<PropertyPanelDoc>().exec()

type List = 'properties' | 'agencies' | 'drafts'

/** Adds one, unless it is there already or the plan is full. */
export async function addFollow(
  { uid, plan }: PanelSession,
  list: List,
  same: Record<string, unknown>,
  item: PropertyPanelDoc[List][number]
): Promise<void> {
  await connectDb()
  await retryUpsertRace(() =>
    PropertyPanelModel.updateOne({ uid }, { $setOnInsert: { uid } }, { upsert: true }).exec()
  )
  const limits = PANEL_LIMITS[plan]
  // Published or not, a home is a home: both share the limit.
  const room =
    list === 'agencies'
      ? { $lt: [{ $size: '$agencies' }, limits.agencies] }
      : { $lt: [{ $add: [{ $size: '$properties' }, { $size: '$drafts' }] }, limits.properties] }
  const { matchedCount } = await PropertyPanelModel.updateOne(
    { uid, [list]: { $not: { $elemMatch: same } }, $expr: room },
    { $push: { [list]: item } }
  ).exec()
  if (matchedCount) return
  if (await PropertyPanelModel.exists({ uid, [list]: { $elemMatch: same } })) return
  const most = list === 'agencies' ? limits.agencies : limits.properties
  throw createError({
    statusCode: 409,
    statusMessage:
      list === 'agencies'
        ? `Tu plan sigue ${most} ${most === 1 ? 'inmobiliaria' : 'inmobiliarias'}.`
        : `Tu plan sigue ${most} propiedades sueltas.`,
    data: { limit: list, plan },
  })
}

export async function removeFollow(
  uid: string,
  list: List,
  same: Record<string, unknown>
): Promise<void> {
  await connectDb()
  await PropertyPanelModel.updateOne({ uid }, { $pull: { [list]: same } }).exec()
}
