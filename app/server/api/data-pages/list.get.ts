import { connectDb } from '../../utils/db'
import { DATA_PAGES_CACHE, dataPageTiles } from '../../utils/dataPages'

/** The pages of a family that share a key, as cards: `?family=hogar-marca&key=categoria&value=heladera`. */
export default defineEventHandler(async event => {
  const { family, key, value } = getQuery(event) as Record<string, unknown>
  if (
    !/^[a-z-]{2,40}$/.test(String(family)) ||
    !/^[a-z]{2,20}$/.test(String(key)) ||
    typeof value !== 'string' ||
    !value ||
    value.length > 80
  )
    throw createError({ statusCode: 400, statusMessage: 'Invalid list' })
  try {
    await connectDb()
    const tiles = await dataPageTiles(String(family), String(key), value)
    setResponseHeader(event, 'cache-control', DATA_PAGES_CACHE)
    return tiles
  } catch (error) {
    // Links to other pages: the page that shows them is worth reading without them.
    console.error('Data page list read failed:', error)
    setResponseHeader(event, 'cache-control', 'no-store')
    return []
  }
})
