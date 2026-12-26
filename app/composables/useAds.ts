// app/composables/useAds.ts
import {
  adDensityForPath,
  adsFlagOn,
  isCalculatorPath,
  maxAdSlots,
  type AdDensity,
} from '~/utils/ads'
import { viewerShowsAds } from '~/utils/adFree'
import { adsHeldByLanding, landedComparisonPath } from '~/utils/landingComparison'
import { adsRefusedHere, browserStorage } from '~/utils/automatedClient'
import { adsWaitForGesture, onFirstGesture } from '~/utils/unattendedLanding'

/**
 * The places an ad is allowed to be.
 *   - `content-end`  after the article, before the footer. Rendered by the
 *                    default layout on every route that allows ads.
 *   - `in-article`   one unit inside a long read, dropped by the page itself at
 *                    a section break it chose. Only on `normal` density.
 *   - `sidebar`      a fixed 300x600 rail the default layout hangs to the RIGHT
 *                    of the reading column, out of the column and never in it:
 *                    the column gives up 300px plus the gap, the text is never
 *                    interrupted and nothing is pushed down (DESIGN.md → "The
 *                    Rail Is Not The Column Rule"). Desktop only — `display:
 *                    none` under 1280px, so on a phone the IntersectionObserver
 *                    never fires and no request is made — `normal` density
 *                    only, and inert until `NUXT_PUBLIC_ADSENSE_SLOT_SIDEBAR`
 *                    exists: with no slot id the modifier class is never
 *                    applied and the layout is what shipped before the rail.
 *   - `after-tool`   the ONE unit of a calculator (`/herramientas/<x>`), drawn
 *                    by `components/ToolShell.vue` after the result, its
 *                    explainer and its disclaimer — never between the inputs
 *                    and the result. Only with `NUXT_PUBLIC_ADS_TOOLS` on
 *                    (utils/ads.ts: without it a calculator is `none` and
 *                    carries no loader). On those routes the layout close does
 *                    not render, so the page keeps the `light` budget of one.
 *                    Its id is `NUXT_PUBLIC_ADSENSE_SLOT_TOOLS` when it exists
 *                    — a line of its own in AdSense's per-unit report — and
 *                    the closing unit's id otherwise.
 * The rail sticks (top: 80px) while the reader scrolls the column. It is the
 * one sticky format kept, and only because it never covers content: it lives
 * in a column of its own. There is still no overlay, no anchor over the text
 * and no interstitial: those are the formats that cost sessions, and sessions
 * are the traffic.
 */
export type AdPlacement = 'content-end' | 'in-article' | 'sidebar' | 'after-tool'

/** Keys of `runtimeConfig.public.adsenseSlots` (nuxt.config.ts). */
type AdSlotKey = 'contentEnd' | 'inArticle' | 'sidebar' | 'tools'

const SLOT_KEY: Record<AdPlacement, AdSlotKey> = {
  'content-end': 'contentEnd',
  'in-article': 'inArticle',
  sidebar: 'sidebar',
  'after-tool': 'tools',
}

/**
 * The AdSense loader for `useHead`, or nothing.
 *
 * Only after hydration. Auto Ads inserts its own `<div class="google-auto-placed">` into `<main>`
 * as soon as the script runs. With the script in the server HTML that happened while Vue was still
 * hydrating, and the div landed exactly where Vue expected the layout's `div.container_custom`.
 * Same tag, so Vue adopted it without touching the class, rendered the page again inside it and
 * removed the real container: every block without a container of its own went edge to edge, and
 * AdSense threw `no_div` for the ad it had just lost. Measured 2026-09-12 on /avanzado and
 * /alquilar-en-uruguay ("Hydration completed but contains mismatches").
 */
export function adsenseLoaderScripts(pubId: string, allowed: boolean, hydrated: boolean) {
  if (!pubId || !allowed || !hydrated) return []
  return [
    {
      src: `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${pubId}`,
      async: true,
      crossorigin: 'anonymous' as const,
    },
  ]
}

