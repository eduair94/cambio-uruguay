import { connectDb } from '../../utils/db'
import { DATA_PAGES_CACHE, readDataPage } from '../../utils/dataPages'

/** One «página de datos» by its address: `?path=/equipar-casa-uruguay/productos/lavarropas/james`. */
export default defineEventHandler(async event => {
  const path = String(getQuery(event).path ?? '')
  const missing = () => createError({ statusCode: 404, statusMessage: 'Page not found' })
  if (!/^\/[a-z0-9/-]{1,200}$/.test(path)) throw missing()
  let found
  try {
    await connectDb()
    found = await readDataPage(path)
  } catch (error) {
    console.error('Data page read failed:', error)
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({ statusCode: 503, statusMessage: 'Data pages temporarily unavailable' })
  }
  setResponseHeader(event, 'cache-control', DATA_PAGES_CACHE)
  if (!found) throw missing()
  return found
})
