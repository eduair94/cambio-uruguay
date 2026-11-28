// app/composables/useAdFreeOffer.ts
//
// The one way into the ad-free offer from a button that sits next to an ad: a signed-in reader goes
// straight to /cuenta/sin-publicidad; a signed-out one gets the sign-in popup FIRST (the benefit
// lives on the account, so there is nothing to do without one) and lands on the offer by itself as
// soon as the sign-in completes. Closing the popup without signing in drops the pending step.
import { effectScope, watch } from 'vue'
import { adFreeOffered, promotionParams, type AdFreeSlot } from '~/utils/adFreeFunnel'

// Module-level on purpose: the button that asked can unmount before the sign-in lands (a donor's
// ads disappear the moment the account is known), and the step must still finish. One watcher per
// browser tab, created on the first click.
let pendingPath: string | null = null
let watching = false

function watchSignIn(store: ReturnType<typeof useAuthStore>, router: ReturnType<typeof useRouter>) {
  if (watching) return
  watching = true
  effectScope(true).run(() => {
    watch(
      () => store.isLoggedIn,
      loggedIn => {
        if (!loggedIn || !pendingPath) return
        const to = pendingPath
        pendingPath = null
        store.closeDialog()
        void router.push(to)
      }
    )
    watch(
      () => store.dialogOpen,
      open => {
        if (open || store.isLoggedIn) return
        // The store closes the popup as soon as `signInWithPopup` resolves, and the user object
        // arrives through `onAuthStateChanged` a moment later: wait for it before calling the
        // close a refusal.
        setTimeout(() => {
          if (!store.isLoggedIn && !store.dialogOpen) pendingPath = null
        }, 4000)
      }
    )
  })
}

export function useAdFreeOffer() {
  const store = useAuthStore()
  const router = useRouter()
  const localePath = useLocalePath()
  const track = useTrack()
  const offered = adFreeOffered(
    useRuntimeConfig().public.adFree as { mercadopago?: boolean; paypal?: boolean }
  )
  const offerPath = computed(() => localePath('/cuenta/sin-publicidad'))

  function start(slot: AdFreeSlot, extra: Record<string, string> = {}) {
    track('select_promotion', { ...promotionParams(slot), ...extra })
    if (store.isLoggedIn) {
      void router.push(offerPath.value)
      return
    }
    pendingPath = offerPath.value
    watchSignIn(store, router)
    track('ad_free_sign_in_prompt', { creative_slot: slot })
    store.openDialog()
  }

  return { offered, offerPath, start }
}
