import { announceSavedList } from '~/utils/accountListEvent'
import {
  type ListingMark,
  type ListingMarkLimits,
  addListingMark,
  parseListingMarks,
  removeListingMark,
} from '~/utils/listingMarks'

/**
 * Una lista de avisos marcados en este navegador (`utils/listingMarks.ts`): los ocultos de un
 * directorio o los guardados de autos. Como las búsquedas recientes, arranca vacía y se lee al
 * montar (con cuenta, los guardados también viven en ella: services/accountListSync.ts), así el HTML del servidor y el de la hidratación son el mismo; sin almacenamiento
 * (modo privado, cuota) la lista vive hasta cerrar la pestaña y nunca es un error.
 *
 * Dos instancias con la misma clave en la misma página (la lista y la vista rápida) comparten el
 * estado: la lista es una sola por clave.
 */
const lists = new Map<string, Ref<ListingMark[]>>()

export function useListingMarks(storageKey: string, limits: ListingMarkLimits) {
  let items = lists.get(storageKey)
  if (!items || import.meta.server) {
    items = ref<ListingMark[]>([])
    if (import.meta.client) lists.set(storageKey, items)
  }
  const list = items

  function read() {
    try {
      list.value = parseListingMarks(window.localStorage.getItem(storageKey), Date.now(), limits)
    } catch {
      // Sin almacenamiento queda lo que ya había en memoria.
    }
  }
  function write() {
    try {
      if (list.value.length) window.localStorage.setItem(storageKey, JSON.stringify(list.value))
      else window.localStorage.removeItem(storageKey)
      announceSavedList(storageKey)
    } catch {
      // Sin almacenamiento la lista vive hasta que se cierra la pestaña.
    }
  }

  const keys = computed(() => new Set(list.value.map(item => item.key)))
  const has = (key: string) => keys.value.has(key)

  function add(mark: Omit<ListingMark, 'at'>) {
    list.value = addListingMark(list.value, { ...mark, at: Date.now() }, Date.now(), limits)
    write()
  }
  function remove(key: string) {
    list.value = removeListingMark(list.value, key)
    write()
  }
  /** Deshacer: la lista vuelve a ser exactamente la de antes. */
  function restore(previous: readonly ListingMark[]) {
    list.value = [...previous]
    write()
  }
  function clear() {
    list.value = []
    write()
  }

  // Otra pestaña ocultó o guardó algo: esta lista lo muestra sin recargar.
  function onStorage(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) read()
  }
  onMounted(() => {
    read()
    window.addEventListener('storage', onStorage)
  })
  onBeforeUnmount(() => window.removeEventListener('storage', onStorage))

  return { items: readonly(list), keys, has, add, remove, restore, clear }
}
