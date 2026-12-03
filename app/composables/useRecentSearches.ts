import {
  RECENT_SEARCH_STORAGE_PREFIX,
  forgetRecentSearch,
  parseRecentSearches,
  rememberRecentSearch,
  type RecentSearch,
} from '~/utils/recentSearches'

/**
 * Las búsquedas recientes de UN directorio (`id`: 'autos', 'motos', 'alquileres'…), guardadas en
 * `localStorage`. El servidor no sabe nada de ellas: la lista arranca vacía y se lee al montar,
 * así el HTML del servidor y el de la hidratación son el mismo. Ver `utils/recentSearches.ts`.
 *
 * Si el almacenamiento falla (modo privado, cuota, bloqueado) el directorio anda igual y la lista
 * queda vacía: nunca es un error para el visitante.
 */
export function useRecentSearches(id: string) {
  const storageKey = RECENT_SEARCH_STORAGE_PREFIX + id
  const items = ref<RecentSearch[]>([])
  /** El instante con que se dibujan los «hace 20 min»: se fija al leer, no en cada render. */
  const now = ref(0)

  function read() {
    now.value = Date.now()
    try {
      items.value = parseRecentSearches(window.localStorage.getItem(storageKey), now.value)
    } catch {
      items.value = []
    }
  }

  function write() {
    try {
      if (items.value.length) window.localStorage.setItem(storageKey, JSON.stringify(items.value))
      else window.localStorage.removeItem(storageKey)
    } catch {
      // Sin almacenamiento la lista vive hasta que se cierra la pestaña.
    }
  }

  /** La búsqueda que se acaba de ver: pasa adelante, sin repetirse ni dejar sus pasos. */
  function remember(entry: Omit<RecentSearch, 'at'>) {
    if (!import.meta.client) return
    read()
    items.value = rememberRecentSearch(items.value, { ...entry, at: Date.now() }, Date.now())
    write()
  }

  function forget(params: Record<string, string>) {
    items.value = forgetRecentSearch(items.value, params)
    write()
  }

  function clear() {
    items.value = []
    write()
  }

  /** Deshacer un borrado: la lista vuelve a ser la de antes. */
  function restore(list: readonly RecentSearch[]) {
    items.value = [...list]
    write()
  }

  // Otra pestaña del mismo sitio buscó algo: esta lista lo muestra sin recargar.
  function onStorage(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) read()
  }

  onMounted(() => {
    read()
    window.addEventListener('storage', onStorage)
  })
  onBeforeUnmount(() => window.removeEventListener('storage', onStorage))

  return { items: readonly(items), now: readonly(now), remember, forget, clear, restore }
}
