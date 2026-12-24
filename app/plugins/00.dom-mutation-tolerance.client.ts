import * as Sentry from '@sentry/nuxt'
import {
  describeDomRecovery,
  domTranslated,
  installDomMutationTolerance,
} from '~/utils/domMutationTolerance'

/** Vue's patch recursion alone is deeper than V8's default 10 frames. */
const RECOVERY_STACK_FRAMES = 50

/**
 * Installed before the app mounts, so hydration and every later patch run on tolerant DOM
 * operations. A recovery on a translated page is expected and stays silent. One no translator
 * explains can still be a patch bug of ours, so it is reported once per page load, as a warning
 * with the shape of the nodes involved. Without a Sentry client the capture is a no-op.
 */
export default defineNuxtPlugin({
  name: 'dom-mutation-tolerance',
  enforce: 'pre',
  setup() {
    let reported = false
    installDomMutationTolerance(Node.prototype, (op, detail) => {
      if (reported) return
      reported = true
      // Described now: by the time the report goes out the nodes may have moved again.
      const where = describeDomRecovery(detail)
      // Created inside the recovering DOM call, so its stack is the patch that got the wrong anchor.
      const limit = Error.stackTraceLimit
      Error.stackTraceLimit = RECOVERY_STACK_FRAMES
      const error = new Error(`DOM ${op} recovered: node moved outside its parent`)
      Error.stackTraceLimit = limit
      // Later, when a translator has had the chance to leave its marks.
      setTimeout(() => {
        if (domTranslated(document)) return
        Sentry.captureException(error, { level: 'warning', tags: where })
      }, 1000)
    })
  },
})
