import { requireUser } from '../../../utils/auth'
import { saveAccountList } from '../../../utils/accountListStore'

const MAX_BYTES = 1_500_000

/** What changed in one list of a device: `{ entries: [{ key, at, item }] }`; without `item`, it was taken out. */
export default defineEventHandler(async event => {
  const { uid } = await requireUser(event)
  if (Number(getRequestHeader(event, 'content-length') || 0) > MAX_BYTES)
    throw createError({ statusCode: 413, statusMessage: 'Too large' })
  const body = await readBody<{ entries?: unknown }>(event)
  return {
    entries: await saveAccountList(uid, getRouterParam(event, 'list') ?? '', body?.entries),
  }
})
