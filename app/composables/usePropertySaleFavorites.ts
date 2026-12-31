import { announceSavedList } from '~/utils/accountListEvent'
import { propertySaleValidKey } from '~/utils/propertySales'

const STORAGE_KEY = 'cu_property_sale_favorites'

export function usePropertySaleFavorites() {
  const keys = useState<string[]>('property-sale-favorites', () => [])
  const ready = useState('property-sale-favorites-ready', () => false)
  const limited = ref(false)
  // Shared like the list: without storage, what is on the screen is the only copy.
  const storageFailed = useState('property-sale-favorites-failed', () => false)
  /** The notice of this card or page, which closes by itself. */
  const notStored = ref(false)
  function read() {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
      if (Array.isArray(stored)) {
        const next = [...new Set(stored.filter(propertySaleValidKey))].slice(0, 48)
        // The same list is not a change: the saved view would ask for it again.
        if (next.join() !== keys.value.join()) keys.value = next
      }
    } catch {
      /* Private browsing and malformed local data must not block search. */
    }
    ready.value = true
  }
  const refresh = () => {
    if (!storageFailed.value) read()
  }
  // Another tab, or another device of the same account (services/accountListSync.ts), changed the list.
  // It can happen while no page listens, so what is stored is read again on each mount and before each
  // change: writing an old copy would take out of the account what is missing in it.
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) read()
  }
  onMounted(() => {
    refresh()
    window.addEventListener('storage', onStorage)
  })
  onBeforeUnmount(() => window.removeEventListener('storage', onStorage))
  function toggle(key: string) {
    if (!propertySaleValidKey(key)) return
    refresh()
    limited.value = !keys.value.includes(key) && keys.value.length >= 48
    if (limited.value) return
    keys.value = keys.value.includes(key)
      ? keys.value.filter(item => item !== key)
      : [...keys.value, key]
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(keys.value))
      storageFailed.value = false
      announceSavedList(STORAGE_KEY)
    } catch {
      storageFailed.value = true
      notStored.value = true
    }
  }
  return {
    keys,
    ready,
    limited,
    notStored,
    toggle,
    has: (key: string) => keys.value.includes(key),
  }
}
