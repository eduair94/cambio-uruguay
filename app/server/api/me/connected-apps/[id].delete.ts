// Ends an application's access: its tokens stop working at once.
import { requireUser } from '../../../utils/auth'
import { endGrantOf } from '../../../utils/oauthStore'

export default defineEventHandler(async event => {
  const { uid } = await requireUser(event)
  const ended = await endGrantOf(uid, getRouterParam(event, 'id') ?? '')
  if (!ended) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  return { ok: true }
})
