import { connectDb } from '../../../../utils/db'
import { visitItem } from '../../../../utils/directoryVisits'
import { readInterest } from '../../../../utils/mostViewed'
import { isMostViewedKey, type ItemInterest } from '../../../../../utils/mostViewed'

/** El interés en un elemento, para su ficha y su vista rápida. La página se guarda en Cloudflare: esto no. */
export default defineEventHandler(async (event): Promise<ItemInterest> => {
  setResponseHeaders(event, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' })
  const key = getRouterParam(event, 'directorio')
  const item = visitItem(getRouterParam(event, 'id', { decode: true }))
  if (!isMostViewedKey(key) || !item)
    throw createError({ statusCode: 404, statusMessage: 'Not found' })
  try {
    await connectDb()
    const interest = await readInterest(key, item, new Date())
    setResponseHeader(event, 'cache-control', 'private, max-age=60')
    return interest
  } catch {
    throw createError({ statusCode: 503, statusMessage: 'Unavailable' })
  }
})
