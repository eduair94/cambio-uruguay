import { ssrRecovery } from '~/utils/chunkError'
import { mayReloadFor, mismatchedModule, repairModule } from '~/utils/moduleRepair'

export default defineNuxtPlugin({
  name: 'ssr-snapshot',
  // Nuxt 4.4 revives payloads at -30; its router is a pre plugin at -20 and awaits the first route.
  order: -25,
  setup(nuxtApp) {
    ssrRecovery.capture(
      document,
      window.location.href,
      Boolean(nuxtApp.payload.serverRendered),
      nuxtApp.payload.error
    )
    nuxtApp.hook('app:error', async error => {
      ssrRecovery.noteStartupError()
      const url = mismatchedModule(error, window.location.origin)
      // Only before the first render: later on there may be a half-filled form on screen.
      if (!url || !ssrRecovery.forUrl(window.location.href)) return
      const { copy } = await repairModule(url)
      if (copy !== 'replaced' || !mayReloadFor(url, () => window.sessionStorage)) return
      // The error report goes out with the same answer; give it the time to leave.
      setTimeout(() => ssrRecovery.requestReload(() => window.location.reload()), 300)
    })
    nuxtApp.hook('app:suspense:resolve', () => ssrRecovery.finishHydration(nuxtApp.payload.error))
  },
})
