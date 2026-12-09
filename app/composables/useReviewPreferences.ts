/**
 * Cómo prefiere repasar avisos esta persona (docs/app/MODO_REPASO.md): con la ficha corta de
 * siempre (`detail`, la recomendada) o de a una carta, estilo Tinder (`cards`), que eligió ella con
 * el botón de la vista rápida. Y si ya vio la línea que explica el gesto, que aparece una sola vez.
 *
 * Y si mira los avisos a pantalla completa (`expanded`, el botón «Pantalla completa» de la vista
 * rápida en escritorio, desde el 9/12/2026).
 *
 * Una preferencia del navegador y de todos los directorios: quien eligió cartas en alquileres las
 * encuentra en autos. Se lee al abrir la vista rápida, que es sólo del navegador.
 */
export type ReviewLayout = 'detail' | 'cards'

const LAYOUT_KEY = 'cu_review_layout_v1'
const HINT_KEY = 'cu_review_hint_v1'
const EXPANDED_KEY = 'cu_quick_view_expanded_v1'

const layout = ref<ReviewLayout>('detail')
const hintSeen = ref(true)
const expanded = ref(false)
let loaded = false

function load() {
  if (loaded || !import.meta.client) return
  loaded = true
  try {
    layout.value = window.localStorage.getItem(LAYOUT_KEY) === 'cards' ? 'cards' : 'detail'
    hintSeen.value = window.localStorage.getItem(HINT_KEY) === '1'
    expanded.value = window.localStorage.getItem(EXPANDED_KEY) === '1'
  } catch {
    // Sin almacenamiento: la ficha corta, y la ayuda no molesta más de una vez por pestaña.
    hintSeen.value = false
  }
}

function store(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Vale para esta pestaña.
  }
}

export function useReviewPreferences() {
  load()
  function setLayout(next: ReviewLayout) {
    layout.value = next
    store(LAYOUT_KEY, next)
  }
  function dismissHint() {
    if (hintSeen.value) return
    hintSeen.value = true
    store(HINT_KEY, '1')
  }
  function setExpanded(next: boolean) {
    expanded.value = next
    store(EXPANDED_KEY, next ? '1' : '0')
  }
  return {
    layout: readonly(layout),
    hintSeen: readonly(hintSeen),
    expanded: readonly(expanded),
    setLayout,
    dismissHint,
    setExpanded,
  }
}
