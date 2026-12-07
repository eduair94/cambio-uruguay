// A browser driven by a program gets the page, not the offline cache.
//
// Installing the service worker downloads the whole Workbox precache (every js/css/png/svg of the
// build, about 280 files). A reader pays that once and gets fast repeat visits; a crawler that
// loads one page and leaves pays it on every fresh profile and gets nothing. Measured 3–6/12/2026:
// a wave of automated desktop browsers multiplied the requests Cloudflare served several times
// over while Analytics, which already ignores these clients (utils/automatedClient.ts), barely
// saw them.
//
// @vite-pwa/nuxt registers the worker unconditionally in its own client plugin (`immediate: true`)
// and offers no hook to veto it, and switching that plugin off also changes how the worker takes
// control (`clientsClaim`/`skipWaiting`). So the readers' path stays exactly as it was and the veto
// happens at the only seam left before that plugin runs: for an automated client, and only for
// it, `register()` rejects. The module already handles a rejected registration
// (`service-worker:registration-failed`), so nothing else notices.
//
// Same detector and same limits as the Analytics gate: it stops whoever does not hide (WebDriver,
// Playwright, Puppeteer, headless Chrome, our own audits), not a bot that pretends to be a person.
// A worker registered before this existed is left alone.
//
// THE TRAP IT LEAVES: under Playwright the worker never registers, which reads the same as "the
// PWA is broken". A test that needs the worker sets `localStorage.cu_worker_automation = '1'`
// before loading (tests/e2e/site-loading.spec.ts).
import { WORKER_AUTOMATION_KEY, isAutomatedClient } from '~/utils/automatedClient'

export default defineNuxtPlugin({
  name: 'pwa-automation-guard',
  // The module's registration plugin is `enforce: 'post'`; this has to run before it.
  enforce: 'pre',
  setup() {
    if (!('serviceWorker' in navigator)) return
    let wantsWorker = false
    try {
      // Reading `window.localStorage` throws when the site's data is blocked.
      wantsWorker = window.localStorage?.getItem(WORKER_AUTOMATION_KEY) === '1'
    } catch {
      // No storage: an automated browser stays without a worker, which is the cheap default.
    }
    if (!isAutomatedClient(navigator, wantsWorker)) return
    Object.defineProperty(navigator.serviceWorker, 'register', {
      configurable: true,
      value: () =>
        Promise.reject(new DOMException('Service worker skipped: automated client', 'AbortError')),
    })
  },
})
