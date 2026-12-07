import { computed, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useDisplay, useRtl } from 'vuetify'
import {
  FILTER_DRAWER_CLASS,
  FILTER_DRAWER_TRANSITION,
  filterDrawerContentStyle,
  type FilterDrawerViewport,
} from '~/utils/filterDrawer'

/**
 * El panel de filtros de un directorio cuando es popup: pantalla completa que sube desde abajo en
 * el teléfono, cajón de fin de línea en la tablet (`utils/filterDrawer.ts` dice por qué). Lo usan
 * `components/rentals/SearchFilters.vue` y `components/directory/FilterPanel.vue`, que antes
 * llevaban cada uno su copia del cajón; cada uno conserva lo que es SUYO (id, data-testid, su
 * clase, el bloqueo de scroll de alquileres) y lo mezcla con `drawerProps`.
 *
 *   const { drawerProps } = useFilterDrawer(() => props.mobile && props.open)
 *   // <VDialog v-bind="{ ...drawerProps, modelValue: open, class: [drawerProps.class, 'mi-clase'] }">
 *
 * `active` es «es popup y está abierto»: la ventana visual se escucha sólo entonces y se suelta al
 * cerrar o al desmontar. Antes el panel de los directorios la escuchaba desde que se montaba, con
 * los filtros cerrados toda la visita; no había motivo y quedó como el de alquileres.
 *
 * La forma sigue a `xs` mientras el panel está abierto, así que si el diálogo está abierto y la ventana cruza los
 * 600 px (girar el teléfono) pasa de hoja a cajón sin cerrarse: cambian la clase de Vuetify y el
 * estilo del contenido, no el componente, y el borrador sigue ahí.
 */
export function useFilterDrawer(active: MaybeRefOrGetter<boolean>) {
  const { xs } = useDisplay()
  const { isRtl } = useRtl()
  const viewport = shallowRef<FilterDrawerViewport | null>(null)
  const sheet = computed(() => xs.value)

  function syncViewport() {
    viewport.value = {
      height: window.visualViewport?.height ?? window.innerHeight,
      top: window.visualViewport?.offsetTop ?? 0,
    }
  }
  function listen() {
    window.visualViewport?.addEventListener('resize', syncViewport)
    window.visualViewport?.addEventListener('scroll', syncViewport)
    window.addEventListener('resize', syncViewport)
  }
  function stopListening() {
    window.visualViewport?.removeEventListener('resize', syncViewport)
    window.visualViewport?.removeEventListener('scroll', syncViewport)
    window.removeEventListener('resize', syncViewport)
  }

  watch(
    () => toValue(active),
    open => {
      if (!import.meta.client) return
      stopListening()
      if (!open) return
      // Antes de pintar: el primer cuadro del panel ya tiene el alto de la ventana visual.
      syncViewport()
      listen()
    },
    { immediate: true }
  )
  onScopeDispose(() => {
    if (import.meta.client) stopListening()
  })

  const drawerProps = computed(() => ({
    class: FILTER_DRAWER_CLASS,
    // La hoja del teléfono es el `fullscreen` de Vuetify (sin márgenes ni bordes redondeados); el
    // estilo de abajo sólo le corrige el alto y el tope por el teclado.
    fullscreen: sheet.value,
    transition: sheet.value ? FILTER_DRAWER_TRANSITION.sheet : FILTER_DRAWER_TRANSITION.side,
    contentProps: { style: filterDrawerContentStyle(sheet.value, viewport.value, isRtl.value) },
  }))

  return { sheet, drawerProps }
}
