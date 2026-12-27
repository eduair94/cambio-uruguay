// Which content this worker is serving, and the one compiled in its build. `publish-content.mjs`
// asks it before and after publishing. Never cached.
import { contentVersion } from '../../utils/liveContent'

export default defineEventHandler(event => {
  setResponseHeader(event, 'cache-control', 'no-store')
  setResponseHeader(event, 'x-robots-tag', 'noindex')
  return contentVersion()
})
