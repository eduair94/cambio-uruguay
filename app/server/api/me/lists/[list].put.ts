import { requireUser } from '../../../utils/auth'
import { saveAccountList } from '../../../utils/accountListStore'
import { readBoundedJsonBody } from '../../../utils/boundedJsonBody'

const MAX_BYTES = 1_500_000

/** What changed in one list of a device: `{ entries: [{ key, at, item }] }`; without `item`, it was taken out. */
export default defineEventHandler(async event => {
  const { uid, anonymous } = await requireUser(event)
  // Nobody can open a guest session again: what is saved there would be lost.
  if (anonymous) throw createError({ statusCode: 403, statusMessage: 'An account is required' })
  const body = (await readBoundedJsonBody(event, {
    maxBytes: MAX_BYTES,
    fail: statusCode => createError({ statusCode, statusMessage: 'Invalid list' }),
  })) as { entries?: unknown } | null
  return saveAccountList(uid, getRouterParam(event, 'list') ?? '', body?.entries)
})
