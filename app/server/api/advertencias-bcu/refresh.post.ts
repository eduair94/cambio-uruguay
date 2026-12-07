// Manual trigger for the BCU advertencias scrape — the same work the weekly `bcu:warnings` task
// does. Needed to seed the list on deploy without waiting for Monday, and to re-check on demand
// when a new advertencia is reported.
//
// Gated by the same shared secret as the Reddit refresh, read from runtimeConfig (NOT
// process.env: pm2's runtime env is empty here, so a process.env gate would read undefined in
// production and leave an endpoint that hits the BCU on every request wide open). Unset token ->
// 503 (requireSharedToken fails closed).
import { refreshBcuWarnings } from '../../utils/bcuWarningsStore'
import { requireSharedToken } from '../../utils/requireSharedToken'

export default defineEventHandler(async event => {
  requireSharedToken(event, useRuntimeConfig().redditRefreshToken, 'x-reddit-token')
  const result = await refreshBcuWarnings()
  return { ok: result.ok, ...result }
})
