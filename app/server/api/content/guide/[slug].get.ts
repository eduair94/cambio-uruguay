// A guide as it is published now. `null` when it is the one the build already carries, which is
// nearly always: `pages/guias/[slug].vue` draws its own copy then (`composables/useLiveContent.ts`).
import { changedGuide } from '../../../utils/liveContent'

export default defineEventHandler(event => {
  const slug = getRouterParam(event, 'slug') ?? ''
  const changed = changedGuide(slug)
  if (changed === undefined) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  setResponseHeader(event, 'cache-control', 'public, max-age=60')
  setResponseHeader(event, 'x-robots-tag', 'noindex')
  return { live: changed }
})