export function useAds() {
  const route = useRoute()
  const publicConfig = useRuntimeConfig().public
  const pubId = (publicConfig.adsensePubId as string) || ''
  const slots = (publicConfig.adsenseSlots ?? {}) as Partial<Record<AdSlotKey, string>>
  // Off unless the owner set NUXT_PUBLIC_ADS_TOOLS, and only AFTER excluding the calculators from
  // Auto Ads in the console (utils/ads.ts → isCalculator).
  const toolsAds = adsFlagOn(publicConfig.adsTools)

  // `definePageMeta({ ads: false })` wins over the route table, and an error page (the 404 renders
  // inside the layout since 2026-12-17) never carries a unit: AdSense counts a screen with no
  // publisher content as a policy violation, and a dead link is exactly that.
  const nuxtError = useError()
  const density = computed<AdDensity>(() =>
    route.meta.ads === false || nuxtError.value
      ? 'none'
      : adDensityForPath(route.path, { toolsAds })
  )
  const onCalculator = computed(() => isCalculatorPath(route.path))

  const maxSlots = computed(() => maxAdSlots(density.value))

  /**
   * The comparator this tab LANDED on with a listing already picked, or null (utils/
   * landingComparison.ts). Null on the server and through hydration: app.vue sets it once, in the
   * same onNuxtReady that lets the loader in and just before it, so a farm landing never loads
   * AdSense for a single tick. While the tab stays on that comparator there is no loader and no
   * unit; any other page follows the route table as usual.
   */
  const landedComparison = useState<string | null>('ads-landed-comparison', () => null)
  const heldByLanding = computed(() => adsHeldByLanding(landedComparison.value, route.path))
  const rememberLanding = (url: unknown) => {
    landedComparison.value = landedComparisonPath(url)
  }

  /**
   * True while a landing with the crawler's signature has had no gesture (utils/
   * unattendedLanding.ts). Only the loader waits: the units keep their place, so nothing moves
   * when it arrives, and a unit that asked before is served from AdSense's own queue.
   */
  const awaitingGesture = useState<boolean>('ads-awaiting-gesture', () => false)
  /**
   * True in a browser of ours or one driven by a program (utils/automatedClient.ts). No gesture
   * lifts it: our own tests click and scroll, and an ad they request is invalid traffic too.
   */
  const ownBrowser = useState<boolean>('ads-own-browser', () => false)
  /** Browser only: app.vue calls it in onNuxtReady. */
  const holdUntilGesture = () => {
    ownBrowser.value = adsRefusedHere(navigator, browserStorage())
    if (ownBrowser.value) return
    awaitingGesture.value = adsWaitForGesture({
      referrer: document.referrer,
      host: location.host,
      language: navigator.language,
      touchPoints: navigator.maxTouchPoints,
    })
    if (awaitingGesture.value) onFirstGesture(window, () => (awaitingGesture.value = false))
  }

  /**
   * Whether the AdSense loader script may run on this route at all. Keeping it
   * off the no-ads routes is the only code-side control over auto ads: once the
   * script is on the page, placement is Google's call, not ours.
   */
  const scriptAllowed = computed(
    () =>
      Boolean(pubId) &&
      density.value !== 'none' &&
      !heldByLanding.value &&
      !awaitingGesture.value &&
      !ownBrowser.value
  )

  // The calculators' unit falls back to the closing unit's id: the same responsive format, so a
  // dedicated id only buys a separate line in the per-unit report, not a different ad.
  const slotIdFor = (placement: AdPlacement) =>
    slots[SLOT_KEY[placement]] || (placement === 'after-tool' ? slots.contentEnd : '') || ''

  /**
   * A manual unit renders only when its ad-unit id is configured. Empty by
   * default, on purpose: the slot ids are meant to be filled in *after* auto
   * ads are dialled back in the AdSense console, so the two never stack.
   */
  // A confirmed donor gets no unit at all; `unknown` keeps them so nobody else's layout shifts.
  const adFreeViewer = useAdFreeViewer()

  const canRender = (placement: AdPlacement) => {
    if (!pubId || !slotIdFor(placement)) return false
    if (!viewerShowsAds(adFreeViewer.value)) return false
    if (density.value === 'none') return false
    if (heldByLanding.value) return false
    // A calculator's one unit is ToolShell's, right after the result and its explainer. The layout
    // close would be a second unit, below "Más herramientas" and "Seguí leyendo", where a visitor
    // who already has the number never scrolls.
    if (onCalculator.value) return placement === 'after-tool'
    if (placement === 'after-tool') return false
    // The article unit and the rail are for long reads only: on a `light`
    // route (a quote, a map, a calculator result) the one unit after the
    // content is the whole budget.
    if (placement !== 'content-end' && density.value !== 'normal') return false
    return true
  }

  return {
    pubId,
    density,
    maxSlots,
    scriptAllowed,
    slotIdFor,
    canRender,
    rememberLanding,
    holdUntilGesture,
  }
}
