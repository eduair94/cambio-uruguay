// The guides as a list (title, description, tag) and the theme of each one, for the pages that list
// them from the compiled catalogue: the site map, the themes and the search. `null` when the list is
// the one the build carries (`composables/useLiveContent.ts`).
import { changedGuideList } from '../../utils/liveContent'

export default defineEventHandler(event => {
  setResponseHeader(event, 'cache-control', 'public, max-age=60')
  setResponseHeader(event, 'x-robots-tag', 'noindex')
  return { live: changedGuideList() }
})
