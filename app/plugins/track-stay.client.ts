import { measurementContext, measurementPath } from '~/utils/engagementMeasurement'
import { watchStay } from '~/utils/visitStay'

const SENT_KEY = 'cu_stay_sent'

// One `visit_stay` per tab (utils/visitStay.ts). Consent Mode stays with the existing gtag setup.
export default defineNuxtPlugin(() => {
  try {
    if (sessionStorage.getItem(SENT_KEY)) return
  } catch {
    // Without storage a reload may repeat the event: GA4 counts visits, not events.
  }
  const router = useRouter()
  const { gtag } = useGtag()
  const visible = () => document.visibilityState === 'visible'
  const onVisibility = () => watch.setVisible(visible())
  /** False on a page that is not measured: the event then waits for one that is. */
  const send = () => {
    const path = measurementPath(router.currentRoute.value)
    if (!path) return false
    try {
      gtag('event', 'visit_stay', measurementContext(path, location.origin))
      sessionStorage.setItem(SENT_KEY, '1')
    } catch {
      // Analytics never interrupts the visit.
    }
    return true
  }
  const watch = watchStay(visible(), () => {
    document.removeEventListener('visibilitychange', onVisibility)
    if (send()) return
    const removeHook = router.afterEach(() => {
      if (send()) removeHook()
    })
  })
  document.addEventListener('visibilitychange', onVisibility)
  if (import.meta.hot)
    import.meta.hot.dispose(() => {
      watch.stop()
      document.removeEventListener('visibilitychange', onVisibility)
    })
})
