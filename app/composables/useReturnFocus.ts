import { watch, type Ref } from 'vue'

/**
 * Devuelve el foco a lo que lo tenía cuando se abrió un popup que no tiene activador propio
 * (lo abre la página por `v-model:open`, desde cualquier fila de una tabla). Sin esto Vuetify no
 * sabe a dónde volver y el foco queda en el documento: quien navega con teclado o lector de
 * pantalla vuelve al principio de la página.
 *
 *   const restoreFocus = useReturnFocus(open)
 *   <VDialog @after-leave="restoreFocus">
 *
 * `fallback` da el elemento cuando nada tenía el foco al abrir (Safari no enfoca un enlace al
 * tocarlo).
 */
export function useReturnFocus(open: Ref<boolean>, fallback?: () => HTMLElement | null) {
  let opener: HTMLElement | null = null
  watch(
    open,
    value => {
      if (!value || !import.meta.client) return
      const active = document.activeElement
      opener =
        active instanceof HTMLElement && active !== document.body ? active : (fallback?.() ?? null)
    },
    // `immediate`: un popup que se monta ya abierto (`v-if` + `v-model` en el mismo clic, como las
    // condiciones de /descuentos-con-tarjeta-uruguay) nunca veía el cambio a abierto.
    { flush: 'sync', immediate: true }
  )
  return () => {
    opener?.focus({ preventScroll: true })
    opener = null
  }
}
