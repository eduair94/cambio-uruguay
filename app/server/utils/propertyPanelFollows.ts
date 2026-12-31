// What an account follows in the panel, and the change of it. One conditional update per change: two
// clicks at the same time can never pass the limit of the plan.
import { randomBytes } from 'node:crypto'
import type { H3Event } from 'h3'
import { PANEL_LIMITS, type PanelPlan, panelPlanOf } from '../../utils/propertyPanel'
import { PropertyPanelModel, type PropertyPanelDoc } from '../models/PropertyPanel'
import { requireUser } from './auth'
import { connectDb } from './db'
import { leadAccess } from './propertyLeadAccess'
import { retryUpsertRace } from './upsertRace'

export interface PanelSession {
  uid: string
  /** Only once verified. */
  email: string | null
  plan: PanelPlan
}

/** The account and its plan. A guest session names nobody: its panel would be lost with the browser. */
export async function panelSession(event: H3Event): Promise<PanelSession> {
  const { uid, anonymous, email, emailVerified } = await requireUser(event)
  setResponseHeader(event, 'cache-control', 'private, no-store')
  if (anonymous) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Para usar el panel necesitás una cuenta: entrá con Google o con tu correo.',
    })
  }
  const { tier } = await leadAccess(event)
  return { uid, email: emailVerified ? email : null, plan: panelPlanOf(tier) }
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

/** Turns the weekly email on, to the address the session proved, or off. */
export async function setWeekly(uid: string, email: string | null): Promise<void> {
  await connectDb()
  if (!email) {
    await PropertyPanelModel.updateOne({ uid }, { $set: { weeklyEmail: null } })
    return
  }
  await retryUpsertRace(() =>
    PropertyPanelModel.updateOne({ uid }, { $setOnInsert: { uid } }, { upsert: true })
  )
  await PropertyPanelModel.updateOne(
    { uid, weeklyToken: null },
    { $set: { weeklyToken: randomBytes(32).toString('hex') } }
  )
  await PropertyPanelModel.updateOne({ uid }, { $set: { weeklyEmail: email } })
}

export const validWeeklyToken = (token: unknown): token is string =>
  typeof token === 'string' && /^[a-f\d]{64}$/.test(token)
/** Whether the link is of a panel, and whether that panel still gets the email. */
export async function weeklyOf(token: string): Promise<{ on: boolean } | null> {
  await connectDb()
  const found = await PropertyPanelModel.findOne({ weeklyToken: token })
    .select({ weeklyEmail: 1 })
    .lean<{ weeklyEmail?: string | null }>()
    .exec()
  return found && { on: Boolean(found.weeklyEmail) }
}
export async function leaveWeekly(token: string): Promise<void> {
  await connectDb()
  await PropertyPanelModel.updateOne({ weeklyToken: token }, { $set: { weeklyEmail: null } })
}
