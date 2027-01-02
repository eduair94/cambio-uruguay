import {
  type TiktokUyResponse,
  tiktokUyList,
  tiktokUyNormalizeQuery,
} from '../../../utils/tiktokUy'
import { loadTiktokClips } from '../../utils/videoPages'

/** Una página de /videos-de-tiktok-uruguay, buscada, filtrada y ordenada. Sin base: lista vacía con `unavailable`. */
export default defineEventHandler(async (event): Promise<TiktokUyResponse> => {
  const clips = await loadTiktokClips()
  setResponseHeader(
    event,
    'cache-control',
    clips ? 'public, max-age=300, s-maxage=900, stale-while-revalidate=86400' : 'no-store'
  )
  return tiktokUyList(clips, tiktokUyNormalizeQuery(getQuery(event)))
})
