import { computed, isRef, onMounted, onScopeDispose, shallowRef, watch } from 'vue'
import type { ComputedRef, Ref, ShallowRef } from 'vue'
import { blockDialogScroll } from '~/utils/dialogScroll'

/**
 * En el teléfono, un menú anclado a su campo queda tapado por el teclado, cortado por el borde o
 * más angosto que sus opciones. Acá se abre como el `<select>` del sistema: un popup centrado sobre
 * un velo, que Atrás cierra. En el escritorio no cambia nada.
 *
 * No lleva entrada en el historial (`useOverlayHistory`): muchas páginas escriben la dirección con
 * cada elección, con la lista todavía abierta. La elección caía sobre esa entrada y se perdía al
 * cerrar, y una lista de varias opciones se cerraba con la primera. Atrás lo atienden dos:
 *  - `CloseWatcher`, el aviso con el que Android cierra un `<select>`: el historial no se mueve;
 *  - donde no existe (Safari, Firefox), el router: la vuelta se cancela y cierra el popup. No ve la
 *    que sale del sitio, y con un cajón abierto debajo se cierran los dos. El `closeOnBack` de
 *    Vuetify no sirve: ignora la vuelta a la entrada de aterrizaje (utils/overlayHistory.ts).
 *
 * Lo usan los campos con lista (`pickers/`) y los VMenu que son un selector (fecha, idioma):
 *
 *   const { phone, popupProps } = usePhonePopup(open, { label: () => t('selectDate') })
 *   <VMenu v-model="open" v-bind="popupProps">
 *
 * El aspecto vive en `assets/css/menus.css` (`.cu-picker`).
 */

/** Un teléfono vertical, o acostado: la tablet y el teléfono ancho se reconocen por el dedo. */
export const PHONE_SCREEN_QUERY =
  '(max-width: 599.98px), (max-width: 959.98px) and (pointer: coarse)'

let screen: ShallowRef<boolean> | null = null

/** Un solo oyente para todo el sitio. Sólo en el navegador. */
export function phoneScreen(): ShallowRef<boolean> {
  if (screen) return screen
  const query = window.matchMedia(PHONE_SCREEN_QUERY)
  const matches = shallowRef(query.matches)
  query.addEventListener('change', event => (matches.value = event.matches))
  screen = matches
  return matches
}

/** Falta en los tipos del DOM de esta versión de TypeScript. */
interface CloseWatcherLike {
  onclose: (() => void) | null
  destroy: () => void
}
type CloseWatcherWindow = Window & { CloseWatcher?: new () => CloseWatcherLike }

export interface PhonePopupLook {
  label: string
  /** Con un buscador adentro: arriba y de alto fijo, para que el teclado no lo tape ni salte. */
  search?: boolean
  style?: Record<string, string>
}

/** Las props que convierten un VMenu en el popup. */
export function phonePopupMenuProps({ label, search = false, style }: PhonePopupLook) {
  return {
    class: 'cu-picker-overlay',
    contentClass: ['cu-picker', { 'cu-picker--search': search }],
    contentProps: { role: 'dialog', 'aria-modal': 'true', 'aria-label': label, style },
    locationStrategy: 'static' as const,
    location: search ? ('top' as const) : ('center' as const),
    scrollStrategy: blockDialogScroll,
    scrim: true,
    maxHeight: undefined,
  }
}

interface PhonePopupOptions {
  label: () => string
  search?: boolean
  /** Cómo cerrarlo cuando `open` no es un ref propio. */
  close?: () => void
}

export function usePhonePopup(
  open: Ref<boolean> | (() => boolean),
  { label, search = false, close }: PhonePopupOptions
) {
  // El servidor no conoce la pantalla: la primera pintura es la del escritorio, igual a la suya.
  const phone = shallowRef(false)
  const room = shallowRef<Record<string, string>>()
  const isOpen = typeof open === 'function' ? open : () => open.value

  onMounted(() => {
    const matches = phoneScreen()
    // Girado con el popup abierto, sigue siendo el popup hasta que se cierra.
    watch(
      [matches, isOpen],
      ([value, opened]) => {
        if (!opened) phone.value = value
      },
      { immediate: true }
    )
  })

  // Lo que el teclado deja libre. `dvh` no lo descuenta.
  function measure() {
    const view = window.visualViewport
    if (!view) return
    room.value = {
      '--cu-picker-room': `${Math.round(view.height)}px`,
      '--cu-picker-top': `${Math.round(view.offsetTop)}px`,
    }
  }
  function stopMeasuring() {
    window.visualViewport?.removeEventListener('resize', measure)
    window.visualViewport?.removeEventListener('scroll', measure)
  }
  const dismiss = () => {
    if (close) close()
    else if (isRef(open)) open.value = false
  }
  const router = useRouter()
  let stopListening: (() => void) | null = null
  let watcher: CloseWatcherLike | null = null
  function watchBack() {
    // El router avisa acá en el mismo turno del `popstate`, antes de correr sus guardas.
    stopListening = router.options.history.listen((_to, _from, { direction }) => {
      if (direction !== 'back') return
      // Vale por esta vuelta: se va al terminar, también si otra guarda falla.
      const stops = [
        router.beforeEach(() => false),
        router.afterEach(() => unblock()),
        router.onError(() => unblock()),
      ]
      const unblock = () => stops.forEach(stop => stop())
      dismiss()
    })
    const { CloseWatcher } = window as CloseWatcherWindow
    if (!CloseWatcher) return
    watcher = new CloseWatcher()
    watcher.onclose = () => {
      watcher = null
      dismiss()
    }
  }
  function release() {
    stopMeasuring()
    stopListening?.()
    stopListening = null
    watcher?.destroy()
    watcher = null
  }
  if (import.meta.client) {
    watch(
      () => phone.value && isOpen(),
      active => {
        release()
        if (!active) return
        watchBack()
        measure()
        window.visualViewport?.addEventListener('resize', measure)
        window.visualViewport?.addEventListener('scroll', measure)
      }
    )
    onScopeDispose(release)
  }

  const popupProps = computed(() =>
    phone.value
      ? {
          ...phonePopupMenuProps({ label: label(), search, style: room.value }),
          closeOnBack: false,
        }
      : undefined
  )
  return { phone: computed(() => phone.value) as ComputedRef<boolean>, popupProps }
}
