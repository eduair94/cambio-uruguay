import type { EmptyResultsSuggestion } from '~/components/EmptyResults.vue'

/** A filter in place, as the directories' chips describe it. */
interface RelaxChip<K> {
  key: string
  label: string
  keys: K[]
}

/** More chips than this and the empty state just offers them, uncounted. */
const MAX_COUNTED = 6

/**
 * For an empty result, how many results each filter in place would bring back if it were taken
 * out: the suggestions of `<EmptyResults>`. Counts only in the browser and only while the result
 * is empty (one request per chip, at most six, all in parallel), so a page that finds something
 * never pays for it. A request that fails leaves its count unknown, never 0: a 0 hides the button.
 */
export function useRelaxCounts<K>(options: {
  /** The result on screen is empty and settled (not a stale one being replaced). */
  active: () => boolean
  chips: () => Array<RelaxChip<K>>
  /** How many results the same search has without these fields. */
  count: (keys: K[], signal: AbortSignal) => Promise<number>
}) {
  const counts = ref<Record<string, number>>({})
  let controller: AbortController | null = null

  watch(
    // A string (key and label: "Desde 2010" → "Desde 2012" keeps the key), so the watcher only
    // fires when the filters really change.
    () =>
      options.active()
        ? options
            .chips()
            .map(chip => `${chip.key}=${chip.label}`)
            .join('|')
        : '',
    async signature => {
      controller?.abort()
      counts.value = {}
      const chips = options.chips()
      if (!import.meta.client || !signature || chips.length > MAX_COUNTED) return
      const current = new AbortController()
      controller = current
      const settled = await Promise.allSettled(
        chips.map(chip => options.count(chip.keys, current.signal))
      )
      if (current.signal.aborted) return
      const next: Record<string, number> = {}
      settled.forEach((result, index) => {
        if (result.status === 'fulfilled' && Number.isFinite(result.value))
          next[chips[index]!.key] = result.value
      })
      counts.value = next
    },
    { immediate: true }
  )
  onScopeDispose(() => controller?.abort())

  return computed<EmptyResultsSuggestion[]>(() =>
    options.chips().map(chip => ({
      key: chip.key,
      label: chip.label,
      count: counts.value[chip.key] ?? null,
    }))
  )
}
