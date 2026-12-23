// One article of /actualidad. Unknown → 404, withdrawn → 410, no database → 503 (a 404 would tell
// Google to drop it).
import type { Nota } from '../../../utils/actualidad'
import { loadNota } from '../../utils/actualidad'
import { normalizeSlug } from '../../utils/appsHechas'

export default defineEventHandler(async (event): Promise<Nota> => {
  const slug = normalizeSlug(getRouterParam(event, 'slug') ?? '')
  const found = await loadNota(slug).catch((error: Error) => {
    console.warn('[actualidad] nota sin base:', error.message)
    throw createError({ statusCode: 503, statusMessage: 'No pudimos cargar la nota' })
  })
  if (found === null) throw createError({ statusCode: 404, statusMessage: 'No existe esa nota' })
  if (found === 'withdrawn')
    throw createError({ statusCode: 410, statusMessage: 'Retiramos esa nota' })
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=60, s-maxage=120, stale-while-revalidate=86400'
  )
  return found
})
