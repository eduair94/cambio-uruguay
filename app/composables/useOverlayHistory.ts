import type { MaybeRefOrGetter, Ref } from 'vue'
import {
  createOverlayHistory,
  type OverlayCloseReason,
  type OverlayHandle,
  type OverlayHistory,
} from '~/utils/overlayHistory'

let controller: OverlayHistory | null = null

function overlayHistory(): OverlayHistory {
  if (controller) return controller
  const router = useRouter()
  const created = createOverlayHistory({
    history: window.history,
    listen: handler => window.addEventListener('popstate', handler),
    // La llave del propio router (la usa su `go(delta, false)`); no está en el tipo público.
    pauseRouter: () =>
      (router.options.history as { pauseListeners?: () => void }).pauseListeners?.(),
    syncRouter: () => {
      const { pathname, search, hash } = window.location
      void router.replace(pathname + search + hash).catch(() => {})
    },
    userActive: () =>
      (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation
        ?.isActive ?? true,
    setTimeout: (fn, ms) => window.setTimeout(fn, ms),
    clearTimeout: id => window.clearTimeout(id as number),
  })
  controller = created
  // Un enlace, un push o un replace con un popup abierto: primero salen sus entradas, así la
  // entrada nueva queda encima de la de la página y Atrás, desde ahí, vuelve a la página.
  router.beforeEach(() => (created.busy ? created.unwind().then(() => true) : true))
  router.afterEach(() => created.arrived())
  return created
}

export interface OverlayHistoryOptions {
  /**
   * Cómo cerrarlo. Por defecto pone en false el ref recibido (v-model / defineModel). Recibe el
   * motivo (`utils/overlayHistory.ts`, OverlayCloseReason): sólo con `back` tiene sentido devolver
   * el foco a lo que lo abrió.
   */
  close?: (reason: OverlayCloseReason) => void
  /** Apagado se comporta como antes (p. ej. un panel que sólo es popup en el celular). */
  enabled?: MaybeRefOrGetter<boolean>
}

/**
 * Atrás (el botón del navegador o el gesto del celular) cierra el popup en vez de salir de la
 * página; cerrarlo a mano consume su entrada del historial. Ver `utils/overlayHistory.ts`.
 *
 * Es para popups modales o de pantalla completa (cajón de filtros, guardados, alertas, visor de
 * fotos, vista rápida). Los menús chicos anclados (VMenu) no lo usan. Un campo con lista (`pickers/`),
 * el calendario y el idioma sí, pero sólo en el teléfono, donde son un popup (usePhonePopup.ts).
 *
 * El popup manejado lleva además `:close-on-back="false"`: el de Vuetify sólo ve navegaciones del
 * router y, con dos mecanismos a la vez, uno de ellos retrocede de más. Lo vigila
 * `tests/unit/overlayHistoryAdoption.test.ts`.
 *
 *   const open = defineModel<boolean>('open', { default: false })
 *   useOverlayHistory(open)
 */
export function useOverlayHistory(
  open: Ref<boolean> | (() => boolean),
  options: OverlayHistoryOptions = {}
): void {
  if (!import.meta.client) return
  const read = typeof open === 'function' ? open : () => open.value
  const close =
    options.close ??
    (() => {
      if (isRef(open)) open.value = false
    })
  const history = overlayHistory()
  let handle: OverlayHandle | null = null

  function onOpen() {
    if (handle || !toValue(options.enabled ?? true)) return
    const own: OverlayHandle = {
      close: reason => {
        if (handle === own) handle = null
        close(reason)
      },
    }
    handle = own
    void history
      .open(own, () => handle === own && read())
      .then(pushed => {
        if (!pushed && handle === own) handle = null
      })
  }
  function onClose() {
    const own = handle
    handle = null
    // No hace nada si Atrás o el router ya sacaron la entrada.
    if (own) history.close(own)
  }

  // sync: la entrada sale ANTES de un router.push del mismo tick (aplicar filtros, abrir una
  // búsqueda guardada, «Ver ficha» desde un visor).
  watch(
    read,
    (now, was) => {
      if (now && !was) onOpen()
      else if (!now && was) onClose()
    },
    { flush: 'sync' }
  )
  onMounted(() => {
    if (read()) onOpen()
  })
  // Desmontado abierto (un v-if en la misma página) vale como cerrarlo. Si hubo una navegación, el
  // guard o el popstate ya lo sacaron de la pila y esto no toca el historial.
  onScopeDispose(onClose)
}
