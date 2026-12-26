// An editorial page of `contenido/paginas` as it is published now, or `null` when it is the one the
// build already carries (`components/JsonPage.vue`).
import { changedPage } from '../../utils/liveContent'

export default defineEventHandler(event => {
  const path = String(getQuery(event).path ?? '').slice(0, 200)
  const changed = changedPage(path)
  if (changed === undefined) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  setResponseHeader(event, 'cache-control', 'public, max-age=60')
  setResponseHeader(event, 'x-robots-tag', 'noindex')
  return { live: changed }
})
