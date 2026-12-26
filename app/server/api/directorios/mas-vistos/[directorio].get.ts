import { connectDb } from '../../../utils/db'
import { readMostViewed } from '../../../utils/mostViewed'
import { isMostViewedKey, type MostViewedResponse } from '../../../../utils/mostViewed'

/** Lo más visto de un directorio: los tres períodos, qué se mira más y la ficha de cada elemento. */
export default defineEventHandler(async (event): Promise<MostViewedResponse> => {
  const key = getRouterParam(event, 'directorio')
  if (!isMostViewedKey(key)) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  const empty = (status: 'preparing' | 'unavailable'): MostViewedResponse => {
    setResponseHeader(event, 'cache-control', 'no-store')
    return {
      status,
      generatedAt: null,
      since: null,
      ownSince: null,
      daily: [],
      periods: [],
      rows: [],
    }
  }
  try {
    await connectDb()
    const response = await readMostViewed(key)
    if (!response) return empty('preparing')
    setResponseHeader(
      event,
      'cache-control',
      'public, max-age=300, s-maxage=600, stale-while-revalidate=86400'
    )
    return response
  } catch {
    return empty('unavailable')
  }
})
