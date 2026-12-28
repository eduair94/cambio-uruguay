import { useDisplay } from 'vuetify'
import type { MapView } from '~/utils/mapFit'

/** Lo que el marco de un mapa de resultados le pide a `components/map/LocationsMap.vue`. */
interface LocationsMapHandle {
  focusMarker: (id: string) => boolean
  revealMarker: (
    id: string,
    padding: { top: number; right: number; bottom: number; left: number }
  ) => void
  /** Lleva la cámara a un lugar elegido desde fuera del mapa, de cerca. */
  focusPoint: (point: { lat: number; lng: number }, zoom?: number) => void
  getView: () => MapView | null
  exitFullscreen: () => void
  frameElement: () => HTMLElement | null
}

/**
 * El punto elegido en un mapa de resultados: abrirlo, dejarlo a la vista al lado de su panel y cerrarlo
 * con la cruz, con Esc, con Atrás en el teléfono o al bajar por la página. Lo comparten ventas y
 * residenciales; cada mapa dibuja su panel (`MapDetailPanel`) y pide lo que necesite.
 *
 * `map` y `frame` son las refs de `LocationsMap` y de `MapFrame` en la plantilla.
 */
export function useMapSelection({ onClose }: { onClose?: () => void } = {}) {
  const { smAndDown } = useDisplay()
  const map = ref<LocationsMapHandle | null>(null)
  const frame = ref<{ element: HTMLElement | null } | null>(null)
  const frameElement = computed(() => frame.value?.element ?? null)
  const fullscreen = ref(false)
  const selected = ref<string | null>(null)

  function select(id: string) {
    // Embebido, el mapa queda a la vista sobre la hoja (teléfono) o entero en la ventana. A pantalla
    // completa ya es toda la ventana, y la página de abajo no se mueve.
    if (!fullscreen.value)
      frameElement.value?.scrollIntoView({
        block: smAndDown.value ? 'start' : 'nearest',
        behavior: 'instant',
      })
    selected.value = id
  }

  /** El punto elegido queda a la vista en lo que el panel deja libre del mapa. */
  function reveal() {
    const id = selected.value
    const element = map.value?.frameElement() ?? frameElement.value
    const box = element?.getBoundingClientRect()
    if (!id || !box) return
    // A pantalla completa la barra tapa lo de arriba: el punto también tiene que librarla.
    const bar = element?.querySelector('.map-bar')?.getBoundingClientRect()
    const top = bar ? bar.bottom - box.top + 28 : 28
    const panel = element
      ?.querySelector('.map-detail:not(.map-detail--docked)')
      ?.getBoundingClientRect()
    // Lugar para el punto entero y no sólo su centro: una píldora de precio mide unos 80 px.
    const padding = { top, right: 48, bottom: 28, left: 66 }
    if (panel && smAndDown.value) {
      if (panel.top - box.top < top + 52) return
      padding.bottom = Math.max(28, box.bottom - panel.top + 28)
    } else if (panel) {
      padding.right = Math.max(48, box.right - panel.left + 48)
    }
    map.value?.revealMarker(id, padding)
  }

  async function close(restoreFocus = true) {
    const id = selected.value
    selected.value = null
    onClose?.()
    if (restoreFocus && id) {
      await nextTick()
      if (!map.value?.focusMarker(id)) frameElement.value?.focus({ preventScroll: true })
    }
  }

  // En el teléfono el panel es una hoja sobre el mapa: Atrás la cierra (y el foco vuelve al punto) en
  // vez de dejar la vista del mapa. En escritorio es un panel al costado: no se apila.
  useOverlayHistory(() => selected.value !== null, {
    close: reason => void close(reason === 'back'),
    enabled: smAndDown,
  })

  // La hoja del teléfono no sigue a quien baja por la página. A pantalla completa el mapa es toda la
  // ventana, esté donde esté su marco en la página.
  let visibility: IntersectionObserver | null = null
  watch(frameElement, element => {
    visibility?.disconnect()
    visibility = null
    if (!element || typeof IntersectionObserver === 'undefined') return
    visibility = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting && !fullscreen.value) void close(false)
    })
    visibility.observe(element)
  })

  // Esc a pantalla completa: primero cierra el panel, y recién el siguiente sale de la pantalla
  // completa. Ahí el mapa vive en <body>, así que la tecla no pasa por el marco de la página. Va en
  // captura: el mapa escucha la misma tecla en window y mira `defaultPrevented`.
  function onEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !fullscreen.value || !selected.value) return
    if (document.querySelector('.v-dialog.v-overlay--active, .v-menu.v-overlay--active')) return
    event.preventDefault()
    void close()
  }
  onMounted(() => window.addEventListener('keydown', onEscape, true))
  onBeforeUnmount(() => {
    window.removeEventListener('keydown', onEscape, true)
    visibility?.disconnect()
  })

  return { map, frame, fullscreen, selected, select, reveal, close }
}
