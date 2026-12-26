import { connectDb } from '../../../utils/db'
import { readMostViewedHub } from '../../../utils/mostViewed'
import type { MostViewedHubResponse } from '../../../../utils/mostViewed'

/** El índice `/lo-mas-visto-uruguay`: las visitas de cada directorio y sus tres primeros. */
export default defineEventHandler(async (event): Promise<MostViewedHubResponse> => {
  try {
    await connectDb()
    const hub = await readMostViewedHub(3)
    setResponseHeader(
      event,
      'cache-control',
      hub ? 'public, max-age=300, s-maxage=600, stale-while-revalidate=86400' : 'no-store'
    )
    return hub
      ? { status: 'ok', ...hub }
      : { status: 'preparing', generatedAt: null, ownSince: null, items: [] }
  } catch {
    setResponseHeader(event, 'cache-control', 'no-store')
    return { status: 'unavailable', generatedAt: null, ownSince: null, items: [] }
  }
})
