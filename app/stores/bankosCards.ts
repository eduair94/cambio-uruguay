import { defineStore } from 'pinia'
import {
  BANKOS_CARDS,
  BANKOS_CARDS_STORAGE_KEY,
  mergeCardIds,
  sanitizeCardIds,
} from '~/utils/bankos'
import { BANKOS_PRODUCTS_STORAGE, sanitizeCardProducts } from '~/utils/bankosBenefit'

type AuthFetch = <T>(url: string, opts?: any) => Promise<T>

/**
 * The user's selected Bankos cards for `/descuentos-con-tarjeta-uruguay`.
 *
 * Anonymous: localStorage only. On login the local selection is UNIONED with the account's saved
 * one (login never drops a card the user picked while logged out — {@link mergeCardIds}) and changes
 * are debounced to `/api/me/bankos-cards`. Mirrors {@link useImportCartStore}.
 */
export const useBankosCardsStore = defineStore('bankosCards', () => {
  const cards = ref<string[]>([])
  /**
   * Qué producto tiene de cada tarjeta (`{ scotiabank_credit: 'platinum' }`). Opcional: sin
   * elegir, la página muestra el techo del beneficio en vez del número de su tarjeta.
   */
  const products = ref<Record<string, string>>({})
  const loggedIn = ref(false)
  // The "new discount" alert opt-in is NOT here: components/bankos/DiscountAlertsDialog.vue owns it
  // through /api/me/bankos-alerts. It used to ride on the card sync below and a failed sync left the
  // button saying "Avisos activados" with nothing saved.

  let pushFn: ((ids: string[], chosen: Record<string, string>) => Promise<unknown>) | null = null
  let pushTimer: ReturnType<typeof setTimeout> | null = null
  let localLoaded = false

  /** `fromOtherTab`: un hueco en el almacenamiento es «la otra pestaña lo vació», no «nada guardado». */
  function readLocal(fromOtherTab = false) {
    try {
      const raw = window.localStorage.getItem(BANKOS_CARDS_STORAGE_KEY)
      if (raw) cards.value = sanitizeCardIds(JSON.parse(raw))
      else if (fromOtherTab) cards.value = []
    } catch {
      /* corrupt storage -> start empty */
    }
    try {
      const raw = window.localStorage.getItem(BANKOS_PRODUCTS_STORAGE)
      if (raw) products.value = sanitizeCardProducts(JSON.parse(raw))
      else if (fromOtherTab) products.value = {}
    } catch {
      /* corrupt storage -> no product chosen */
    }
  }

  function loadLocal() {
    if (localLoaded || !import.meta.client) return
    localLoaded = true
    readLocal()
    // Otra pestaña cambió las tarjetas: sin esto, ésta seguía con la lista vieja y al tocar
    // cualquier tarjeta la escribía entera, borrando lo que se había sumado en la otra.
    window.addEventListener('storage', event => {
      if (event.storageArea !== window.localStorage) return
      if (
        event.key &&
        event.key !== BANKOS_CARDS_STORAGE_KEY &&
        event.key !== BANKOS_PRODUCTS_STORAGE
      )
        return
      readLocal(true)
    })
  }

  /**
   * NUNCA escribe antes de haber leído. Esa condición es el arreglo de un bug que borraba la
   * selección de todo el mundo en cada visita.
   *
   * Qué pasaba: la página usa el store durante el SSR, así que pinia serializa `cards: []` en el
   * payload; al hidratar, el cliente le asigna ese `[]` al ref, el watcher de abajo dispara, y
   * `persistLocal` pisaba el localStorage con "[]" — todo antes de que `loadLocal()` (que corre en
   * onMounted) alcanzara a leerlo. Medido en producción con un hook sobre Storage.setItem: la
   * escritura del "[]" ocurría a los 1.379 ms. Y como sin tarjetas seleccionadas la página no
   * dibuja el mapa ni llama a /api/bankos/*, el efecto era que cada visitante que volvía se
   * encontraba el producto vacío y tenía que elegir las tarjetas otra vez.
   */
  function persistLocal() {
    if (!import.meta.client || !localLoaded) return
    try {
      window.localStorage.setItem(BANKOS_CARDS_STORAGE_KEY, JSON.stringify(cards.value))
      window.localStorage.setItem(BANKOS_PRODUCTS_STORAGE, JSON.stringify(products.value))
    } catch {
      /* quota / private mode -> ignore */
    }
  }

  function schedulePush() {
    if (!loggedIn.value || !pushFn) return
    if (pushTimer) clearTimeout(pushTimer)
    pushTimer = setTimeout(() => {
      pushFn?.([...cards.value], { ...products.value }).catch(() => {})
    }, 800)
  }

  watch(
    [cards, products],
    () => {
      persistLocal()
      schedulePush()
    },
    { deep: true }
  )

  // --- mutations -----------------------------------------------------------
  function setCards(next: string[]) {
    cards.value = sanitizeCardIds(next)
  }
  function toggle(id: string) {
    cards.value = cards.value.includes(id)
      ? cards.value.filter(c => c !== id)
      : sanitizeCardIds([...cards.value, id])
  }
  /** Elegir (o, con `null`, dejar de elegir) el producto de una tarjeta. */
  function setProduct(cardId: string, productId: string | null) {
    const others = Object.entries(products.value).filter(([id]) => id !== cardId)
    products.value = sanitizeCardProducts(
      Object.fromEntries(productId ? [...others, [cardId, productId]] : others)
    )
  }
  function selectAll() {
    cards.value = BANKOS_CARDS.map(c => c.id)
  }
  function clear() {
    cards.value = []
  }

  // --- account sync --------------------------------------------------------
  /** On login: union local + account selection, adopt it, push back. */
  async function hydrateFromAccount(authFetch: AuthFetch) {
    loadLocal()
    loggedIn.value = true
    pushFn = (ids, chosen) =>
      authFetch('/api/me/bankos-cards', {
        method: 'PUT',
        body: { cards: ids, products: chosen },
      })
    try {
      const remote = await authFetch<{ cards: string[]; products?: Record<string, string> }>(
        '/api/me/bankos-cards'
      )
      const merged = mergeCardIds(cards.value, remote?.cards)
      // Lo elegido en este navegador gana: es lo último que la persona tocó.
      const chosen = { ...sanitizeCardProducts(remote?.products), ...products.value }
      cards.value = merged
      products.value = chosen
      await pushFn(merged, chosen)
    } catch {
      /* offline / not configured -> keep local selection */
    }
  }

  /** On logout: stop syncing; keep the local selection for the anonymous session. */
  function onLogout() {
    loggedIn.value = false
    pushFn = null
    if (pushTimer) clearTimeout(pushTimer)
  }

  return {
    cards,
    products,
    loggedIn,
    loadLocal,
    setCards,
    setProduct,
    toggle,
    selectAll,
    clear,
    hydrateFromAccount,
    onLogout,
  }
})
