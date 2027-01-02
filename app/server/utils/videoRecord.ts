import { createError, getRouterParam, setResponseHeader, type H3Event } from 'h3'

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const VIDEO_CACHE = 'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400'

/**
 * Un documento por su dirección. Inexistente → 404; base caída → 503: un 404 le diría a Google que
 * borre la página.
 */
export async function serveVideoRecord<T>(
  event: H3Event,
  load: (slug: string) => Promise<T | null>,
  what: string
): Promise<T> {
  const slug = getRouterParam(event, 'slug') ?? ''
  let record: T | null
  try {
    record = SLUG.test(slug) ? await load(slug) : null
  } catch (error) {
    console.error('[videos]', slug, error)
    throw createError({ statusCode: 503, statusMessage: `No pudimos cargar ${what}` })
  }
  if (!record) throw createError({ statusCode: 404, statusMessage: `No existe ${what}` })
  setResponseHeader(event, 'cache-control', VIDEO_CACHE)
  return record
}
