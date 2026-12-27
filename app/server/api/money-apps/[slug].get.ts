// One app of /apps-economia-uruguay/<slug>, ready for its page: only its own facts travel. A slug
// without a page is a 404, the same the route guard answers.
import { moneyAppPagePayload } from '../../utils/moneyAppPages'
import { readUsefulAppsStores } from '../../utils/usefulAppsStoresRead'

const SLUG_RE = /^[a-z0-9-]{1,60}$/

export default defineEventHandler(async event => {
  const slug = String(getRouterParam(event, 'slug') ?? '').toLowerCase()
  const payload = SLUG_RE.test(slug)
    ? moneyAppPagePayload(slug, await readUsefulAppsStores())
    : undefined
  if (!payload) throw createError({ statusCode: 404, statusMessage: 'App no encontrada' })
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400'
  )
  return payload
})
