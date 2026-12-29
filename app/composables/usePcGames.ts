import { computed, onScopeDispose, reactive, ref, shallowRef, watch } from 'vue'
import { PC_GAMES_API, type PcGameItem, type PcGamesResponse } from '~/utils/pcGames'

/**
 * El buscador de juegos con sus requisitos (`/api/computadoras/juegos`): sin texto trae los más
 * jugados. Con `aviso`, cada uno dice si esa computadora lo corre. No pide nada hasta `start()`.
 */
export function usePcGames(aviso?: () => string) {
  const search = ref('')
  const items = shallowRef<PcGameItem[]>([])
  const status = ref<PcGamesResponse['status'] | null>(null)
  const pending = ref(false)
  /** Los nombres ya vistos, para lo elegido que la búsqueda siguiente no trae. */
  const names = reactive(new Map<string, string>())
  let started = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let request: AbortController | null = null

  async function load() {
    request?.abort()
    const current = new AbortController()
    request = current
    pending.value = true
    try {
      const found = await $fetch<PcGamesResponse>(PC_GAMES_API, {
        query: { q: search.value.trim() || undefined, aviso: aviso?.() },
        signal: current.signal,
        timeout: 12_000,
      })
      if (request !== current) return
      status.value = found.status
      items.value = found.items
      for (const game of found.items) names.set(game.slug, game.name)
    } catch {
      if (request !== current) return
      status.value = 'unavailable'
      items.value = []
    } finally {
      if (request === current) pending.value = false
    }
  }

  function start() {
    if (started) return
    started = true
    void load()
  }
  watch(search, (next, previous) => {
    if (!started || next.trim() === previous.trim()) return
    clearTimeout(timer)
    timer = setTimeout(() => void load(), 300)
  })
  onScopeDispose(() => {
    clearTimeout(timer)
    request?.abort()
    request = null
  })

  const empty = computed(() => {
    if (pending.value || !status.value) return 'Buscando juegos…'
    if (status.value === 'unavailable') return 'El buscador de juegos no contesta ahora.'
    if (status.value === 'preparing') return 'Todavía estamos cargando los requisitos.'
    return 'No tenemos los requisitos de ese juego.'
  })
  return { search, items, status, pending, names, empty, start }
}
