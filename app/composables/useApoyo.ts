// app/composables/useApoyo.ts
//
// The notice for readers whose browser blocks the ads: finds the blocker, decides when to open the
// notice and counts each step (utils/apoyo.ts, docs/app/APOYO_BLOQUEADOR.md). Only in the browser,
// only on pages that carry ads and only for viewers who get them: a donor, a page without ads and a
// browser of ours never get here (`scriptAllowed`, `viewerLoadsAdsense`).
import { abAssignments } from '~/utils/abTests'
import { viewerLoadsAdsense } from '~/utils/adFree'
import { adFreeOffered, NUDGE_PAGEVIEWS_KEY } from '~/utils/adFreeFunnel'
import {
  APOYO_ALLOW_KEY,
  APOYO_CLOSED_KEY,
  APOYO_COUNTED_KEY,
  APOYO_ORIGIN_KEY,
  apoyoDay,
  apoyoMayShow,
  apoyoOrigin,
  blockerVerdict,
  countOnce,
  type ApoyoArm,
  type ApoyoOrigin,
  type ApoyoStep,
} from '~/utils/apoyo'
import { adsRefusedHere, browserStorage } from '~/utils/automatedClient'

/** Time for the ad script to arrive on a slow phone before asking whether it was blocked. */
const LOOK_AFTER_MS = 6000

/** The arm of this browser, or null out of the test's dates. */
export const currentApoyoArm = (): ApoyoArm | null => abAssignments().apoyo ?? null

/** Counts one step, once per browser and day. Never fails and never waits. */
export function countApoyo(step: ApoyoStep) {
  const local = browserStorage()
  if (!local || adsRefusedHere(navigator, local)) return
  try {
    const next = countOnce(local.getItem(APOYO_COUNTED_KEY), step, apoyoDay(Date.now()))
    if (!next) return
    local.setItem(APOYO_COUNTED_KEY, next)
  } catch {
    // Without storage a step could not be counted once: better not counted.
    return
  }
  void fetch('/api/apoyo/paso', {
    method: 'POST',
    keepalive: true,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ p: step, b: currentApoyoArm() }),
  }).catch(() => {})
}

/** Where this visit to the offer came from; kept in the tab while the reader signs in and pays. */
export function rememberApoyoOrigin(raw: unknown): ApoyoOrigin | null {
  try {
    const origin = apoyoOrigin(raw)
    if (origin) window.sessionStorage.setItem(APOYO_ORIGIN_KEY, origin)
    return origin ?? apoyoOrigin(window.sessionStorage.getItem(APOYO_ORIGIN_KEY))
  } catch {
    return apoyoOrigin(raw)
  }
}

export function closeApoyoFor30Days() {
  try {
    browserStorage()?.setItem(APOYO_CLOSED_KEY, String(Date.now()))
  } catch {
    // It still stays closed on this page.
  }
}

/** The reader is about to allow the ads and reload: the next page says whether they did. */
export function expectAdsAllowed() {
  try {
    browserStorage()?.setItem(APOYO_ALLOW_KEY, String(Date.now()))
  } catch {
    // Not measured, nothing else.
  }
}

const reaches = (url: string, init: RequestInit) =>
  fetch(url, init).then(
    () => true,
    () => false
  )

async function look(pubId: string): Promise<boolean | null> {
  const scope = window as unknown as Record<string, unknown>
  const first = blockerVerdict({ scope, reachable: null, siteReachable: false })
  if (first !== null) return first
  const src = adsenseLoaderScripts(pubId, true, true)[0]?.src
  if (!src) return null
  const reachable = await reaches(src, { mode: 'no-cors' })
  // HEAD and no-store: neither the browser's cache nor the service worker can answer for the site.
  const siteReachable =
    reachable || (navigator.onLine && (await reaches('/', { method: 'HEAD', cache: 'no-store' })))
  return blockerVerdict({ scope, reachable, siteReachable })
}

/** Something else is open or asking, or the reader is typing: the notice waits for another page. */
const pageIsBusy = () =>
  document.visibilityState !== 'visible' ||
  Boolean(document.activeElement?.matches('input, textarea, select, [contenteditable="true"]')) ||
  Boolean(document.querySelector('.v-overlay--active, .cookie-consent'))

/** For the layout: `needed` mounts the notice, which opens itself once per page load. */
export function useApoyoNotice() {
  const needed = ref(false)
  const route = useRoute()
  const viewer = useAdFreeViewer()
  const { pubId, scriptAllowed } = useAds()
  const offered = adFreeOffered(useRuntimeConfig().public.adFree as { mercadopago?: boolean })
  const eligible = computed(
    () => offered && scriptAllowed.value && viewerLoadsAdsense(viewer.value)
  )

  let blocked: boolean | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  async function check() {
    if (blocked === null) {
      blocked = await look(pubId)
      if (blocked === null) return
      countApoyo('revisado')
      if (blocked) countApoyo('bloquea')
    }
    const local = browserStorage()
    if (!local) return
    if (!blocked) {
      if (local.getItem(APOYO_ALLOW_KEY)) {
        countApoyo('permitido')
        local.removeItem(APOYO_ALLOW_KEY)
      }
      return
    }
    // The page may have changed while the answer came.
    if (!eligible.value || pageIsBusy()) return
    const may = apoyoMayShow({
      pages: Number(local.getItem(NUDGE_PAGEVIEWS_KEY)) || 0,
      closedAt: Number(local.getItem(APOYO_CLOSED_KEY)) || null,
      now: Date.now(),
    })
    if (!may) return
    needed.value = true
  }

  onMounted(() => {
    watch(
      [eligible, () => route.path],
      () => {
        clearTimeout(timer)
        if (eligible.value) timer = setTimeout(() => void check().catch(() => {}), LOOK_AFTER_MS)
      },
      { immediate: true }
    )
  })
  onBeforeUnmount(() => clearTimeout(timer))

  return { needed }
}
