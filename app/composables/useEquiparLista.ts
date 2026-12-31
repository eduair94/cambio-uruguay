import { announceSavedList } from '~/utils/accountListEvent'
import {
  EQUIPAR_LISTA_MAX,
  equiparListaValida,
  type EquiparListaLine,
} from '~/utils/equiparProductos'

const STORAGE_KEY = 'cu_equipar_lista'

/**
 * The reader's list for /equipar-casa-uruguay: snapshots of the listings they picked, in the
 * browser and, when they are signed in, in their account (services/accountListSync.ts). The list is
 * theirs: "mi lista" is `noindex`.
 *
 * `ready` flips after the first mount reads storage, so SSR renders the empty state and the client
 * fills it in without a hydration mismatch. Every storage access sits in a try/catch: private
 * browsing and a full quota must degrade to "the list forgets", never to a broken page.
 */
export function useEquiparLista() {
  const lines = useState<EquiparListaLine[]>('equipar-lista', () => [])
  const ready = useState('equipar-lista-ready', () => false)
  const limited = ref(false)
  // Shared like the list: without storage, what is on the screen is the only copy.
  const storageFailed = useState('equipar-lista-failed', () => false)

  function read() {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
      if (Array.isArray(stored)) {
        const seen = new Set<string>()
        const next = stored
          .filter(equiparListaValida)
          .filter(line => (seen.has(line.listingId) ? false : (seen.add(line.listingId), true)))
          .slice(0, EQUIPAR_LISTA_MAX)
        // The same list is not a change: every card on the screen would be drawn again.
        if (JSON.stringify(next) !== JSON.stringify(lines.value)) lines.value = next
      }
    } catch {
      /* Private browsing and malformed local data must not block the directory. */
    }
    ready.value = true
  }
  const refresh = () => {
    if (!storageFailed.value) read()
  }
  // Another tab, or another device of the same account, changed the list. It can happen while no page
  // listens, so what is stored is read again on each mount and before each change: writing an old copy
  // would take out of the account what is missing in it.
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) read()
  }
  onMounted(() => {
    refresh()
    window.addEventListener('storage', onStorage)
  })
  onBeforeUnmount(() => window.removeEventListener('storage', onStorage))

  function persist(next: EquiparListaLine[]) {
    lines.value = next
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      storageFailed.value = false
      announceSavedList(STORAGE_KEY)
    } catch {
      storageFailed.value = true
    }
  }

  const has = (listingId: string) => lines.value.some(line => line.listingId === listingId)

  function add(line: EquiparListaLine) {
    refresh()
    if (has(line.listingId)) return
    limited.value = lines.value.length >= EQUIPAR_LISTA_MAX
    if (limited.value) return
    persist([...lines.value, line])
  }

  function remove(listingId: string) {
    refresh()
    persist(lines.value.filter(line => line.listingId !== listingId))
  }

  function toggle(line: EquiparListaLine) {
    if (has(line.listingId)) remove(line.listingId)
    else add(line)
  }

  /** Puts these lines (new prices, or an undone removal) in the reader's order, and keeps any other. */
  function replace(next: EquiparListaLine[]) {
    refresh()
    const given = new Set(next.map(line => line.listingId))
    const others = lines.value.filter(line => !given.has(line.listingId))
    persist([...next, ...others].filter(equiparListaValida).slice(0, EQUIPAR_LISTA_MAX))
  }

  function clear() {
    persist([])
  }

  return { lines, ready, limited, storageFailed, has, add, remove, toggle, replace, clear }
}
