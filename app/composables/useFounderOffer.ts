// app/composables/useFounderOffer.ts
//
// The «socio fundador» offer as the server counts it (GET /api/ad-free/founders), read once per
// page load in the browser and shared by every component that shows it. Client-side on purpose:
// pages are cached as HTML, and a counter baked into a cached page would be stale, the one thing
// this offer cannot be. Null until it answers, and null for good if it fails: no offer is shown
// rather than one with made-up numbers.
import type { FounderOffer } from '~/utils/adFreeFunnel'

let inflight: Promise<void> | null = null

export function useFounderOffer() {
  const offer = useState<FounderOffer | null>('ad-free-founder', () => null)

  const checked = useState('ad-free-founder-checked', () => false)

  function load(force = false) {
    if (import.meta.server) return Promise.resolve()
    if (inflight && !force) return inflight
    checked.value = false
    inflight = $fetch<FounderOffer>('/api/ad-free/founders', { timeout: 5000, retry: 0 })
      .then(res => {
        offer.value = res
      })
      .catch(() => {
        offer.value = null
      })
      .finally(() => {
        checked.value = true
      })
    return inflight
  }

  onMounted(() => {
    if (!offer.value) void load()
  })

  /** Only while it takes new founders. */
  const open = computed(() => Boolean(offer.value?.open))
  return {
    offer,
    open,
    checked,
    ready: () => (offer.value ? Promise.resolve() : load()),
    reload: () => load(true),
  }
}
