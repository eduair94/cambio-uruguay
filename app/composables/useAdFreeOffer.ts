// app/composables/useAdFreeOffer.ts
//
// The one way into the ad-free offer from a button anywhere on the site: straight to
// /cuenta/sin-publicidad, signed in or not (2026-12-09). It used to open the sign-in popup FIRST
// for a signed-out reader, before they had seen what they would pay for, and that step lost almost
// everyone who clicked (docs/superpowers/specs/2026-12-09-aporte-conversion-design.md). The offer
// page now takes the payment without an account and asks to sign in afterwards, to put the benefit
// on the account (`signInThen`). A sign-in that leaves the page (Discord's OAuth comes back to
// /cuenta) keeps the step in sessionStorage and plugins/ad-free.client.ts resumes it on the way back
// (`resumeAdFreeAfterSignIn`).
import { effectScope, watch } from 'vue'
import type { AuthDialogReason } from '~/stores/auth'
import { formatAdFreeAmount, type AdFreeCurrency, type AdFreePlan } from '~/utils/adFree'
import {
  adFreeOffered,
  FOUNDER_QUERY,
  founderPromotionParams,
  promotionParams,
  type AdFreeSlot,
} from '~/utils/adFreeFunnel'

// Module-level on purpose: the button that asked can unmount before the sign-in lands (a donor's
// ads disappear the moment the account is known), and the step must still finish. One watcher per
// browser tab, created on the first click.
let pendingPath: string | null = null
let watching = false

/** The step survives a full-page sign-in (Discord) for this long, in this tab only. */
const PENDING_KEY = 'cu_adfree_after_signin'
const PENDING_MAX_MS = 15 * 60_000

type Store = ReturnType<typeof useAuthStore>
type Router = ReturnType<typeof useRouter>

function setPending(path: string | null) {
  pendingPath = path
  try {
    if (path) window.sessionStorage.setItem(PENDING_KEY, JSON.stringify({ path, at: Date.now() }))
    else window.sessionStorage.removeItem(PENDING_KEY)
  } catch {
    // Without storage the step still finishes in this page; only a full-page sign-in loses it.
  }
}

/** A stored step younger than PENDING_MAX_MS and pointing inside the site, or null. */
export function parsePendingStep(raw: string | null, now: number): string | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as { path?: unknown; at?: unknown }
    if (typeof value.path !== 'string' || typeof value.at !== 'number') return null
    // A path of the site only: never `//host` or a full URL someone planted in the tab.
    if (!/^\/(?!\/)/.test(value.path)) return null
    if (!(now - value.at >= 0 && now - value.at < PENDING_MAX_MS)) return null
    return value.path
  } catch {
    return null
  }
}

function go(store: Store, router: Router) {
  const to = pendingPath
  if (!to) return
  setPending(null)
  store.closeDialog()
  void router.push(to)
}

// A guest Firebase login is still a browser, never the account that owns a subscription.
export function hasAdFreeAccount(store: Pick<Store, 'user'>) {
  return Boolean(store.user && !store.user.isAnonymous)
}

function watchSignIn(store: Store, router: Router) {
  if (watching) return
  watching = true
  effectScope(true).run(() => {
    watch(
      () => hasAdFreeAccount(store),
      loggedIn => {
        if (loggedIn) go(store, router)
      }
    )
    watch(
      () => store.dialogOpen,
      open => {
        if (open || hasAdFreeAccount(store)) return
        // The store closes the popup as soon as `signInWithPopup` resolves, and the user object
        // arrives through `onAuthStateChanged` a moment later: wait for it before calling the
        // close a refusal.
        setTimeout(() => {
          if (pendingPath && !hasAdFreeAccount(store) && !store.dialogOpen) setPending(null)
        }, 4000)
      }
    )
  })
}

/** On load (plugins/ad-free.client.ts): finish a step a full-page sign-in interrupted. */
export function resumeAdFreeAfterSignIn(store: Store, router: Router) {
  let raw: string | null
  try {
    raw = window.sessionStorage.getItem(PENDING_KEY)
  } catch {
    return
  }
  const path = parsePendingStep(raw, Date.now())
  if (!path) {
    if (raw) setPending(null)
    return
  }
  pendingPath = path
  watchSignIn(store, router)
  if (hasAdFreeAccount(store)) go(store, router)
}

/**
 * Signs in and ends up at `path`, also when the sign-in leaves the page. For any step that needs an
 * account (the ad-free offer, the permission of an application).
 */
export function signInToReach(
  store: Store,
  router: Router,
  path: string,
  reason: AuthDialogReason
) {
  setPending(path)
  watchSignIn(store, router)
  store.openDialog(reason)
}

export function useAdFreeOffer() {
  const store = useAuthStore()
  const router = useRouter()
  const localePath = useLocalePath()
  const track = useTrack()
  const config = useRuntimeConfig().public.adFree as
    { mercadopago?: boolean; paypal?: boolean } | undefined
  const offered = adFreeOffered(config)

  function priceText(prices: Readonly<Record<AdFreeCurrency, number>>) {
    const uyu = formatAdFreeAmount(prices.UYU, 'UYU')
    const usd = formatAdFreeAmount(prices.USD, 'USD')
    if (config?.mercadopago && !config.paypal) return uyu
    if (config?.paypal && !config.mercadopago) return usd
    return `${uyu} o ${usd}`
  }
  const offerPath = computed(() => localePath('/cuenta/sin-publicidad'))

  /** The offer, with the plan preselected when the button knows which one fits (a lead desk). */
  function offerUrl(plan?: AdFreePlan): string {
    return plan ? `${offerPath.value}?plan=${plan}` : offerPath.value
  }

  function start(slot: AdFreeSlot, extra: Record<string, string> = {}, plan?: AdFreePlan) {
    track('select_promotion', { ...promotionParams(slot), ...extra })
    void router.push(offerUrl(plan))
  }

  /** The offer page with the «socio fundador» choice made (monthly, Lector, founder price). */
  const founderUrl = computed(() => `${offerPath.value}?${FOUNDER_QUERY}`)

  function startFounder(slot: AdFreeSlot, extra: Record<string, string> = {}) {
    track('select_promotion', { ...founderPromotionParams(slot), ...extra })
    void router.push(founderUrl.value)
  }

  /**
   * Sign in to claim a guest payment or to start a monthly subscription. A full-page sign-in
   * resumes the selected step when the account is ready.
   */
  function signInThen(path: string, step: 'claim' | 'monthly' = 'claim') {
    if (hasAdFreeAccount(store)) {
      void router.push(path)
      return
    }
    track('ad_free_sign_in_prompt', { creative_slot: step })
    signInToReach(store, router, path, 'ad-free')
  }

  return { offered, priceText, offerPath, offerUrl, start, founderUrl, startFounder, signInThen }
}
