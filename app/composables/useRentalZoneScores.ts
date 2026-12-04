import type { RentalZoneScores } from '~/utils/rentalZoneTypes'

const RETRY_AFTER_MS = 30_000
let lastTry = 0

/**
 * The neighbourhood bars' data, fetched once per page in the browser and shared by every card.
 * Nothing is rendered from it during SSR, so hydration never sees a state the server did not.
 */
export function useRentalZoneScores() {
  const scores = useState<RentalZoneScores | null>('rental-zone-scores', () => null)
  const status = useState<'idle' | 'loading' | 'ready' | 'error'>(
    'rental-zone-scores-status',
    () => 'idle'
  )
  onMounted(() => {
    // A failed read is not final: a card or quick view that mounts later asks again, at most
    // once every half minute (cards mount all the time while the list scrolls).
    if (status.value === 'error' && Date.now() - lastTry < RETRY_AFTER_MS) return
    if (status.value !== 'idle' && status.value !== 'error') return
    lastTry = Date.now()
    status.value = 'loading'
    $fetch<RentalZoneScores>('/api/rentals/zone-scores', { retry: 0, timeout: 15_000 })
      .then(value => {
        scores.value = value
        status.value = 'ready'
      })
      .catch(() => {
        status.value = 'error'
      })
  })
  return { scores, status }
}
