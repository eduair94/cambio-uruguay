// Stops following an advert, an agency (with the same part of it) or a home not published yet.
import { isPanelNode, isPanelRowId, panelScopeOf } from '../../../../utils/propertyPanel'
import { panelSession, removeFollow } from '../../../utils/propertyPanelFollows'

export default defineEventHandler(async event => {
  const { uid } = await panelSession(event)
  const body = ((await readBody(event).catch(() => null)) ?? {}) as Record<string, unknown>
  if (body.kind === 'property' && isPanelRowId(body.id))
    await removeFollow(uid, 'properties', { id: body.id })
  else if (body.kind === 'agency' && isPanelNode(body.node))
    await removeFollow(uid, 'agencies', { node: body.node, ...panelScopeOf(body) })
  else if (body.kind === 'draft' && typeof body.key === 'string' && body.key.length <= 1_000)
    await removeFollow(uid, 'drafts', { key: body.key })
  else throw createError({ statusCode: 400, statusMessage: 'Invalid follow' })
  return { ok: true }
})
