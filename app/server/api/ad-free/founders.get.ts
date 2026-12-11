// The «socio fundador» offer for the page and the card that show it: open or not, spots left, the
// close date and when the last founder joined (only within a week: «hace 3 meses» sells nothing and
// says little). Public and counted from real payments (server/utils/adFreeFounders.ts).
import { founderStatus } from '../../utils/adFreeFounders'

const RECENT_MS = 7 * 86_400_000

export default defineEventHandler(async event => {
  // Short: the counter is the point of the offer and must not sit stale in a cache.
  setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=60')
  const status = await founderStatus()
  const recent =
    status.lastJoinedAt && Date.now() - Date.parse(status.lastJoinedAt) < RECENT_MS
      ? status.lastJoinedAt
      : null
  return { ...status, lastJoinedAt: recent }
})
